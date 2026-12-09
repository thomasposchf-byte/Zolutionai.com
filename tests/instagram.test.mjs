import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { paso, horaDe, zonedToUtc, sumarDias, crearApi, descubrirCuenta, ADELANTO, TOLERANCIA } from '../src/lib/instagram.mjs';

const ZONA = 'America/Santiago';
const chile = (fecha, hhmm) => zonedToUtc(fecha, hhmm, ZONA);
const MIN = 60_000;

const reel = (id, tipo, dia, hora) => ({ id, lote: 'l1', tipo, formato: 'reel', dia, hora, titulo: `Reel ${id}`, caption: `texto ${id}`, video: `ig/l1/${id}.mp4`, portada: `ig/l1/${id}.jpg` });
const carrusel = { id: 'c1', lote: 'l1', tipo: 'feed', formato: 'carrusel', dia: 1, hora: '19:00', titulo: 'Carrusel', caption: 'texto c', imagenes: ['ig/l1/c-1.jpg', 'ig/l1/c-2.jpg'] };
const cal = (items, extra = {}) => ({ zona: ZONA, graduacion: 'SS_PERFORMANCE', lotes: { l1: { inicio: '2026-12-01' } }, items, ...extra });

function fakeApi({ status = 'FINISHED', failCreate = 0, failPublish = false, publishError = null } = {}) {
  const calls = []; let n = 0, creates = 0, pubFails = failPublish === true ? Infinity : (failPublish || 0);
  return {
    calls,
    async get(p, q) {
      calls.push(['GET', p, q]);
      if (p === 'me') return { username: 'zolutions.ai' };
      if (q?.fields === 'status_code') return { status_code: typeof status === 'function' ? status(p) : status };
      return { permalink: 'https://www.instagram.com/reel/x/' };
    },
    async post(p, b) {
      calls.push(['POST', p, b]);
      if (p === 'media' && creates++ < failCreate) throw new Error('boom');
      if (p === 'media_publish') { if (publishError) throw publishError; if (pubFails-- > 0) throw new Error('The operation was aborted due to timeout'); return { id: 'm1' }; }
      return { id: `c${++n}` };
    },
  };
}
const base = 'https://zolutionsai.com/';
const correr = (calendario, estado, now, api, avisos = []) =>
  paso({ calendario, estado, now, api, avisar: async (a) => { avisos.push(a); return true; }, base });
const posts = (api, tipo) => api.calls.filter((c) => c[0] === 'POST' && c[1] === tipo).map((c) => c[2]);

test('hora de Chile a UTC: verano -3, invierno -4', () => {
  assert.equal(chile('2026-12-01', '13:00'), Date.UTC(2026, 11, 1, 16, 0));
  assert.equal(chile('2026-07-01', '13:00'), Date.UTC(2026, 6, 1, 17, 0));
  assert.equal(sumarDias('2026-12-30', 3), '2027-01-02');
});

test('horaDe aplica el día del lote y el desplazamiento', () => {
  const c = cal([reel('01', 'prueba', 3, '09:00')]);
  assert.equal(horaDe(c.items[0], c, 0), chile('2026-12-03', '09:00'));
  assert.equal(horaDe(c.items[0], c, 2), chile('2026-12-05', '09:00'));
});

