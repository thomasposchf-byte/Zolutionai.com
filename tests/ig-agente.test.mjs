import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  firmaValida, firmaInterna, firmaInternaValida, verificarSuscripcion, normalizar, formaDelAviso, palabraClave, modoActual,
  procesarEvento, limpiarAntiguos, promptIG, RESPUESTA_PUBLICA_CLAVE, TEXTOS_CLAVE,
} from '../src/lib/ig-agente.mjs';

// Almacén en memoria con la interfaz de Netlify Blobs que usa Zoe.
function memStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
    async setJSON(k, v, o = {}) { if (o.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, structuredClone(v)); return { modified: true }; },
    async delete(k) { m.delete(k); },
    async list({ prefix = '' } = {}) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}
const fakeApi = (opts = {}) => {
  const posts = [];
  return { posts, async get(p) { return opts.usuario ? { username: opts.usuario } : {}; }, async post(p, b) { posts.push([p, b]); return { id: 'x' }; } };
};
// Cliente de Claude falso: devuelve en orden las respuestas dadas.
const fakeClaude = (...respuestas) => {
  const llamadas = [];
  const cola = [...respuestas];
  return { llamadas, model: 'm', effort: 'low', direct: false, client: { messages: { create: async (p) => { llamadas.push(p); return cola.shift(); } } } };
};
const texto = (t, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'text', text: t }] });
const avisos = () => { const l = []; const f = async (a) => { l.push(a); return true; }; f.l = l; return f; };
const NOW = Date.UTC(2026, 11, 7, 15, 0);

const comentario = (over = {}) => ({ tipo: 'comentario', id: 'c1', texto: 'AGENTE', deId: '777', usuario: 'maria', mediaId: 'm1', miId: '111', ...over });
const dm = (over = {}) => ({ tipo: 'dm', id: 'mid1', texto: 'Hola, ¿cuánto cuesta?', deId: '777', usuario: '', miId: '111', ...over });
const ctx = (over = {}) => ({ modo: 'activo', store: memStore(), api: fakeApi({ usuario: 'maria' }), userId: '111', claude: fakeClaude(), avisar: avisos(), now: NOW, ...over });

test('firma de Meta: válida con la clave correcta, inválida con otra o sin cabecera', () => {
  const raw = '{"a":1}', sig = 'sha256=' + createHmac('sha256', 'secreto').update(raw).digest('hex');
  assert.equal(firmaValida(raw, sig, 'secreto'), true);
  assert.equal(firmaValida(raw, sig, 'otro'), false);
  assert.equal(firmaValida(raw + ' ', sig, 'secreto'), false);
  assert.equal(firmaValida(raw, null, 'secreto'), false);
  assert.equal(firmaValida(raw, sig, ''), false);
});

test('firma interna entre las dos funciones', () => {
  const f = firmaInterna('cuerpo', 's');
  assert.equal(firmaInternaValida('cuerpo', f, 's'), true);
  assert.equal(firmaInternaValida('cuerpo2', f, 's'), false);
  assert.equal(firmaInternaValida('cuerpo', f, 'x'), false);
  assert.equal(firmaInternaValida('cuerpo', null, 's'), false);
});

test('verificación de la suscripción: devuelve el desafío solo con el token correcto', () => {
  const q = (o) => new URLSearchParams(o);
  assert.deepEqual(verificarSuscripcion(q({ 'hub.mode': 'subscribe', 'hub.verify_token': 'tok', 'hub.challenge': '123' }), 'tok'), { status: 200, body: '123' });
  assert.equal(verificarSuscripcion(q({ 'hub.mode': 'subscribe', 'hub.verify_token': 'mal', 'hub.challenge': '123' }), 'tok').status, 403);
  assert.equal(verificarSuscripcion(q({ 'hub.mode': 'subscribe', 'hub.verify_token': 'tok' }), '').status, 403);
});

