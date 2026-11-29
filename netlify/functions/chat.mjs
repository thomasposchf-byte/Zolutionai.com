// Endpoint del agente Zoe: POST /api/chat
// Recibe la conversación del navegador y responde en streaming (eventos "data: {...}").

import Anthropic from '@anthropic-ai/sdk';
import { getStore } from '@netlify/blobs';
import { runChat, sanitizeRequest } from '../../src/lib/agent.mjs';
import { claudeFromEnv, env } from '../../src/lib/claude.mjs';
import { saveTurn, validSid, STORE } from '../../src/lib/reportes.mjs';
import { SITE } from '../../src/data/site.mjs';

function originAllowed(origin) {
  if (!origin) return false;
  let u;
  try { u = new URL(origin); } catch { return false; }
  const extra = env('ALLOWED_ORIGINS').split(',').map((s) => s.trim()).filter(Boolean);
  if ([SITE.url, 'https://www.zolutionsai.com', ...extra].includes(u.origin)) return true;
  if (u.protocol === 'https:' && u.hostname.endsWith('.netlify.app')) return true;
  return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
}

const json = (data, status) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!originAllowed(req.headers.get('origin'))) return json({ error: 'forbidden' }, 403);

  const claude = claudeFromEnv();
  if (!claude) return json({ error: 'not_configured' }, 503);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const parsed = sanitizeRequest(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const { client, model, effort, direct } = claude;
  const sid = validSid(body.sid);
  const userText = parsed.messages[parsed.messages.length - 1].content;
  const abort = new AbortController();
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Se guarda la respuesta completa para el reporte de la conversación.
      let reply = '', lead = null;
      const send = (obj) => {
        if (obj.t === 'text') reply += obj.v;
        else if (obj.t === 'sep' && reply && !reply.endsWith('\n\n')) reply += '\n\n';
        else if (obj.t === 'tool' && obj.name === 'registrar_lead') lead = obj.input;
        try { controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`)); } catch { /* cliente desconectado */ }
      };
      try {
        await runChat({ client, messages: parsed.messages, send, signal: abort.signal, model, effort, direct });
        send({ t: 'done' });
      } catch (err) {
        if (!abort.signal.aborted) {
          let code = 'upstream';
          if (err instanceof Anthropic.RateLimitError) code = 'busy';
          else if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) code = 'not_configured';
          else if (err instanceof Anthropic.BadRequestError) code = 'bad_request';
          console.error('chat error', code, err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : String(err));
          send({ t: 'error', code });
        }
      } finally {
        if (sid) {
          try {
            const store = getStore({ name: STORE, consistency: 'strong' });
            await saveTurn(store, { sid, page: body.page, user: userText, reply, lead, hadLead: body.lead === true });
          } catch (err) {
            console.error('reporte: no se pudo guardar el turno', String(err?.message || err).slice(0, 200));
          }
        }
        try { controller.close(); } catch { /* ya cerrado */ }
      }
    },
    cancel() { abort.abort(); },
  });

  return new Response(stream, {
    headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  });
};

// Límite de uso por IP para proteger el costo de la API.
export const config = {
  path: '/api/chat',
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