test('reel de prueba: crea el contenedor 25 min antes con trial_params y publica a la hora', async () => {
  const c = cal([reel('01', 'prueba', 1, '09:00'), reel('02', 'feed', 1, '13:00')]);
  const api = fakeApi(), estado = {}, avisos = [];
  const at = chile('2026-12-01', '09:00');

  let r = await correr(c, estado, at - 3 * 3600_000, api, avisos);     // 06:00: solo conecta
  assert.equal(r.conectado, true); assert.equal(estado.lotes.l1.desplazamiento, 0);
  assert.equal(posts(api, 'media').length, 0);
  assert.match(avisos[0].asunto, /Instagram conectado como @zolutions\.ai/);

  r = await correr(c, estado, at - ADELANTO + MIN, api, avisos);       // 08:36: crea
  const [crea] = posts(api, 'media');
  assert.equal(crea.media_type, 'REELS');
  assert.equal(crea.video_url, 'https://zolutionsai.com/ig/l1/01.mp4');
  assert.equal(crea.cover_url, 'https://zolutionsai.com/ig/l1/01.jpg');
  assert.deepEqual(crea.trial_params, { graduation_strategy: 'SS_PERFORMANCE' });
  assert.equal(posts(api, 'media_publish').length, 0, 'todavía no es la hora');

  r = await correr(c, estado, at + 2 * MIN, api, avisos);              // 09:02: publica
  assert.equal(r.publicados, 1);
  assert.deepEqual(posts(api, 'media_publish'), [{ creation_id: 'c1' }]);
  assert.equal(estado.items['01'].estado, 'publicado');
  assert.match(avisos.at(-1).asunto, /primera publicación/);

  await correr(c, estado, at + 12 * MIN, api, avisos);                 // no se duplica
  assert.equal(posts(api, 'media_publish').length, 1);
});

test('reel normal no lleva trial_params', async () => {
  const c = cal([reel('02', 'feed', 1, '13:00')]);
  const api = fakeApi(), estado = {}, at = chile('2026-12-01', '13:00');
  await correr(c, estado, at - 22 * MIN, api);
  assert.equal(posts(api, 'media')[0].trial_params, undefined);
});

test('con reelsDePrueba:false los reels de prueba salen como reels normales (sin trial_params)', async () => {
  const c = cal([reel('01', 'prueba', 1, '09:00')], { reelsDePrueba: false });
  const api = fakeApi(), estado = {}, at = chile('2026-12-01', '09:00');
  await correr(c, estado, at - 22 * MIN, api);
  const [crea] = posts(api, 'media');
  assert.equal(crea.media_type, 'REELS'); assert.equal(crea.share_to_feed, true);
  assert.equal(crea.trial_params, undefined);
});

test('reintentarErrores: lo que falló al crearse vuelve a pendiente una sola vez por clave y no toca lo que ya salió', async () => {
  const items = [reel('01', 'prueba', 1, '09:00'), reel('02', 'feed', 1, '13:00')];
  const api = fakeApi({ failCreate: 3 }), estado = {}, at = chile('2026-12-01', '09:00');
  for (let i = 0; i < 3; i++) await correr(cal(items), estado, at - 20 * MIN + i * 10 * MIN, api);   // 3 fallos: queda "error"
  assert.equal(estado.items['01'].estado, 'error');
  estado.items['02'] = { estado: 'publicado', mediaId: 'ya' };
  estado.items['03'] = { estado: 'error', containerId: 'c9' };                                          // con contenedor: no se toca

  const c2 = cal(items, { reelsDePrueba: false, reintentarErrores: 'k1' });
  await correr(c2, estado, at + 12 * MIN, api);                                                        // vuelve a pendiente y se crea
  assert.equal(estado.reintentoAplicado, 'k1');
  assert.equal(estado.items['01'].estado, 'creado');
  assert.equal(estado.items['02'].estado, 'publicado');
  assert.equal(estado.items['03'].estado, 'error');
  const [ultimo] = posts(api, 'media').slice(-1);
  assert.equal(ultimo.trial_params, undefined);

  await correr(c2, estado, at + 22 * MIN, api);                                                        // publica
  assert.equal(estado.items['01'].estado, 'publicado');
  estado.items['01'] = { estado: 'error' };                                                            // misma clave: no se reintenta otra vez
  await correr(c2, estado, at + 32 * MIN, api);
  assert.equal(estado.items['01'].estado, 'error');
});

