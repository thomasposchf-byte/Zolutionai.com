// Función en segundo plano de Zoe en Instagram: decide y responde comentarios y mensajes directos.
// Solo la llama ig-webhook (firma interna). Sin la firma correcta no hace nada.

import { getStore } from '@netlify/blobs';
import { SITE } from '../../src/data/site.mjs';
import { claudeFromEnv } from '../../src/lib/claude.mjs';
import { enviarAviso } from '../../src/lib/instagram.mjs';
import { abrirConexion } from '../../src/lib/ig-conexion.mjs';
import { firmaInternaValida, modoActual, procesarEvento } from '../../src/lib/ig-agente.mjs';

const env = (k) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? '').trim();

export default async (req) => {
  const raw = await req.text();
  if (!firmaInternaValida(raw, req.headers.get('x-ig-interno'), env('META_APP_SECRET'))) return new Response('no autorizado', { status: 401 });
  const modo = modoActual(env('IG_AGENTE_MODO'));
  if (modo === 'apagado') return new Response('apagado');
  let eventos;
  try { eventos = JSON.parse(raw).eventos || []; } catch { return new Response('mal formado', { status: 400 }); }

  const store = getStore({ name: 'ig-agente', consistency: 'strong' });
  const avisar = ({ asunto, mensaje, tipo }) => enviarAviso(SITE.url, { subject: asunto, tipo, mensaje });
  const claude = claudeFromEnv({ timeout: 60_000 }) || { model: '', effort: 'low', direct: false, client: { messages: { create: async () => { throw new Error('Falta la clave de Claude (ANTHROPIC_API_KEY)'); } } } };
  const conexion = await abrirConexion({ env, getStore }).catch(() => null);
  const api = conexion?.api || { get: async () => ({}), post: async () => { throw new Error('No hay conexión con Instagram (revisa IG_ACCESS_TOKEN)'); } };
  const userId = conexion?.userId || '';

  const resumen = [];
  for (const ev of eventos) {
    try {
      resumen.push((await procesarEvento(ev, { modo, store, api, userId, claude, avisar })).estado);
    } catch (e) {
      console.error('ig-agente: error', ev.tipo, String(e?.message || e).slice(0, 200));
      resumen.push('error');
      await avisar({ asunto: 'Instagram · Zoe no pudo responder', tipo: 'error', mensaje: `No pude responder un ${ev.tipo === 'dm' ? 'mensaje directo' : 'comentario'}: ${String(e?.message || e).slice(0, 300)}` }).catch(() => {});
    }
  }
  console.log('ig-agente', modo, JSON.stringify(resumen));
  return new Response('ok');
};
