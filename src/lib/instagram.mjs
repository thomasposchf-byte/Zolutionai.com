// Publicador de Instagram: ejecuta el calendario con la API de publicación de contenido de Meta.
// Lo llama la función programada ig-publicar cada 10 minutos. El estado vive en Netlify Blobs.
// La API de Meta y el aviso por correo se reciben como parámetros para poder probarlo sin red.
//
// Flujo de cada publicación:
//   1. 25 minutos antes de la hora: se crea el contenedor (Meta descarga y procesa el video).
//      Los carruseles crean primero sus láminas y, en la vuelta siguiente, el contenedor del carrusel.
//   2. Desde la hora: si el contenedor está FINISHED, se publica.
// Una función programada de Netlify dura 30 segundos como máximo, por eso el trabajo se reparte en varias vueltas.

export const FORM_AVISO = 'ig-aviso';
const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA;
export const ADELANTO = 25 * MIN;
export const TOLERANCIA = 6 * HORA;
const ESPERA_MAX = 2 * HORA;
const MAX_INTENTOS = 3;
const PUBLICAR_MS = 22_000;           // media_publish de un reel puede tardar más de 12 s
const PUBLICAR_SOLO_ANTES_DE = 6_000; // si la vuelta ya lleva más, no se empieza a publicar (la función programada vive 30 s)
const MAX_POR_VUELTA = 3;
const PRESUPUESTO_MS = 20_000;
const AVISO_ERROR_CADA = 6 * HORA;