test('si se conecta tarde, el lote se corre por días completos', async () => {
  const c = cal([reel('01', 'prueba', 1, '09:00')]);
  const api = fakeApi(), estado = {}, avisos = [];
  await correr(c, estado, chile('2026-12-01', '10:00'), api, avisos);   // ya pasó la primera hora
  assert.equal(estado.lotes.l1.desplazamiento, 1);
  assert.match(avisos[0].mensaje, /se corrió 1 día/);
  assert.equal(posts(api, 'media').length, 0);
  await correr(c, estado, chile('2026-12-02', '08:50'), api, avisos);   // al día siguiente sí crea
  assert.equal(posts(api, 'media').length, 1);
});

test('si Meta sigue procesando, espera y publica cuando termina', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  let listo = false;
  const api = fakeApi({ status: () => (listo ? 'FINISHED' : 'IN_PROGRESS') }), estado = {}, at = chile('2026-12-01', '13:00');
  await correr(c, estado, at - 20 * MIN, api);
  await correr(c, estado, at + MIN, api);
  assert.equal(estado.items['01'].estado, 'creado');
  listo = true;
  const r = await correr(c, estado, at + 11 * MIN, api);
  assert.equal(r.publicados, 1);
});

test('carrusel: crea las láminas, luego el carrusel con sus hijos y publica', async () => {
  const c = cal([carrusel]);
  const api = fakeApi(), estado = {}, at = chile('2026-12-01', '19:00');
  await correr(c, estado, at - 20 * MIN, api);
  assert.deepEqual(posts(api, 'media').map((b) => b.is_carousel_item), [true, true]);
  assert.equal(posts(api, 'media')[0].image_url, 'https://zolutionsai.com/ig/l1/c-1.jpg');
  await correr(c, estado, at - 10 * MIN, api);
  assert.deepEqual(posts(api, 'media')[2], { media_type: 'CAROUSEL', children: 'c1,c2', caption: 'texto c' });
  const r = await correr(c, estado, at + MIN, api);
  assert.equal(r.publicados, 1);
  assert.deepEqual(posts(api, 'media_publish'), [{ creation_id: 'c3' }]);
});

test('error al crear: reintenta 3 veces y luego avisa sin repetir', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  const api = fakeApi({ failCreate: 99 }), estado = {}, avisos = [], at = chile('2026-12-01', '13:00');
  for (let i = 0; i < 4; i++) await correr(c, estado, at - 20 * MIN + i * 10 * MIN, api, avisos);
  assert.equal(estado.items['01'].estado, 'error');
  assert.equal(posts(api, 'media').length, 3);
  assert.ok(avisos.some((a) => /falló «Reel 01»/.test(a.asunto)));
});

const errores = (avisos) => avisos.filter((a) => a.tipo === 'error');

test('media_publish sin respuesta (tiempo agotado): no alarma y la próxima vuelta lo da por publicado si Meta ya lo había publicado', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  let enMeta = false;
  const api = fakeApi({ failPublish: true, status: () => (enMeta ? 'PUBLISHED' : 'FINISHED') });
  const estado = {}, avisos = [], at = chile('2026-12-01', '13:00');
  await correr(c, estado, at - 20 * MIN, api, avisos);          // crea el contenedor
  await correr(c, estado, at + MIN, api, avisos);                // publica: Meta no responde a tiempo
  assert.equal(estado.items['01'].estado, 'creado');
  assert.equal(errores(avisos).length, 0, 'un tiempo agotado no genera correo de error');
  enMeta = true;                                                 // en realidad Meta sí lo publicó
  await correr(c, estado, at + 11 * MIN, api, avisos);
  assert.equal(estado.items['01'].estado, 'publicado');
  assert.equal(posts(api, 'media_publish').length, 1, 'no se publica dos veces');
  assert.equal(errores(avisos).length, 0);
});