test('normalizar: comentarios y mensajes, sin ecos, sin lo propio ni respuestas a comentarios', () => {
  const payload = { object: 'instagram', entry: [{ id: '111',
    changes: [
      { field: 'comments', value: { id: 'c1', text: 'AGENTE', from: { id: '777', username: 'maria' }, media: { id: 'm1' } } },
      { field: 'comments', value: { id: 'c2', text: 'hola', from: { id: '111', username: 'zolutions.ai' }, media: { id: 'm1' } } },
      { field: 'comments', value: { id: 'c3', text: 'gracias', parent_id: 'c1', from: { id: '777' }, media: { id: 'm1' } } },
      { field: 'mentions', value: { comment_id: 'x' } },
    ],
    messaging: [
      { sender: { id: '777' }, recipient: { id: '111' }, message: { mid: 'a', text: 'hola' } },
      { sender: { id: '111' }, recipient: { id: '777' }, message: { mid: 'b', text: 'eco', is_echo: true } },
      { sender: { id: '777' }, recipient: { id: '111' }, message: { mid: 'c', is_deleted: true } },
      { sender: { id: '777' }, recipient: { id: '111' }, message: { mid: 'd', attachments: [{ type: 'image' }] } },
      { sender: { id: '777' }, recipient: { id: '111' }, read: { mid: 'a' } },
    ] }] };
  const ev = normalizar(payload);
  assert.deepEqual(ev.map((e) => `${e.tipo}:${e.id}`), ['comentario:c1', 'dm:a', 'dm:d']);
  assert.match(ev[2].texto, /imagen/);
  assert.deepEqual(normalizar({ object: 'page', entry: [] }), []);
  assert.deepEqual(normalizar(null), []);
});

test('normalizar: acepta el mensaje directo en el formato "changes/messages" (el de las pruebas de Meta)', () => {
  const payload = { object: 'instagram', entry: [{ id: '111', changes: [
    { field: 'messages', value: { sender: { id: '777' }, recipient: { id: '111' }, message: { mid: 'z1', text: 'hola' } } },
    { field: 'messages', value: { sender: { id: '111' }, recipient: { id: '777' }, message: { mid: 'z2', text: 'eco', is_echo: true } } },
    { field: 'messages', value: { sender: { id: '777' }, recipient: { id: '111' }, read: { mid: 'z1' } } },
  ] }] };
  assert.deepEqual(normalizar(payload).map((e) => `${e.tipo}:${e.id}:${e.deId}`), ['dm:z1:777']);
});

test('formaDelAviso: deja campos y true/false, y borra textos y números (sin datos personales)', () => {
  const payload = { object: 'instagram', entry: [{ id: '17841400000000000', time: 1796608021, messaging: [
    { sender: { id: '999888777' }, recipient: { id: '17841400000000000' }, message: { mid: 'abcdef', text: 'mi número es 555', is_echo: false } },
  ] }] };
  const forma = formaDelAviso(payload);
  assert.deepEqual(forma.entry[0].messaging[0].message, { mid: 'str(6)', text: 'str(16)', is_echo: false });
  assert.equal(forma.entry[0].time, 'num(10)');
  const txt = JSON.stringify(forma);
  assert.ok(!txt.includes('555') && !txt.includes('999888777') && !txt.includes('abcdef'));
  assert.equal(formaDelAviso(null), null);
});

test('palabra clave: sin tildes ni mayúsculas, solo como palabra completa', () => {
  assert.equal(palabraClave('agente'), 'AGENTE');
  assert.equal(palabraClave('Quiero el AGENTE!!'), 'AGENTE');
  assert.equal(palabraClave('arriendo porfa'), 'ARRIENDO');
  assert.equal(palabraClave('Visita'), 'VISITA');
  assert.equal(palabraClave('agentes inmobiliarios'), null);
  assert.equal(palabraClave('buen contenido'), null);
});

test('modo: por defecto "prueba"; solo acepta los tres válidos', () => {
  assert.equal(modoActual(undefined), 'prueba'); assert.equal(modoActual('raro'), 'prueba');
  assert.equal(modoActual('activo'), 'activo'); assert.equal(modoActual(' apagado '), 'apagado');
});

test('comentario con palabra clave en modo activo: respuesta pública + mensaje privado, sin llamar a Claude', async () => {
  const c = ctx();
  const r = await procesarEvento(comentario(), c);
  assert.equal(r.estado, 'respondido'); assert.equal(r.palabraClave, 'AGENTE');
  assert.deepEqual(c.api.posts, [
    ['c1/replies', { message: RESPUESTA_PUBLICA_CLAVE }],
    ['111/messages', { recipient: { comment_id: 'c1' }, message: { text: TEXTOS_CLAVE.AGENTE } }],
  ]);
  assert.equal(c.claude.llamadas.length, 0);
  const conv = await c.store.get('conv/777');
  assert.equal(conv.turnos.length, 2); assert.equal(conv.turnos[0].role, 'user');
});

