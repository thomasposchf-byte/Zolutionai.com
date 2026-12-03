// Función programada: cada 10 minutos revisa el calendario de Instagram y publica lo que corresponde.
// Solo corre en la versión publicada del sitio. Sin IG_ACCESS_TOKEN no hace nada.
//
// Variables de entorno en Netlify (las pone el dueño de la cuenta, nunca en el código ni en el chat):
//   IG_ACCESS_TOKEN  token de larga duración de la cuenta de Instagram (obligatoria)
//   IG_USER_ID       id de la cuenta de Instagram (opcional: si falta, se busca solo con el token)
//   IG_HOST          graph.facebook.com (por defecto, inicio de sesión unificado o de Facebook) o graph.instagram.com (inicio de sesión de Instagram)
//   IG_API_VERSION   versión de la API de Meta (por defecto v27.0)
//   IG_DRY_RUN       "1" simula todo sin llamar a Meta ni publicar (usa su propio estado)

import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import calendario from '../../src/data/ig-calendario.json';
import { crearApi, descubrirCuenta, enviarAviso, paso, refrescarToken } from '../../src/lib/instagram.mjs';
import { SITE } from '../../src/data/site.mjs';

const env = (k) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? '').trim();
const DIA = 24 * 3600_000;

function apiSimulada() {
  let n = 0;
  return {
    async get(p, q) { return q?.fields === 'status_code' ? { status_code: 'FINISHED' } : { username: 'prueba', permalink: 'https://www.instagram.com/' }; },
    async post(p) { return { id: p === 'media_publish' ? `simulado-${++n}` : `contenedor-${++n}` }; },
  };
}

export default async () => {
  const token0 = env('IG_ACCESS_TOKEN');
  if (!token0) { console.log('ig: sin IG_ACCESS_TOKEN, nada que hacer'); return; }
  const dry = env('IG_DRY_RUN') === '1';
  const store = getStore({ name: dry ? 'ig-publicador-prueba' : 'ig-publicador', consistency: 'strong' });
  const avisar = ({ asunto, mensaje, tipo }) => {
    if (dry) { console.log('ig aviso (simulado):', asunto, '|', mensaje); return Promise.resolve(true); }
    return enviarAviso(SITE.url, { subject: asunto, tipo, mensaje });
  };

  // Token: el de la variable de entorno, o el renovado (Meta lo vence a los 60 días; se renueva a los 30).
  const host = env('IG_HOST') || 'graph.facebook.com';
  const huella = createHash('sha256').update(token0).digest('hex').slice(0, 16);
  let info = await store.get('token', { type: 'json' });
  if (!info || info.huella !== huella) info = { huella, renovado: null, desde: Date.now() };
  let token = info.renovado || token0;
  if (!dry && host === 'graph.instagram.com' && Date.now() - info.desde > 30 * DIA) {
    try {
      token = info.renovado = await refrescarToken(token);
      info.desde = Date.now();
    } catch (e) {
      console.error('ig: no se pudo renovar el token', e.message);
      if (Date.now() - (info.avisoRenovar || 0) > DIA) {
        info.avisoRenovar = Date.now();
        await avisar({ asunto: 'Instagram: no se pudo renovar el token', mensaje: `${e.message}. El token actual vence pronto: genera uno nuevo en Meta y actualiza IG_ACCESS_TOKEN en Netlify.`, tipo: 'error' }).catch(() => {});
      }
    }
  }
  await store.setJSON('token', info);

  const estado = (await store.get('estado', { type: 'json' })) || {};
  let api;
  if (dry) api = apiSimulada();
  else {
    const conexion = { host, version: env('IG_API_VERSION') || 'v27.0', token };
    let userId = env('IG_USER_ID') || (host === 'graph.instagram.com' ? 'me' : '');
    if (!userId) {
      // Con el token unificado o de Facebook, `me` no es la cuenta de Instagram: se busca una vez y se guarda.
      let cuenta = await store.get('cuenta', { type: 'json' });
      if (!cuenta || cuenta.huella !== huella) {
        const hallada = await descubrirCuenta(crearApi({ ...conexion, userId: 'me' }), 'zolutions.ai');
        cuenta = hallada ? { ...hallada, huella } : null;
        if (cuenta) await store.setJSON('cuenta', cuenta);
      }
      if (!cuenta) {
        if (Date.now() - (info.avisoCuenta || 0) > DIA) {
          info.avisoCuenta = Date.now(); await store.setJSON('token', info);
          await avisar({ asunto: 'Instagram: no encuentro la cuenta con este token', mensaje: 'El token no trae ninguna cuenta de Instagram. Revisa que @zolutions.ai esté agregada como tester, que hayas aceptado la invitación en Instagram y que el token se haya generado después.', tipo: 'error' }).catch(() => {});
        }
        console.log('ig: el token no trae ninguna cuenta de Instagram');
        return;
      }
      userId = cuenta.id;
    }
    api = crearApi({ ...conexion, userId });
  }
  const r = await paso({ calendario, estado, api, avisar, guardar: () => store.setJSON('estado', estado), base: `${SITE.url}/` });
  console.log('ig', dry ? '(simulacro)' : '', JSON.stringify(r));
};

export const config = { schedule: '*/10 * * * *' };
