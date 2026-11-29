// Cliente de Claude a partir de las variables de entorno de Netlify (lo usan el chat y los reportes).
import Anthropic from '@anthropic-ai/sdk';
import { DEFAULT_MODEL, DEFAULT_EFFORT } from './agent.mjs';

export const env = (k) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? '').trim();
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

// Clave propia de Anthropic, o la que inyecta Netlify AI Gateway (que además define ANTHROPIC_BASE_URL).
// Devuelve null si no hay clave.
export function claudeFromEnv({ timeout = 45_000 } = {}) {
  const apiKey = env('ANTHROPIC_API_KEY');
  if (!apiKey) return null;
  const baseURL = env('ANTHROPIC_BASE_URL');
  // `direct`: API de Anthropic con clave propia (habilita el modelo de respaldo ante negativas).
  // Con Netlify AI Gateway va en false, porque el gateway no reenvía cabeceras beta.
  const direct = (() => {
    if (!baseURL) return true;
    try { return /(^|\.)anthropic\.com$/.test(new URL(baseURL).hostname); } catch { return false; }
  })();
  return {
    client: new Anthropic({ apiKey, ...(baseURL ? { baseURL } : {}), maxRetries: 1, timeout }),
    model: env('ZOE_MODEL') || DEFAULT_MODEL,
    effort: EFFORTS.includes(env('ZOE_EFFORT')) ? env('ZOE_EFFORT') : DEFAULT_EFFORT,
    direct,
  };
}