test('media_publish sin respuesta y el contenedor sigue FINISHED: se reintenta y sale una sola vez', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  const api = fakeApi({ failPublish: 1 }), estado = {}, avisos = [], at = chile('2026-12-01', '13:00');
  await correr(c, estado, at - 20 * MIN, api, avisos);
  await correr(c, estado, at + MIN, api, avisos);                // falla por tiempo
  assert.equal(estado.items['01'].estado, 'creado');
  await correr(c, estado, at + 11 * MIN, api, avisos);           // reintenta y sale
  assert.equal(estado.items['01'].estado, 'publicado');
  assert.equal(posts(api, 'media_publish').length, 2);
  await correr(c, estado, at + 21 * MIN, api, avisos);
  assert.equal(posts(api, 'media_publish').length, 2);
  assert.equal(errores(avisos).length, 0);
});

test('media_publish: tres tiempos agotados seguidos pasan a "revisar" con aviso, y un error claro de Meta también', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  const api = fakeApi({ failPublish: true }), estado = {}, avisos = [], at = chile('2026-12-01', '13:00');
  await correr(c, estado, at - 20 * MIN, api, avisos);
  for (let i = 0; i < 4; i++) await correr(c, estado, at + MIN + i * 10 * MIN, api, avisos);
  assert.equal(estado.items['01'].estado, 'revisar');
  assert.equal(posts(api, 'media_publish').length, 3);
  assert.ok(avisos.some((a) => /revisa «Reel 01»/.test(a.asunto)));

  const api2 = fakeApi({ publishError: Object.assign(new Error('permiso denegado'), { status: 400, code: 10 }) }), estado2 = {}, avisos2 = [];
  await correr(c, estado2, at - 20 * MIN, api2, avisos2);
  await correr(c, estado2, at + MIN, api2, avisos2);
  assert.equal(estado2.items['01'].estado, 'revisar');
  await correr(c, estado2, at + 11 * MIN, api2, avisos2);
  assert.equal(posts(api2, 'media_publish').length, 1, 'ante un error claro no se reintenta');
  assert.ok(avisos2.some((a) => /revisa «Reel 01»/.test(a.asunto)));
});

test('una publicación interrumpida a medias se resuelve preguntando a Meta: si salió no se repite, si no salió se reintenta', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]), at = chile('2026-12-01', '13:00');
  const base0 = () => ({ activadoEn: 1, lotes: { l1: { desplazamiento: 0 } }, items: { '01': { estado: 'publicando', containerId: 'c1', intentos: 0 } } });

  let api = fakeApi({ status: 'PUBLISHED' }), estado = base0(), avisos = [];
  await correr(c, estado, at + 5 * MIN, api, avisos);
  assert.equal(estado.items['01'].estado, 'publicado');
  assert.equal(posts(api, 'media_publish').length, 0);
  assert.equal(errores(avisos).length, 0);

  api = fakeApi({ status: 'FINISHED' }); estado = base0(); avisos = [];
  await correr(c, estado, at + 5 * MIN, api, avisos);
  assert.equal(estado.items['01'].estado, 'publicado');
  assert.equal(posts(api, 'media_publish').length, 1);

  estado = { activadoEn: 1, lotes: { l1: { desplazamiento: 0 } }, items: { '01': { estado: 'publicando', intentos: 0 } } };   // sin contenedor: no hay cómo comprobar
  avisos = [];
  await correr(c, estado, at + 5 * MIN, fakeApi(), avisos);
  assert.equal(estado.items['01'].estado, 'revisar');
  assert.ok(avisos.some((a) => /revisa/.test(a.asunto)));
});

test('crearApi: media_publish usa un tiempo de espera propio más largo que las demás llamadas', async () => {
  let esperas = [];
  const fetchImpl = async (url, init) => { esperas.push(init.signal); return { ok: true, json: async () => ({ id: 'x' }) }; };
  const api = crearApi({ host: 'graph.facebook.com', version: 'v27.0', userId: '111', token: 'T', fetchImpl });
  await api.post('media', {});
  await api.post('media_publish', { creation_id: 'c1' }, { timeoutMs: 22_000 });
  assert.equal(esperas.length, 2);
  assert.ok(esperas.every((s) => s instanceof AbortSignal));
});

