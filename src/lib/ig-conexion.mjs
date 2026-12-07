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
  return { api: crearApi({ ...conexion, userId }), userId };
}
