// Cada hora: asegura que la cuenta de Instagram esté suscrita a los avisos de comentarios y mensajes (una vez cada 6 horas)
// y borra datos viejos de Zoe (conversaciones de más de 30 días). Sin META_APP_SECRET o con el modo "apagado" no hace nada.

import { getStore } from '@netlify/blobs';
import { abrirConexion, diagnosticar } from '../../src/lib/ig-conexion.mjs';
import { limpiarAntiguos, modoActual } from '../../src/lib/ig-agente.mjs';

const env = (k) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? '').trim();
const SEIS_HORAS = 6 * 3600_000;
const APP_ID = '1672945257815969';   // id público de la app de Meta "Zolutionsai" (no es secreto)

export default async () => {
  if (!env('META_APP_SECRET') || !env('IG_ACCESS_TOKEN') || modoActual(env('IG_AGENTE_MODO')) === 'apagado') { console.log('ig-agente-suscribir: nada que hacer'); return; }
  const store = getStore({ name: 'ig-agente', consistency: 'strong' });
  const estado = (await store.get('suscripcion', { type: 'json' })) || {};
  const conexion = await abrirConexion({ env, getStore }).catch(() => null);
  if (!conexion) { console.log('ig-agente-suscribir: sin conexión con Instagram'); return; }
  if (!estado.ok || Date.now() - estado.at > SEIS_HORAS) {
    try {
      await conexion.api.post(`${conexion.userId}/subscribed_apps?subscribed_fields=comments,messages`, {});
      await store.setJSON('suscripcion', { ok: true, at: Date.now() });
      console.log('ig-agente-suscribir: cuenta suscrita a comments y messages');
    } catch (e) {
      await store.setJSON('suscripcion', { ok: false, at: Date.now(), error: String(e.message).slice(0, 200) });
      console.error('ig-agente-suscribir: no se pudo suscribir', String(e.message).slice(0, 200));
    }
  }
  // Cada hora deja en los registros cómo ve Meta la conexión (sin claves).
  const diag = await diagnosticar({ ...conexion, appId: env('META_APP_ID') || APP_ID, secret: env('META_APP_SECRET') });
  console.log('ig-diagnostico', JSON.stringify(diag));
  console.log('ig-agente-suscribir: datos viejos borrados:', await limpiarAntiguos(store));
};

export const config = { schedule: '7 * * * *' };
