// Motor de la fábrica de reels: paletas por rubro, fondo animado, textos que se ajustan solos,
// personaje, cierre con palabra clave y arranque de la plantilla con el guion (window.SPEC).
// Contrato con el renderizador: window.DURATION, window.COVER_AT, window.render(t) y window.READY.
(function () {
const { clamp, prog, eo, pop, fade, lerp, xml, spark, person, confetti } = IL;

// ---------- Paletas por rubro ----------
const PALETAS = {
  inmobiliaria: { nombre: 'Corredoras de propiedades', bg: '#BDE2F5', bg2: '#F1F8FC', ink: '#12202E', sub: '#4A6378', acc: '#E5322D', acc2: '#2F7F79', icono: 'casa' },
  dental: { nombre: 'Clínicas dentales', bg: '#CDEFE5', bg2: '#F3FBF8', ink: '#0F2F2A', sub: '#3E6B63', acc: '#0E9F8A', acc2: '#3B6FD8', icono: 'diente' },
  salud: { nombre: 'Centros médicos', bg: '#DCEBFF', bg2: '#F5F9FF', ink: '#0E2140', sub: '#4B6286', acc: '#2563EB', acc2: '#10B981', icono: 'cruz' },
  automotriz: { nombre: 'Automotoras y talleres', bg: '#1E2330', bg2: '#2C3346', ink: '#FFFFFF', sub: '#B9C0D0', acc: '#FFC83D', acc2: '#FF6B3D', icono: 'auto', dark: true, accTexto: '#C2410C' },
  retail: { nombre: 'Tiendas online', bg: '#FFDCCF', bg2: '#FFF4EF', ink: '#2B1712', sub: '#7A5247', acc: '#FF4F2E', acc2: '#7B3FE4', icono: 'bolsa' },
  restaurante: { nombre: 'Restaurantes', bg: '#FFE9B8', bg2: '#FFF9EC', ink: '#2E1D10', sub: '#7A5B3A', acc: '#E2412B', acc2: '#2E8B57', icono: 'plato' },
  educacion: { nombre: 'Colegios e institutos', bg: '#E2DCFF', bg2: '#F6F4FF', ink: '#1D1640', sub: '#5A5287', acc: '#5B47D6', acc2: '#F2A33A', icono: 'libro' },
  gimnasio: { nombre: 'Gimnasios', bg: '#141414', bg2: '#262626', ink: '#FFFFFF', sub: '#BDBDBD', acc: '#B6F03C', acc2: '#FF4FA3', icono: 'pesa', dark: true, accTexto: '#3D7A00' },
  estetica: { nombre: 'Centros de estética', bg: '#FADCE7', bg2: '#FFF5F8', ink: '#3A1225', sub: '#86506A', acc: '#D81B60', acc2: '#8E5BD9', icono: 'brillo' },
  servicios: { nombre: 'Contadores y abogados', bg: '#0F1E3D', bg2: '#1B2D56', ink: '#FFFFFF', sub: '#AFC0E3', acc: '#F2C14E', acc2: '#4FC3F7', icono: 'maletin', dark: true, accTexto: '#A16207' },
  turismo: { nombre: 'Hoteles y turismo', bg: '#BFEFF5', bg2: '#FFF3DD', ink: '#0E2E3A', sub: '#46707C', acc: '#FF7A45', acc2: '#0EA5B7', icono: 'maleta' },
  general: { nombre: 'Todos los negocios', bg: '#24103D', bg2: '#45196E', ink: '#FFFFFF', sub: '#D9C6F0', acc: '#3CC3F7', acc2: '#B57BFF', icono: 'chispa', dark: true, accTexto: '#7C3AED' },
};

// ---------- Íconos de fondo (en un cuadro de 100 x 100 centrado en el origen) ----------
const ICONOS = {
  casa: (c) => `<path d="M-46,-4 L0,-46 L46,-4 L34,-4 L34,44 L-34,44 L-34,-4 Z" fill="${c}"/><rect x="-10" y="12" width="20" height="32" fill="rgba(255,255,255,.55)"/>`,
  diente: (c) => `<path d="M-40,-36 C-40,-58 -14,-56 0,-46 C14,-56 40,-58 40,-36 C40,-8 30,6 26,44 C24,58 10,56 8,40 L4,14 C2,6 -2,6 -4,14 L-8,40 C-10,56 -24,58 -26,44 C-30,6 -40,-8 -40,-36 Z" fill="${c}"/>`,
  cruz: (c) => `<path d="M-14,-44 h28 v30 h30 v28 h-30 v30 h-28 v-30 h-30 v-28 h30 Z" fill="${c}"/>`,
  auto: (c) => `<path d="M-50,10 L-40,-14 Q-34,-26 -20,-26 L20,-26 Q34,-26 40,-14 L50,10 L50,26 L-50,26 Z" fill="${c}"/><circle cx="-28" cy="28" r="13" fill="${c}"/><circle cx="28" cy="28" r="13" fill="${c}"/>`,
  bolsa: (c) => `<rect x="-38" y="-20" width="76" height="66" rx="10" fill="${c}"/><path d="M-18,-20 v-10 a18,18 0 0 1 36,0 v10" fill="none" stroke="${c}" stroke-width="8"/>`,
  plato: (c) => `<circle r="38" fill="none" stroke="${c}" stroke-width="9"/><circle r="22" fill="${c}"/><rect x="-62" y="-40" width="8" height="80" rx="4" fill="${c}"/><rect x="54" y="-40" width="8" height="80" rx="4" fill="${c}"/>`,
  libro: (c) => `<path d="M0,-30 C-20,-44 -40,-44 -50,-38 L-50,36 C-40,30 -20,30 0,44 C20,30 40,30 50,36 L50,-38 C40,-44 20,-44 0,-30 Z" fill="${c}"/><path d="M0,-30 L0,44" stroke="rgba(255,255,255,.55)" stroke-width="5"/>`,
  pesa: (c) => `<rect x="-36" y="-6" width="72" height="12" rx="6" fill="${c}"/><rect x="-54" y="-26" width="16" height="52" rx="6" fill="${c}"/><rect x="38" y="-26" width="16" height="52" rx="6" fill="${c}"/><rect x="-66" y="-16" width="10" height="32" rx="4" fill="${c}"/><rect x="56" y="-16" width="10" height="32" rx="4" fill="${c}"/>`,
  brillo: (c) => `${spark(0, 0, 90, c)}${spark(36, -34, 30, c)}`,
  maletin: (c) => `<rect x="-48" y="-22" width="96" height="66" rx="10" fill="${c}"/><path d="M-16,-22 v-12 h32 v12" fill="none" stroke="${c}" stroke-width="8"/><rect x="-48" y="2" width="96" height="6" fill="rgba(255,255,255,.4)"/>`,
  maleta: (c) => `<rect x="-32" y="-36" width="64" height="80" rx="12" fill="${c}"/><rect x="-12" y="-50" width="24" height="16" rx="5" fill="none" stroke="${c}" stroke-width="6"/><circle cx="-18" cy="50" r="7" fill="${c}"/><circle cx="18" cy="50" r="7" fill="${c}"/>`,
  chispa: (c) => spark(0, 0, 100, c),
  chat: (c) => `<path d="M-46,-34 h92 a12,12 0 0 1 12,12 v44 a12,12 0 0 1 -12,12 h-56 l-22,20 v-20 h-14 a12,12 0 0 1 -12,-12 v-44 a12,12 0 0 1 12,-12 Z" fill="${c}"/>`,
};

const DECOR = [[120, 520, 1.25, 0], [960, 430, 1.0, 1], [990, 1150, 1.3, 2], [90, 1270, 1.05, 3], [860, 1760, 1.2, 4], [210, 1830, 0.9, 5], [560, 175, 0.7, 6]];

function fondo(P, t) {
  const c = P.dark ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.55)';
  const icon = ICONOS[P.icono] || ICONOS.chispa;
  let s = `<defs><linearGradient id="bgg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.bg}"/><stop offset="1" stop-color="${P.bg2}"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#bgg)"/>`;
  DECOR.forEach(([x, y, sc, i]) => {
    const dx = Math.sin(t * 0.6 + i) * 14, dy = Math.cos(t * 0.5 + i * 1.7) * 18, r = Math.sin(t * 0.4 + i) * 10;
    s += `<g transform="translate(${x + dx},${y + dy}) rotate(${r}) scale(${sc})">${(i === 1 || i === 4) ? ICONOS.chat(c) : icon(c)}</g>`;
  });
  return s;
}

// ---------- Texto ----------
const esc = (s) => xml(s);
// Separa en palabras; cada palabra es una lista de partes, y las partes entre *asteriscos* van en color de acento.
// Así "*reservas*?" queda como una sola palabra con el signo pegado.
function tokens(text) {
  const words = []; let em = false, word = [], part = '';
  const flush = () => { if (part) { word.push({ s: part, em }); part = ''; } };
  for (const ch of String(text)) {
    if (ch === '*') { flush(); em = !em; }
    else if (/\s/.test(ch)) { flush(); if (word.length) { words.push(word); word = []; } }
    else part += ch;
  }
  flush(); if (word.length) words.push(word);
  return words;
}
const wordHtml = (parts) => parts.map(({ s, em }) => (em ? `<em>${esc(s)}</em>` : esc(s))).join('');
const richStatic = (text) => tokens(text).map(wordHtml).join(' ');

let meas;
const FIT = new Map();
// Mayor tamaño de letra (entre min y max) con el que el texto cabe en w x maxH.
function fit(text, cls, w, maxH, max, min) {
  const key = [text, cls, w, maxH, max, min].join('|');
  if (FIT.has(key)) return FIT.get(key);
  if (!meas) { meas = document.createElement('div'); document.body.appendChild(meas); }
  meas.className = cls;
  meas.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;right:auto;width:${w}px`;
  meas.innerHTML = richStatic(text);
  let lo = min, hi = max, best = min;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    meas.style.fontSize = `${mid}px`;
    if (meas.scrollHeight <= maxH && meas.scrollWidth <= w + 2) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  FIT.set(key, best);
  return best;
}

// Bloque de texto que aparece palabra por palabra desde el instante a. o: { top, a, b, cls, w, maxH, max, min, left, color, stagger, align }
function texto(t, text, o) {
  const { top, a = 0, b = 1e9, cls = 'h', w = cls === 'h' ? 940 : 900, maxH = 360, max = cls === 'h' ? 96 : 48, min = cls === 'h' ? 56 : 32, left, color, stagger = 0.07, align, extra = '' } = o;
  if (t < a - 0.01 || t > b + 0.01) return '';
  const fs = fit(text, cls, w, maxH, max, min);
  const out = fade(t, a, b, 0.25);
  const words = tokens(text).map((parts, i) => {
    const k = eo(prog(t, a + i * stagger, a + i * stagger + 0.35));
    return `<span class="w" style="opacity:${k};transform:translateY(${(1 - k) * 26}px)">${wordHtml(parts)}</span>`;
  }).join(' ');
  const pos = left != null ? `left:${left}px;` : '';
  return `<div class="${cls}" style="top:${top}px;${pos}width:${w}px;font-size:${fs}px;opacity:${out};${color ? `color:${color};` : ''}${align ? `text-align:${align};` : ''}${extra}">${words}</div>`;
}

// ---------- Personaje ----------
const PIELES = ['#E8B48C', '#C98E66', '#F2C9A5', '#A86F4C', '#DDA57E'];
const PELOS = ['#3A2A22', '#1E1A1D', '#6B3E26', '#B7793B', '#2B2B2B'];
const ESTILOS = ['bob', 'short', 'long'];
function seedOf(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
function personaje(S, P) {
  const h = seedOf(S.id || S.gancho || 'z');
  const base = { skin: PIELES[h % PIELES.length], hair: PELOS[(h >> 3) % PELOS.length], style: ESTILOS[(h >> 6) % ESTILOS.length], top: P.acc2, pants: P.dark ? '#3A4356' : '#2B3A55', ...(S.personaje || {}) };
  return (o) => person({ ...base, ...o });
}

// ---------- Cierre con palabra clave ----------
function cierre(t, a, S, P, quien) {
  const palabra = (S.palabra || 'AGENTE').toUpperCase();
  const sub = S.cierre_sub || 'y te mostramos cómo se vería en tu negocio';
  const sc = pop(t, a + 0.1, 0.5);
  const rot = -4 + 4 * Math.sin((t - a) * 5) * Math.exp(-(t - a) * 1.6);
  const svg = `${confetti(t, a + 0.35, 540, 760, 30, [P.acc, P.acc2, '#FFD66B', '#FFFFFF'])}${quien({ x: 540, y: 1800, s: 0.56, mood: 'big', armL: 10, armR: 150 + 18 * Math.sin(t * 9), blink: (t % 2.4) < 0.12 })}`;
  const html = `<div class="cta" style="transform:translateX(-50%) rotate(${rot}deg) scale(${sc})"><small>COMENTA</small><b>${esc(palabra)}</b></div>
    ${texto(t, sub, { cls: 's', top: 1010, a: a + 0.5, maxH: 140, max: 50, min: 36, color: P.ink })}
    <img class="logo" src="${window.ROOT}assets/${P.dark ? 'logo-white' : 'logo'}.png" style="top:1230px;opacity:${eo(prog(t, a + 0.8, a + 1.2))}" alt="">`;
  return { svg, html };
}

// Burbuja de "escribiendo…".
function escribiendo(x, y, t, fill = '#EEF0F4', dot = '#8E889A') {
  let d = '';
  for (let i = 0; i < 3; i++) d += `<circle cx="${34 + i * 30}" cy="${36 + Math.sin(t * 9 - i * 0.9) * 7}" r="9" fill="${dot}"/>`;
  return `<g transform="translate(${x},${y})"><rect width="128" height="72" rx="30" fill="${fill}"/>${d}</g>`;
}

const PLANTILLAS = {};

function start(S) {
  const P = { ...(PALETAS[S.rubro] || PALETAS.general), ...(S.paleta || {}) };
  P.onacc = P.onacc || (P.dark ? P.bg : '#FFFFFF');
  P.accTexto = P.accTexto || P.acc; // acento legible sobre tarjetas blancas
  const root = document.documentElement.style;
  ['bg', 'ink', 'sub', 'acc', 'acc2', 'onacc'].forEach((k) => root.setProperty(`--${k}`, P[k]));
  const U = { P, texto, fit, cierre, escribiendo, quien: personaje(S, P), esc, rubroNombre: S.rubro_nombre || P.nombre };
  const inst = PLANTILLAS[S.formato](S, P, U);
  window.DURATION = Math.round(inst.duration * 10) / 10;
  window.COVER_AT = inst.cover;
  window.SONIDOS = { duracion: window.DURATION, secciones: inst.secciones || [], eventos: inst.sonidos || [] };
  const stage = document.getElementById('stage'), ov = document.getElementById('ov');
  const wm = `<img class="wm" src="${window.ROOT}assets/${P.dark ? 'logo-white' : 'logo'}.png" alt="">`;
  window.render = (t) => {
    const r = inst.render(t);
    stage.innerHTML = fondo(P, t) + r.svg;
    ov.innerHTML = r.html + (r.sinMarca ? '' : wm);
  };
  window.render(inst.cover);
  window.READY = true;
}

window.FABRICA = {
  PALETAS, PLANTILLAS, ICONOS,
  run(S) {
    Promise.all([document.fonts.load('800 40px J'), document.fonts.load('600 40px F'), document.fonts.load('700 40px F')])
      .then(() => start(S))
      .catch((e) => { window.FALLA = String(e && e.stack || e); });
  },
};
})();
