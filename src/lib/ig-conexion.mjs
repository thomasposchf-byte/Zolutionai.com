// Conexión con Instagram para las funciones de Zoe: token, host y cuenta (reusa lo que ya guarda el publicador).
import { crearApi, descubrirCuenta } from './instagram.mjs';

// Devuelve { api, userId } o null si falta el token o no se encuentra la cuenta.
export async function abrirConexion({ env, getStore }) {
  const token0 = env('IG_ACCESS_TOKEN');
  if (!token0) return null;
  const host = env('IG_HOST') || 'graph.facebook.com';
  const publicador = getStore({ name: 'ig-publicador', consistency: 'strong' });
  const info = await publicador.get('token', { type: 'json' });
  const conexion = { host, version: env('IG_API_VERSION') || 'v27.0', token: info?.renovado || token0 };
  let userId = env('IG_USER_ID') || (host === 'graph.instagram.com' ? 'me' : '');
  if (!userId) {
    const cuenta = (await publicador.get('cuenta', { type: 'json' })) || (await descubrirCuenta(crearApi({ ...conexion, userId: 'me' }), 'zolutions.ai'));
    if (!cuenta) return null;
    userId = cuenta.id;
  }
  return { api: crearApi({ ...conexion, userId }), userId, token: conexion.token, host, version: conexion.version };
}

// Le pregunta a Meta cómo está la conexión, para los registros: a qué campos está suscrita la cuenta, si puede leer los
// mensajes y qué permisos tiene el token. Nunca devuelve el token ni la clave secreta; cada prueba falla por separado.
export async function diagnosticar({ api, userId, token, host, version, appId, secret, fetchImpl = fetch }) {
  const r = {};
  const probar = async (clave, fn) => { try { r[clave] = await fn(); } catch (e) { r[clave] = { error: String(e?.message || e).replace(/access_token=[^&\s"]+/g, 'access_token=***').slice(0, 200) }; } };
  await probar('suscripcion', async () => ((await api.get(`${userId}/subscribed_apps`)).data || []).map((a) => ({ app: a.id, campos: a.subscribed_fields || [] })));
  await probar('mensajes', async () => ({ ok: true, conversaciones: ((await api.get(`${userId}/conversations`, { platform: 'instagram', limit: 1 })).data || []).length }));
  await probar('token', async () => {
    if (!appId || !secret) return { omitido: 'falta el id de la app o la clave secreta' };
    const url = new URL(`https://${host}/${version}/debug_token`);
    url.searchParams.set('input_token', token);
    url.searchParams.set('access_token', `${appId}|${secret}`);
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(12_000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(json.error?.message || `HTTP ${res.status}`);
    const d = json.data || {};
    return { tipo: d.type, valido: d.is_valid, vence: d.expires_at === 0 ? 'nunca' : d.expires_at, permisos: d.scopes || [] };
  });
  return r;
}
