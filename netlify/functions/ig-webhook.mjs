// Receptor de avisos de Instagram (comentarios y mensajes): POST/GET /api/instagram/webhook
// Verifica que el aviso venga de Meta (firma con la clave secreta de la app) y lo pasa a la función en segundo plano,
// que es la que piensa y responde. Así Meta recibe su "200" enseguida.
//
// Variables en Netlify: META_APP_SECRET (clave secreta de la app de Meta), IG_VERIFY_TOKEN (texto que tú inventas y pegas
// igual en Meta), IG_AGENTE_MODO (apagado | prueba | activo; por defecto prueba).

import { SITE } from '../../src/data/site.mjs';
import { firmaInterna, firmaValida, formaDelAviso, modoActual, normalizar, verificarSuscripcion } from '../../src/lib/ig-agente.mjs';

const env = (k) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? '').trim();
const texto = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });

export default async (req) => {
  if (req.method === 'GET') {
    const r = verificarSuscripcion(new URL(req.url).searchParams, env('IG_VERIFY_TOKEN'));
    return texto(r.body, r.status);
  }
  if (req.method !== 'POST') return texto('método no permitido', 405);

  const secret = env('META_APP_SECRET');
  if (!secret) return texto('falta configurar META_APP_SECRET', 503);
  const raw = await req.text();
  if (!firmaValida(raw, req.headers.get('x-hub-signature-256'), secret)) return texto('firma inválida', 401);
  if (modoActual(env('IG_AGENTE_MODO')) === 'apagado') return texto('apagado');

  let payload;
  try { payload = JSON.parse(raw); } catch { return texto('JSON inválido', 400); }
  const eventos = normalizar(payload);
  // Registro sin datos personales: qué trajo el aviso (solo campos y largos) y cuántos eventos útiles salieron.
  console.log('ig-webhook', JSON.stringify({ eventos: eventos.length, tipos: eventos.map((e) => e.tipo), forma: formaDelAviso(payload) }).slice(0, 3500));
  if (!eventos.length) return texto('sin eventos');

  const cuerpo = JSON.stringify({ eventos });
  try {
    const res = await fetch(`${SITE.url}/.netlify/functions/ig-agente-background`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-ig-interno': firmaInterna(cuerpo, secret) },
      body: cuerpo,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    console.error('ig-webhook: no se pudo pasar a segundo plano', String(e?.message || e));
    return texto('cola no disponible', 502);   // Meta reintenta; el segundo plano ignora lo ya visto
  }
  return texto('ok');
};

export const config = { path: '/api/instagram/webhook' };