test('lo que se pasó de hora sin crearse se da por perdido', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  const api = fakeApi(), avisos = [], at = chile('2026-12-01', '13:00');
  const estado = { activadoEn: 1, lotes: { l1: { desplazamiento: 0 } }, items: {} };
  const r = await correr(c, estado, at + TOLERANCIA + MIN, api, avisos);
  assert.equal(r.perdidos, 1); assert.equal(estado.items['01'].estado, 'perdido');
  assert.equal(posts(api, 'media').length, 0);
});

test('si no conecta con Instagram, avisa y no marca nada', async () => {
  const c = cal([reel('01', 'feed', 1, '13:00')]);
  const api = { async get() { throw new Error('Invalid OAuth access token'); }, async post() { throw new Error('no'); } };
  const avisos = [], estado = {};
  const r = await correr(c, estado, chile('2026-12-01', '08:00'), api, avisos);
  assert.equal(r.conectado, false); assert.equal(estado.activadoEn, undefined);
  assert.match(avisos[0].mensaje, /IG_ACCESS_TOKEN/);
});

test('crearApi: manda el token en la cabecera, JSON en POST y oculta el token en los errores', async () => {
  const vistos = [];
  const fetchImpl = async (url, init) => {
    vistos.push({ url: String(url), init });
    if (String(url).includes('malo')) return { ok: false, status: 400, json: async () => ({ error: { message: 'bad access_token=SECRETO&x=1' } }) };
    return { ok: true, status: 200, json: async () => ({ id: '1' }) };
  };
  const api = crearApi({ token: 'TOKEN123', userId: '99', fetchImpl });
  await api.post('media', { a: 1 });
  assert.equal(vistos[0].url, 'https://graph.instagram.com/v27.0/99/media');
  assert.equal(vistos[0].init.headers.Authorization, 'Bearer TOKEN123');
  assert.equal(vistos[0].init.body, '{"a":1}');
  await api.get('c1', { fields: 'status_code' });
  assert.equal(vistos[1].url, 'https://graph.instagram.com/v27.0/c1?fields=status_code');
  await assert.rejects(api.get('malo'), (e) => !/SECRETO/.test(e.message));
});