// ---------- Fechas ----------
function offsetMs(utcMs, tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - utcMs;
}
// "2026-12-01" + "13:00" en la zona tz -> instante UTC en milisegundos.
export function zonedToUtc(fecha, hhmm, tz) {
  const [y, m, d] = fecha.split('-').map(Number), [hh, mm] = hhmm.split(':').map(Number);
  const local = Date.UTC(y, m - 1, d, hh, mm);
  let t = local - offsetMs(local, tz);
  t = local - offsetMs(t, tz);
  return t;
}
export function sumarDias(fecha, n) {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const fmt = (ms, tz) => new Date(ms).toLocaleString('es-CL', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function horaDe(item, calendario, desplazamiento = 0) {
  const inicio = calendario.lotes[item.lote].inicio;
  return zonedToUtc(sumarDias(inicio, item.dia - 1 + desplazamiento), item.hora, calendario.zona);
}

// ---------- API de Meta ----------
export function crearApi({ host = 'graph.instagram.com', version = 'v27.0', userId = 'me', token, fetchImpl = fetch }) {
  const base = `https://${host}/${version}/`;
  const limpia = (s) => String(s).replace(/access_token=[^&\s"]+/g, 'access_token=***').slice(0, 300);
  async function llamar(method, path, data, timeoutMs = 12_000) {
    const ruta = path === 'media' || path === 'media_publish' ? `${userId}/${path}` : path;
    const url = new URL(base + ruta);
    const init = { method, headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(timeoutMs) };
    if (method === 'GET') for (const [k, v] of Object.entries(data || {})) url.searchParams.set(k, v);
    else { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(data || {}); }
    const res = await fetchImpl(url, init);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
      const e = new Error(limpia(json.error?.error_user_msg || json.error?.message || `HTTP ${res.status}`));
      e.status = res.status; e.code = json.error?.code;
      throw e;
    }
    return json;
  }
  return { userId, get: (p, q) => llamar('GET', p, q), post: (p, b, o) => llamar('POST', p, b, o?.timeoutMs) };
}

// Con tokens de inicio de sesión unificado (o de Facebook), `me` no es la cuenta de Instagram: hay que buscar su id.
export async function descubrirCuenta(api, usuarioPreferido = '') {
  const intentos = [
    async () => (await api.get('me/assigned_instagram_accounts', { fields: 'id,username' })).data || [],
    async () => { const r = await api.get('me', { fields: 'instagram_business_account{id,username}' }); return r.instagram_business_account ? [r.instagram_business_account] : []; },
    async () => ((await api.get('me/accounts', { fields: 'instagram_business_account{id,username}' })).data || []).map((p) => p.instagram_business_account).filter(Boolean),
  ];
  for (const intento of intentos) {
    try {
      const cuentas = await intento();
      if (cuentas.length) return cuentas.find((c) => c.username === usuarioPreferido) || cuentas[0];
    } catch { /* se prueba la siguiente forma */ }
  }
  return null;
}

// Renueva un token de larga duración de Instagram (válido 60 días; debe tener al menos 24 horas).
export async function refrescarToken(token, fetchImpl = fetch) {
  const url = new URL('https://graph.instagram.com/refresh_access_token');
  url.searchParams.set('grant_type', 'ig_refresh_token');
  url.searchParams.set('access_token', token);
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(12_000) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) throw new Error(String(json.error?.message || `HTTP ${res.status}`).replace(/access_token=[^&\s"]+/g, '***').slice(0, 200));
  return json.access_token;
}

// ---------- Aviso por correo (Netlify Forms) ----------
export async function enviarAviso(siteUrl, campos, fetchImpl = fetch) {
  const body = new URLSearchParams({ 'form-name': FORM_AVISO, ...campos });
  const res = await fetchImpl(new URL('/__forms.html', siteUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Zolutions-IG-Publicador/1.0' },
    body: body.toString(),
  });
  return res.ok;
}

// ---------- Publicación ----------
async function crear(item, calendario, base, api) {
  const url = (p) => new URL(p, base).href;
  const body = { media_type: 'REELS', video_url: url(item.video), caption: item.caption, share_to_feed: true };
  if (item.portada) body.cover_url = url(item.portada);
  // Los reels de prueba (solo para no seguidores) exigen un mínimo de seguidores. Con `reelsDePrueba: false` en el calendario
  // salen como reels normales; al volver a `true` (o quitar la clave) vuelven a ser de prueba.
  if (item.tipo === 'prueba' && calendario.reelsDePrueba !== false) body.trial_params = { graduation_strategy: calendario.graduacion || 'SS_PERFORMANCE' };
  return { containerId: (await api.post('media', body)).id };
}
async function crearHijos(item, base, api) {
  const hijos = [];
  for (const img of item.imagenes) hijos.push((await api.post('media', { image_url: new URL(img, base).href, is_carousel_item: true })).id);
  return hijos;
}

export async function paso({ calendario, estado, now = Date.now(), api, avisar, guardar = async () => {}, base, t0 = Date.now() }) {
  const r = { creados: 0, publicados: 0, errores: 0, perdidos: 0, revisar: 0 };
  estado.items ||= {}; estado.lotes ||= {};
  const tz = calendario.zona;
  const errorAviso = async (asunto, mensaje) => {
    if (estado.ultimoAvisoError && now - estado.ultimoAvisoError < AVISO_ERROR_CADA) return;
    estado.ultimoAvisoError = now;
    await avisar({ asunto, mensaje, tipo: 'error' }).catch(() => {});
  };

  // 1. Conexión con Instagram (una vez).
  if (!estado.activadoEn) {
    try { estado.usuario = (await api.get(api.userId || 'me', { fields: 'username' })).username || ''; }
    catch (e) {
      await errorAviso('Instagram: no se pudo conectar', `La conexión falló: ${e.message}. Revisa el token en Netlify (variable IG_ACCESS_TOKEN) y que la cuenta sea profesional.`);
      return { ...r, conectado: false };
    }
    estado.activadoEn = now;
  }

  // 2. Cada lote empieza cuando se conecta: si su primera hora ya pasó, se corre por días completos.
  for (const lote of Object.keys(calendario.lotes)) {
    if (estado.lotes[lote]) continue;
    const items = calendario.items.filter((i) => i.lote === lote);
    const primero = Math.min(...items.map((i) => horaDe(i, calendario, 0)));
    const desplazamiento = Math.max(0, Math.ceil((now + 20 * MIN - primero) / DIA));
    estado.lotes[lote] = { desplazamiento, desde: now };
    await avisar({
      asunto: `Instagram conectado${estado.usuario ? ` como @${estado.usuario}` : ''}: ${lote} programado`,
      mensaje: `El ${lote} tiene ${items.length} publicaciones. La primera sale el ${fmt(primero + desplazamiento * DIA, tz)}${desplazamiento ? ` (se corrió ${desplazamiento} día${desplazamiento > 1 ? 's' : ''} porque ya habían pasado sus primeras horas)` : ''}. Te avisamos si algo falla.`,
      tipo: 'info',
    }).catch(() => {});
  }
  await guardar();

  // Reintento manual: al cambiar la clave `reintentarErrores` del calendario, lo que falló al crearse (sin contenedor ni
  // publicación, o sea que no puede duplicarse) vuelve a pendiente, una sola vez por clave.
  if (calendario.reintentarErrores && estado.reintentoAplicado !== calendario.reintentarErrores) {
    for (const st of Object.values(estado.items)) {
      if (st.estado === 'error' && !st.containerId && !st.mediaId) Object.assign(st, { estado: 'pendiente', intentos: 0, error: '' });
    }
    estado.reintentoAplicado = calendario.reintentarErrores;
    estado.ultimoAvisoError = 0;
    await guardar();
  }

  // 3. Publicaciones en orden de hora.
  const lista = calendario.items
    .map((item) => ({ item, at: horaDe(item, calendario, estado.lotes[item.lote].desplazamiento) }))
    .sort((a, b) => a.at - b.at);
  const fallo = async (item, st, e, definitivo) => {
    st.error = e.message;
    if (definitivo) { st.estado = 'error'; r.errores++; await avisar({ asunto: `Instagram: falló «${item.titulo}»`, mensaje: `${e.message}. No se reintentará solo: avísale a Claude para revisarlo.`, tipo: 'error' }).catch(() => {}); }
  };

  for (const { item, at } of lista) {
    if (Date.now() - t0 > PRESUPUESTO_MS) break;
    const st = (estado.items[item.id] ||= { estado: 'pendiente', intentos: 0 });
    if (['publicado', 'perdido', 'error', 'revisar'].includes(st.estado)) continue;

    // Una publicación que quedó a medias: no se sabe si salió. Se le pregunta a Meta por el contenedor: si figura PUBLISHED
    // quedó publicada; si sigue FINISHED no salió y se reintenta (Meta no publica dos veces el mismo contenedor).
    if (st.estado === 'publicando') {
      st.dudaPublicar = (st.dudaPublicar || 0) + 1;
      if (st.containerId && st.dudaPublicar < MAX_INTENTOS) { st.estado = 'creado'; await guardar(); }
      else {
        st.estado = 'revisar'; r.revisar++;
        await avisar({ asunto: `Instagram: revisa «${item.titulo}»`, mensaje: 'La publicación se interrumpió y no sé si salió. Mira el perfil antes de reintentar para no duplicarla.', tipo: 'error' }).catch(() => {});
        await guardar(); continue;
      }
    }

    if (now < at - ADELANTO) continue;
    if (now > at + TOLERANCIA && !st.containerId && st.estado === 'pendiente') {
      st.estado = 'perdido'; r.perdidos++;
      await avisar({ asunto: `Instagram: se pasó «${item.titulo}»`, mensaje: `Debía salir el ${fmt(at, tz)} y no se alcanzó a crear.`, tipo: 'error' }).catch(() => {});
      await guardar(); continue;
    }

    try {
      // Crear contenedor.
      if (st.estado === 'pendiente') {
        if (item.formato === 'carrusel') { st.hijos = await crearHijos(item, base, api); st.estado = 'hijos'; }
        else { st.containerId = (await crear(item, calendario, base, api)).containerId; st.estado = 'creado'; }
        st.creadoEn = now; st.error = ''; r.creados++; await guardar(); continue;
      }
      // Carrusel: con las láminas listas, crear el contenedor del carrusel.
      if (st.estado === 'hijos') {
        const estados = await Promise.all(st.hijos.map((id) => api.get(id, { fields: 'status_code' })));
        if (estados.some((e) => e.status_code === 'ERROR')) throw Object.assign(new Error('Meta rechazó una lámina del carrusel'), { definitivo: true });
        if (estados.every((e) => e.status_code === 'FINISHED')) {
          st.containerId = (await api.post('media', { media_type: 'CAROUSEL', children: st.hijos.join(','), caption: item.caption })).id;
          st.estado = 'creado'; await guardar();
        }
        continue;
      }
      // Publicar cuando llega la hora y Meta terminó de procesar.
      if (st.estado === 'creado' && now >= at) {
        const { status_code: code } = await api.get(st.containerId, { fields: 'status_code' });
        if (code === 'IN_PROGRESS') {
          if (now - st.creadoEn > ESPERA_MAX) throw Object.assign(new Error('Meta no terminó de procesar el video en 2 horas'), { definitivo: true });
          continue;
        }
        if (code === 'PUBLISHED') { st.estado = 'publicado'; st.publicadoEn = now; st.error = ''; r.publicados++; await guardar(); continue; }
        if (code !== 'FINISHED') throw Object.assign(new Error(`Meta marcó el contenedor como ${code}`), { definitivo: true });
        if (r.publicados >= MAX_POR_VUELTA) continue;
        if (Date.now() - t0 > PUBLICAR_SOLO_ANTES_DE) continue;   // sin tiempo en esta vuelta: se publica en la próxima

        st.estado = 'publicando'; await guardar();
        try {
          const pub = await api.post('media_publish', { creation_id: st.containerId }, { timeoutMs: PUBLICAR_MS });
          st.mediaId = pub.id; st.estado = 'publicado'; st.publicadoEn = now; st.error = ''; r.publicados++;
          try { st.permalink = (await api.get(pub.id, { fields: 'permalink' })).permalink; } catch { /* sin enlace */ }
          await guardar();
          if (!estado.primerExito) {
            estado.primerExito = now;
            await avisar({ asunto: '¡Instagram: primera publicación automática!', mensaje: `Salió «${item.titulo}»${st.permalink ? `: ${st.permalink}` : ''}. Desde ahora el calendario sigue solo y solo te escribo si algo falla.`, tipo: 'info' }).catch(() => {});
          }
        } catch (e) {
          // Sin respuesta de Meta (tiempo agotado, red o error 5xx) no se sabe si salió: la próxima vuelta lo comprueba por el
          // estado del contenedor, sin molestar. Un error claro de Meta o muchas dudas seguidas sí pasan a "revisar".
          const sinRespuesta = e.status === undefined || e.status >= 500;
          st.error = e.message;
          if (sinRespuesta) st.dudaPublicar = (st.dudaPublicar || 0) + 1;
          if (sinRespuesta && st.dudaPublicar < MAX_INTENTOS) { st.estado = 'creado'; await guardar(); }
          else {
            st.estado = 'revisar'; r.revisar++; await guardar();
            await avisar({ asunto: `Instagram: revisa «${item.titulo}»`, mensaje: `Al publicar hubo un error (${e.message}). Mira el perfil antes de reintentar para no duplicarla.`, tipo: 'error' }).catch(() => {});
          }
        }
      }
    } catch (e) {
      st.intentos = (st.intentos || 0) + 1;
      await fallo(item, st, e, e.definitivo || st.intentos >= MAX_INTENTOS);
      if (st.estado !== 'error') await errorAviso('Instagram: un paso falló y se reintenta', `«${item.titulo}»: ${e.message}. Reintento en 10 minutos.`);
      await guardar();
    }
  }
  await guardar();
  return { ...r, conectado: true };
}