test('modo prueba: no envía nada a Instagram y manda el borrador por correo', async () => {
  const c = ctx({ modo: 'prueba' });
  const r = await procesarEvento(comentario(), c);
  assert.equal(r.estado, 'simulado');
  assert.equal(c.api.posts.length, 0);
  assert.match(c.avisar.l[0].asunto, /\[PRUEBA\] Zoe respondería a @maria/);
  assert.match(c.avisar.l[0].mensaje, /Te escribimos por mensaje/);
});

test('modo apagado: no hace nada', async () => {
  const c = ctx({ modo: 'apagado' });
  assert.deepEqual(await procesarEvento(comentario(), c), { estado: 'apagado' });
  assert.equal(c.api.posts.length, 0); assert.equal(c.store.m.size, 0);
});

test('un mismo evento no se responde dos veces', async () => {
  const c = ctx();
  await procesarEvento(comentario(), c);
  assert.equal((await procesarEvento(comentario(), c)).estado, 'duplicado');
  assert.equal(c.api.posts.length, 2);
});

test('comentario sin palabra clave: Zoe decide; responde o ignora', async () => {
  const responde = ctx({ claude: fakeClaude(texto(JSON.stringify({ accion: 'responder', respuesta_publica: '¡Gracias! Te contamos por mensaje cómo funciona.', mensaje_privado: 'Hola, soy Zoe. ¿De qué rubro es tu negocio?' }))) });
  assert.equal((await procesarEvento(comentario({ texto: '¿Cuánto cuesta?' }), responde)).estado, 'respondido');
  assert.equal(responde.api.posts.length, 2);
  assert.equal(responde.claude.llamadas[0].output_config.format.type, 'json_schema');
  assert.match(responde.claude.llamadas[0].messages[0].content, /¿Cuánto cuesta\?/);

  const ignora = ctx({ claude: fakeClaude(texto(JSON.stringify({ accion: 'ignorar', respuesta_publica: '', mensaje_privado: '' }))) });
  assert.equal((await procesarEvento(comentario({ id: 'c9', texto: 'compra seguidores en mi perfil' }), ignora)).estado, 'ignorado');
  assert.equal(ignora.api.posts.length, 0);

  const ilegible = ctx({ claude: fakeClaude(texto('no es json')) });
  assert.equal((await procesarEvento(comentario({ id: 'c8', texto: 'hola' }), ilegible)).estado, 'ignorado');
});

test('mensaje directo: Zoe responde, se quita el formato y se guarda la conversación', async () => {
  const c = ctx({ claude: fakeClaude(texto('**Hola**, soy Zoe, la agente de IA de Zolutions. El plan Básico cuesta $500.000 + IVA al mes. ¿Qué quieres resolver?')) });
  const r = await procesarEvento(dm(), c);
  assert.equal(r.estado, 'respondido');
  const [ruta, cuerpo] = c.api.posts[0];
  assert.equal(ruta, '111/messages'); assert.deepEqual(cuerpo.recipient, { id: '777' });
  assert.ok(!cuerpo.message.text.includes('**'));
  const conv = await c.store.get('conv/777');
  assert.deepEqual(conv.turnos.map((t) => t.role), ['user', 'assistant']);
  assert.equal(c.claude.llamadas[0].tools[0].name, 'avisar_a_thomas');
});

test('Zoe avisa a Thomas una sola vez y sigue acompañando', async () => {
  const uso = { type: 'tool_use', id: 't1', name: 'avisar_a_thomas', input: { motivo: 'pide cotización o demo', resumen: 'Corredora con 200 mensajes diarios quiere cotizar.', empresa: 'Casas Sur', interes: 'alto' } };
  const c = ctx({ claude: fakeClaude({ stop_reason: 'tool_use', content: [uso] }, texto('Listo, avisé a Thomas, del equipo. Te contactará pronto. ¿Algo más?')) });
  await procesarEvento(dm({ texto: 'Quiero una cotización' }), c);
  const lead = c.avisar.l.find((a) => a.tipo === 'lead');
  assert.match(lead.asunto, /pide cotización o demo: @maria/);
  assert.match(lead.mensaje, /Casas Sur/);
  assert.equal(c.api.posts.length, 1);
  assert.equal((await c.store.get('conv/777')).avisado, true);

  // segundo aviso en la misma conversación: la herramienta lo rechaza
  c.claude = fakeClaude({ stop_reason: 'tool_use', content: [{ ...uso, id: 't2' }] }, texto('Sigo por aquí.'));
  await procesarEvento(dm({ id: 'mid2', texto: 'Y también demo' }), c);
  assert.equal(c.avisar.l.filter((a) => a.tipo === 'lead').length, 1);
  assert.match(JSON.stringify(c.claude.llamadas[1].messages.at(-1)), /ya se avisó/);
});