test('el calendario activo: archivos existentes, caption válido y sale una sola vez, a su hora, como reel normal', async () => {
  const real = JSON.parse(readFileSync(new URL('../src/data/ig-calendario.json', import.meta.url), 'utf8'));
  const ids = real.items.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, 'ids únicos');
  for (const item of real.items) {
    assert.ok(real.lotes[item.lote], `${item.id}: su lote existe`);
    for (const f of [item.video, item.portada, ...(item.imagenes || [])].filter(Boolean)) {
      assert.ok(existsSync(new URL(`../public/${f}`, import.meta.url)), `${item.id}: falta public/${f}`);
    }
    assert.ok(item.caption.length <= 2200, `${item.id}: caption de ${item.caption.length} caracteres (máx. 2200)`);
    assert.ok((item.caption.match(/#\w+/g) || []).length <= 30, `${item.id}: más de 30 hashtags`);
  }
  const api = fakeApi(), estado = {}, avisos = [];
  const primero = Math.min(...real.items.map((i) => horaDe(i, real, 0)));
  const ultimo = Math.max(...real.items.map((i) => horaDe(i, real, 0)));
  for (let now = primero - 26 * 3600_000; now < ultimo + 8 * 3600_000; now += 10 * MIN) await correr(real, estado, now, api, avisos);
  assert.equal(posts(api, 'media_publish').length, real.items.length, 'cada publicación sale una sola vez');
  for (const item of real.items) {
    const at = horaDe(item, real, 0), st = estado.items[item.id];
    assert.equal(st.estado, 'publicado');
    assert.ok(st.publicadoEn >= at && st.publicadoEn - at <= 10 * MIN, `${item.id} salió fuera de hora`);
  }
  const creados = posts(api, 'media');
  assert.equal(creados.filter((b) => b.trial_params).length, 0, 'sin reels de prueba mientras reelsDePrueba sea false');
  assert.ok(creados.every((b) => b.media_type !== 'REELS' || /^https:\/\/zolutionsai\.com\/ig\/.+\.mp4$/.test(b.video_url)));
  assert.equal(avisos.filter((a) => a.tipo === 'error').length, 0);
});

test('el calendario del lote 1 (archivado en pausa) se publicaba completo, a su hora y sin duplicados', async () => {
  const real = JSON.parse(readFileSync(new URL('../src/data/ig-calendario-lote-01.json', import.meta.url), 'utf8'));
  const api = fakeApi(), estado = {}, avisos = [];
  const fin = chile('2026-12-08', '00:00');
  for (let now = chile('2026-12-01', '06:00'); now < fin; now += 10 * MIN) await correr(real, estado, now, api, avisos);
  const total = real.items.length;
  const hechos = Object.entries(estado.items).filter(([, s]) => s.estado === 'publicado');
  assert.equal(hechos.length, total);
  assert.equal(posts(api, 'media_publish').length, total, 'cada publicación sale una sola vez');
  assert.equal(estado.lotes['lote-01'].desplazamiento, 0);
  for (const item of real.items) {
    const at = horaDe(item, real, 0), st = estado.items[item.id];
    assert.ok(st.publicadoEn >= at && st.publicadoEn - at <= 10 * MIN, `${item.id} salió fuera de hora`);
  }
  assert.equal(avisos.filter((a) => a.tipo === 'error').length, 0);
  // Los de prueba llevan trial_params solo si el calendario no los desactivó (reelsDePrueba: false mientras no haya seguidores suficientes).
  const conPrueba = posts(api, 'media').filter((b) => b.trial_params).length;
  assert.equal(conPrueba, real.reelsDePrueba === false ? 0 : real.items.filter((i) => i.tipo === 'prueba').length, 'trial_params según reelsDePrueba');
});

test('descubrirCuenta: token unificado, de página y de usuario; prefiere el usuario pedido', async () => {
  const unificado = { async get(p) { if (p === 'me/assigned_instagram_accounts') return { data: [{ id: '1', username: 'otra' }, { id: '2', username: 'zolutions.ai' }] }; throw new Error('no'); } };
  assert.deepEqual(await descubrirCuenta(unificado, 'zolutions.ai'), { id: '2', username: 'zolutions.ai' });
  assert.deepEqual(await descubrirCuenta(unificado), { id: '1', username: 'otra' });
  const pagina = { async get(p) { if (p === 'me') return { instagram_business_account: { id: '9', username: 'z' } }; throw new Error('no'); } };
  assert.equal((await descubrirCuenta(pagina)).id, '9');
  const usuario = { async get(p) { if (p === 'me/accounts') return { data: [{ id: 'pg' }, { id: 'pg2', instagram_business_account: { id: '7', username: 'z' } }] }; throw new Error('no'); } };
  assert.equal((await descubrirCuenta(usuario)).id, '7');
  assert.equal(await descubrirCuenta({ async get() { throw new Error('no'); } }), null);
});

test('la conexión se verifica con el id de la cuenta cuando la API lo trae', async () => {
  const vistos = [];
  const api = { userId: '178', async get(p, q) { vistos.push(p); return p === '178' ? { username: 'zolutions.ai' } : {}; }, async post() { return { id: 'x' }; } };
  const estado = {}, avisos = [];
  await paso({ calendario: cal([reel('01', 'feed', 1, '13:00')]), estado, now: chile('2026-12-01', '08:00'), api, avisar: async (a) => avisos.push(a), base });
  assert.equal(vistos[0], '178'); assert.equal(estado.usuario, 'zolutions.ai');
});
