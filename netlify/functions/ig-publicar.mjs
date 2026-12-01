// Función programada: cada 10 minutos revisa el calendario de Instagram y publica lo que corresponde.
// Solo corre en la versión publicada del sitio. Sin IG_ACCESS_TOKEN no hace nada.
//
// Variables de entorno en Netlify (las pone el dueño de la cuenta, nunca en el código ni en el chat):
//   IG_ACCESS_TOKEN  token de larga duración de la cuenta de Instagram (obligatoria)
//   IG_USER_ID       id de la cuenta de Instagram; si falta se usa "me" (opcional)
//   IG_HOST          graph.instagram.com (por defecto) o graph.facebook.com según el tipo de inicio de sesión
//   IG_API_VERSION   versión de la API de Meta (por defecto v27.0)
//   IG_DRY_RUN       "1" simula todo sin llamar a Meta ni publicar (usa su propio estado)

import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import calendario from '../../src/data/ig-calendario.json';
import { crearApi, enviarAviso, paso, refrescarToken } from '../../src/lib/instagram.mjs';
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
  const host = env('IG_HOST') || 'graph.instagram.com';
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
  const api = dry ? apiSimulada() : crearApi({ host, version: env('IG_API_VERSION') || 'v27.0', userId: env('IG_USER_ID') || 'me', token });
  const r = await paso({ calendario, estado, api, avisar, guardar: () => store.setJSON('estado', estado), base: `${SITE.url}/` });
  console.log('ig', dry ? '(simulacro)' : '', JSON.stringify(r));
};

export const config = { schedule: '*/10 * * * *' };
