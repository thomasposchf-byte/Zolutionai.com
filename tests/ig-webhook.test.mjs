import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import handler, { config } from '../netlify/functions/ig-webhook.mjs';
import { firmaInternaValida } from '../src/lib/ig-agente.mjs';

const URL_WH = 'https://zolutionsai.com/api/instagram/webhook';
const firma = (raw, s = 'secreto') => 'sha256=' + createHmac('sha256', s).update(raw).digest('hex');
const post = (raw, headers = {}) => new Request(URL_WH, { method: 'POST', body: raw, headers });
const evento = JSON.stringify({ object: 'instagram', entry: [{ id: '111', changes: [{ field: 'comments', value: { id: 'c1', text: 'AGENTE', from: { id: '777', username: 'maria' }, media: { id: 'm1' } } }] }] });

let fetchOriginal, llamadas, respuesta;
beforeEach(() => {
  process.env.META_APP_SECRET = 'secreto'; process.env.IG_VERIFY_TOKEN = 'verifica'; delete process.env.IG_AGENTE_MODO;
  fetchOriginal = globalThis.fetch; llamadas = []; respuesta = { ok: true, status: 202 };
  globalThis.fetch = async (url, init) => { llamadas.push({ url: String(url), init }); return respuesta; };
});
afterEach(() => { globalThis.fetch = fetchOriginal; delete process.env.META_APP_SECRET; delete process.env.IG_VERIFY_TOKEN; delete process.env.IG_AGENTE_MODO; });

test('la ruta pública es /api/instagram/webhook', () => assert.equal(config.path, '/api/instagram/webhook'));

test('GET: Meta verifica la dirección con el token', async () => {
  let r = await handler(new Request(`${URL_WH}?hub.mode=subscribe&hub.verify_token=verifica&hub.challenge=987`));
  assert.equal(r.status, 200); assert.equal(await r.text(), '987');
  r = await handler(new Request(`${URL_WH}?hub.mode=subscribe&hub.verify_token=mal&hub.challenge=987`));
  assert.equal(r.status, 403);
});

test('POST sin clave configurada responde 503 y con firma inválida 401', async () => {
  let r = await handler(post(evento, { 'x-hub-signature-256': 'sha256=00' }));
  assert.equal(r.status, 401);
  r = await handler(post(evento));
  assert.equal(r.status, 401);
  delete process.env.META_APP_SECRET;
  r = await handler(post(evento, { 'x-hub-signature-256': firma(evento) }));
  assert.equal(r.status, 503);
  assert.equal(llamadas.length, 0);
});

test('POST firmado: pasa los eventos a la función en segundo plano con firma interna', async () => {
  const r = await handler(post(evento, { 'x-hub-signature-256': firma(evento) }));
  assert.equal(r.status, 200); assert.equal(await r.text(), 'ok');
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].url, 'https://zolutionsai.com/.netlify/functions/ig-agente-background');
  const cuerpo = llamadas[0].init.body;
  assert.equal(firmaInternaValida(cuerpo, llamadas[0].init.headers['x-ig-interno'], 'secreto'), true);
  assert.equal(JSON.parse(cuerpo).eventos[0].id, 'c1');
});

test('sin eventos útiles, modo apagado o segundo plano caído', async () => {
  const vacio = JSON.stringify({ object: 'instagram', entry: [{ id: '111', messaging: [{ sender: { id: '111' }, message: { mid: 'a', text: 'eco', is_echo: true } }] }] });
  let r = await handler(post(vacio, { 'x-hub-signature-256': firma(vacio) }));
  assert.equal(await r.text(), 'sin eventos'); assert.equal(llamadas.length, 0);

  process.env.IG_AGENTE_MODO = 'apagado';
  r = await handler(post(evento, { 'x-hub-signature-256': firma(evento) }));
  assert.equal(await r.text(), 'apagado'); assert.equal(llamadas.length, 0);

  delete process.env.IG_AGENTE_MODO; respuesta = { ok: false, status: 500 };
  r = await handler(post(evento, { 'x-hub-signature-256': firma(evento) }));
  assert.equal(r.status, 502);
});

test('otros métodos no están permitidos', async () => {
  assert.equal((await handler(new Request(URL_WH, { method: 'PUT' }))).status, 405);
});
