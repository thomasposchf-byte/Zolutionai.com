import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveTurn, processReports, buildReport, summarize, IDLE_MS, FORM } from '../src/lib/reportes.mjs';

// Almacén en memoria con la misma interfaz que Netlify Blobs.
function memStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
    async setJSON(k, v) { m.set(k, structuredClone(v)); },
    async delete(k) { m.delete(k); },
    async list() { return { blobs: [...m.keys()].map((key) => ({ key, etag: '' })) }; },
  };
}

const fakeClient = (text, stop = 'end_turn') => {
  const calls = [];
  const create = async (p) => { calls.push(p); return { stop_reason: stop, content: [{ type: 'text', text }] }; };
  return { calls, messages: { create }, beta: { messages: { create } } };
};

const fakeFetch = (ok = true) => {
  const sent = [];
  const fn = async (url, init) => { sent.push({ url: String(url), fields: Object.fromEntries(new URLSearchParams(init.body)) }); return { ok }; };
  fn.sent = sent;
  return fn;
};

const SID = 'abc12345-conv';
const T0 = Date.UTC(2026, 10, 29, 15, 0);

test('saveTurn agrupa los turnos por conversación y quita el contexto del sitio', async () => {
  const store = memStore();
  await saveTurn(store, { sid: SID, page: 'Inicio', user: '[Página actual: Inicio]\n¿Cuánto cuesta?', reply: 'Desde $500.000 + IVA.', now: T0 });
  await saveTurn(store, { sid: SID, page: 'Precios', user: 'Soy Ana, ana@x.cl', reply: 'Listo.', lead: { nombre: 'Ana', contacto: 'ana@x.cl', interes: 'alto' }, now: T0 + 60_000 });
  const c = store.m.get(SID);
  assert.equal(c.turns.length, 4);
  assert.equal(c.turns[0].t, '¿Cuánto cuesta?');
  assert.deepEqual(c.pages, ['Inicio', 'Precios']);
  assert.equal(c.lead.nombre, 'Ana');
  assert.equal(c.startedAt, T0);
  assert.equal(c.updatedAt, T0 + 60_000);
});

test('saveTurn ignora ids inválidos', async () => {
  const store = memStore();
  await saveTurn(store, { sid: '../x', user: 'hola', reply: 'hola' });
  await saveTurn(store, { sid: undefined, user: 'hola', reply: 'hola' });
  assert.equal(store.m.size, 0);
});

test('processReports espera la inactividad, envía una vez y luego borra', async () => {
  const store = memStore();
  await saveTurn(store, { sid: SID, page: 'Inicio', user: 'Quiero hablar con alguien', reply: '¿Me dejas tu contacto?', now: T0 });
  const client = fakeClient(JSON.stringify({ titulo: 'Inmobiliaria quiere agente', resumen: 'Pidió hablar con alguien.', interes: 'alto', quiere_humano: true, siguiente_paso: 'Llamarlo hoy.' }));
  const fetchImpl = fakeFetch();

  let r = await processReports({ store, client, siteUrl: 'https://zolutionsai.com', now: T0 + 60_000, fetchImpl });
  assert.equal(r.sent, 0, 'todavía activa');

  r = await processReports({ store, client, siteUrl: 'https://zolutionsai.com', now: T0 + IDLE_MS, fetchImpl });
  assert.equal(r.sent, 1);
  const { url, fields } = fetchImpl.sent[0];
  assert.equal(url, 'https://zolutionsai.com/__forms.html');
  assert.equal(fields['form-name'], FORM);
  assert.match(fields.subject, /Quiere hablar con una persona y no dejó datos/);
  assert.equal(fields.quiere_humano, 'Sí');
  assert.match(fields.conversacion, /Visitante: Quiero hablar con alguien/);
  assert.equal(client.calls[0].output_config.format.type, 'json_schema');

  r = await processReports({ store, client, siteUrl: 'https://zolutionsai.com', now: T0 + IDLE_MS + 60_000, fetchImpl });
  assert.equal(r.sent, 0, 'no repite el reporte');

  r = await processReports({ store, client, siteUrl: 'https://zolutionsai.com', now: T0 + 3 * 24 * 3600_000, fetchImpl });
  assert.equal(r.deleted, 1);
  assert.equal(store.m.size, 0);
});

test('si el visitante vuelve a escribir, se envía un reporte de continuación', async () => {
  const store = memStore();
  await saveTurn(store, { sid: SID, user: 'hola', reply: 'hola', now: T0 });
  const fetchImpl = fakeFetch();
  await processReports({ store, client: null, siteUrl: 'https://zolutionsai.com', now: T0 + IDLE_MS, fetchImpl });
  await saveTurn(store, { sid: SID, user: 'otra pregunta', reply: 'respuesta', now: T0 + IDLE_MS + 1000 });
  await processReports({ store, client: null, siteUrl: 'https://zolutionsai.com', now: T0 + 2 * IDLE_MS + 1000, fetchImpl });
  assert.equal(fetchImpl.sent.length, 2);
  assert.match(fetchImpl.sent[1].fields.subject, /\(continuación\)$/);
});

test('si el envío falla, queda pendiente para la próxima vuelta', async () => {
  const store = memStore();
  await saveTurn(store, { sid: SID, user: 'hola', reply: 'hola', now: T0 });
  const r = await processReports({ store, client: null, siteUrl: 'https://zolutionsai.com', now: T0 + IDLE_MS, fetchImpl: fakeFetch(false) });
  assert.equal(r.failed, 1);
  assert.equal(store.m.get(SID).reportedAt, 0);
});

test('sin resumen de IA el reporte sale igual con la conversación', async () => {
  assert.equal(await summarize(fakeClient('no es json'), { turns: [{ r: 'v', t: 'hola' }] }), null);
  assert.equal(await summarize(fakeClient('{}', 'refusal'), { turns: [{ r: 'v', t: 'hola' }] }), null);
  const f = buildReport({ turns: [{ r: 'v', t: '¿Hacen apps?' }, { r: 'a', t: 'Sí.' }], startedAt: T0, updatedAt: T0 + 5 * 60_000, pages: ['Inicio'], reports: 0 }, null);
  assert.match(f.subject, /^Zoe · Conversación \(interés sin clasificar\): ¿Hacen apps\?/);
  assert.equal(f.duracion, '5 min');
  assert.equal(f.dejo_datos, 'No');
});