test('modo prueba con aviso a Thomas: no manda el lead, lo deja en el borrador', async () => {
  const uso = { type: 'tool_use', id: 't1', name: 'avisar_a_thomas', input: { motivo: 'quiere hablar con una persona', resumen: 'Pide hablar con alguien.', interes: 'alto' } };
  const c = ctx({ modo: 'prueba', claude: fakeClaude({ stop_reason: 'tool_use', content: [uso] }, texto('Avisé a Thomas.')) });
  await procesarEvento(dm({ texto: 'Quiero hablar con una persona' }), c);
  assert.equal(c.avisar.l.filter((a) => a.tipo === 'lead').length, 0);
  assert.match(c.avisar.l[0].mensaje, /Zoe habría avisado a Thomas/);
  assert.equal(c.api.posts.length, 0);
});

test('si Claude se niega, no se responde', async () => {
  const c = ctx({ claude: fakeClaude({ stop_reason: 'refusal', content: [] }) });
  assert.equal((await procesarEvento(dm(), c)).estado, 'ignorado');
  assert.equal(c.api.posts.length, 0);
});

test('límite por hora: pasado el tope Zoe se detiene y avisa', async () => {
  const c = ctx();
  const d = new Date(NOW);
  await c.store.setJSON(`limite/${d.getUTCFullYear()}${d.getUTCMonth()}${d.getUTCDate()}${d.getUTCHours()}`, { n: 40 });
  assert.equal((await procesarEvento(comentario(), c)).estado, 'limite');
  assert.equal(c.api.posts.length, 0);
  assert.match(c.avisar.l[0].asunto, /pausada/);
});

test('limpieza: borra conversaciones de más de 30 días y vistos de más de 7', async () => {
  const s = memStore();
  const DIA = 86_400_000;
  await s.setJSON('conv/viejo', { actualizado: NOW - 31 * DIA, turnos: [] });
  await s.setJSON('conv/nuevo', { actualizado: NOW - 2 * DIA, turnos: [] });
  await s.setJSON('visto/a', { at: NOW - 8 * DIA });
  await s.setJSON('visto/b', { at: NOW - 1 * DIA });
  assert.equal(await limpiarAntiguos(s, NOW), 2);
  assert.deepEqual([...s.m.keys()].sort(), ['conv/nuevo', 'visto/b']);
});

test('instrucciones de Zoe: IA declarada, sin teléfono ni correo, con la agenda', () => {
  const p = promptIG();
  assert.match(p, /Eres una IA/); assert.match(p, /avisar_a_thomas/); assert.match(p, /calendar\.app\.google/);
  assert.ok(!/@zolutionsai|contacto@|\+56 ?9/.test(p));
});

test('diagnosticar: reúne suscripción, mensajes y permisos del token; cada prueba falla por separado y no filtra claves', async () => {
  const { diagnosticar } = await import('../src/lib/ig-conexion.mjs');
  const api = {
    async get(p) {
      if (p.endsWith('/subscribed_apps')) return { data: [{ id: 'app1', subscribed_fields: ['comments'] }] };
      throw new Error('(#3) falla access_token=SECRETO123 sin permiso');
    },
  };
  const fetchImpl = async (url) => {
    assert.match(String(url), /debug_token/);
    return { ok: true, json: async () => ({ data: { type: 'SYSTEM_USER', is_valid: true, expires_at: 0, scopes: ['instagram_basic', 'instagram_manage_comments'] } }) };
  };
  const r = await diagnosticar({ api, userId: '111', token: 'TOKEN', host: 'graph.facebook.com', version: 'v27.0', appId: '1', secret: 's', fetchImpl });
  assert.deepEqual(r.suscripcion, [{ app: 'app1', campos: ['comments'] }]);
  assert.match(r.mensajes.error, /sin permiso/);
  assert.ok(!JSON.stringify(r).includes('SECRETO123'));
  assert.deepEqual(r.token, { tipo: 'SYSTEM_USER', valido: true, vence: 'nunca', permisos: ['instagram_basic', 'instagram_manage_comments'] });
  assert.deepEqual((await diagnosticar({ api, userId: '111', token: 'T', host: 'h', version: 'v', fetchImpl })).token, { omitido: 'falta el id de la app o la clave secreta' });
});
