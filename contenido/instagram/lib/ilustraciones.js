// Ilustraciones vectoriales para reels (modo inmediato: cada cuadro se dibuja de nuevo).
// Todo devuelve strings SVG. Coordenadas en el lienzo 1080x1920.
(() => {
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const pop = (t, a, d = 0.4) => back(prog(t, a, a + d));
const fade = (t, a, b, d = 0.3) => Math.min(eo(prog(t, a, a + d)), 1 - eo(prog(t, b - d, b)));
const lerp = (a, b, x) => a + (b - a) * x;
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const SPARK_PATH = 'M12 1C12 7.1 16.9 12 23 12 16.9 12 12 16.9 12 23 12 16.9 7.1 12 1 12 7.1 12 12 7.1 12 1Z';
function spark(x, y, size, fill = '#fff', rot = 0) {
  const s = size / 24;
  return `<path d="${SPARK_PATH}" fill="${fill}" transform="translate(${x - size / 2},${y - size / 2}) rotate(${rot},${size / 2},${size / 2}) scale(${s})"/>`;
}

// Persona plana. Pies en (x, y). Altura ~600 * s.
function person(o) {
  const {
    x = 0, y = 0, s = 1, skin = '#E8B48C', hair = '#3A2A22', style = 'bob', top = '#2F7F79', pants = '#2B3A55',
    mood = 'smile', armL = 8, armR = 8, blink = false, bob = 0, itemL = null, itemR = null, sweat = 0, flip = false, footTap = 0,
  } = o;
  const eyeRy = blink ? 1.5 : 10;
  const mouths = {
    smile: '<path d="M-24,-488 Q0,-466 24,-488" fill="none" stroke="#5B2A26" stroke-width="7" stroke-linecap="round"/>',
    big: '<path d="M-28,-492 Q0,-450 28,-492 Z" fill="#7A2E2E"/><path d="M-18,-488 Q0,-478 18,-488" fill="#fff"/>',
    flat: '<path d="M-18,-482 L18,-482" stroke="#5B2A26" stroke-width="7" stroke-linecap="round"/>',
    sad: '<path d="M-22,-474 Q0,-494 22,-474" fill="none" stroke="#5B2A26" stroke-width="7" stroke-linecap="round"/>',
    o: '<ellipse cx="0" cy="-480" rx="11" ry="14" fill="#7A2E2E"/>',
  };
  const brows = mood === 'sad' || mood === 'o'
    ? '<path d="M-44,-552 L-14,-546 M44,-552 L14,-546" stroke="#2A1D18" stroke-width="7" stroke-linecap="round"/>'
    : '<path d="M-42,-550 Q-27,-560 -12,-550 M42,-550 Q27,-560 12,-550" fill="none" stroke="#2A1D18" stroke-width="6" stroke-linecap="round"/>';
  const hairBack = style === 'bob' ? `<rect x="-96" y="-612" width="192" height="180" rx="80" fill="${hair}"/>` : (style === 'long' ? `<path d="M-96,-540 C-96,-640 96,-640 96,-540 L104,-330 Q0,-300 -104,-330 Z" fill="${hair}"/>` : '');
  const fringe = style === 'short'
    ? `<path d="M-82,-525 C-88,-612 88,-612 82,-525 C70,-575 -55,-585 -82,-525 Z" fill="${hair}"/>`
    : `<path d="M-84,-530 C-80,-612 80,-612 84,-530 C46,-572 -20,-566 -84,-530 Z" fill="${hair}"/>`;
  const item = (it) => {
    if (it === 'phone') return '<rect x="-24" y="168" width="48" height="84" rx="10" fill="#1C1C24"/><rect x="-18" y="176" width="36" height="62" rx="5" fill="#8FD3FF"/>';
    if (it === 'mug') return '<rect x="-26" y="176" width="52" height="58" rx="10" fill="#FFFFFF" stroke="#D9D2C8" stroke-width="3"/><path d="M26,190 q22,0 22,16 q0,16 -22,16" fill="none" stroke="#FFFFFF" stroke-width="9"/><path d="M-10,166 q6,-14 0,-24 M8,166 q6,-14 0,-24" stroke="#BFB6AA" stroke-width="4" fill="none" stroke-linecap="round"/>';
    if (it === 'clipboard') return '<rect x="-46" y="160" width="92" height="120" rx="10" fill="#B98559"/><rect x="-36" y="172" width="72" height="98" rx="4" fill="#fff"/><rect x="-18" y="154" width="36" height="16" rx="5" fill="#6C6C78"/><path d="M-24,196 h48 M-24,214 h48 M-24,232 h32" stroke="#C9C4D3" stroke-width="5" stroke-linecap="round"/>';
    if (it === 'keys') return '<circle cx="0" cy="214" r="16" fill="none" stroke="#E2B640" stroke-width="7"/><rect x="-4" y="226" width="8" height="40" rx="3" fill="#E2B640"/><rect x="0" y="252" width="14" height="6" fill="#E2B640"/>';
    return '';
  };
  const arm = (side, ang, it) => `<g transform="translate(${side * 92},-418) rotate(${side < 0 ? ang : -ang})"><rect x="-21" y="0" width="42" height="186" rx="21" fill="${top}"/><circle cx="0" cy="192" r="23" fill="${skin}"/>${item(it)}</g>`;
  const tap = footTap ? Math.abs(Math.sin(footTap)) * -14 : 0;
  return `<g transform="translate(${x},${y + bob}) scale(${flip ? -s : s},${s})">
    <ellipse cx="0" cy="6" rx="110" ry="16" fill="rgba(0,0,0,.12)"/>
    <rect x="-50" y="-210" width="42" height="210" rx="18" fill="${pants}"/>
    <g transform="translate(0,${tap})"><rect x="8" y="-210" width="42" height="210" rx="18" fill="${pants}"/><ellipse cx="34" cy="0" rx="36" ry="15" fill="#23212B"/></g>
    <ellipse cx="-34" cy="0" rx="36" ry="15" fill="#23212B"/>
    ${hairBack}
    ${arm(-1, armL, itemL)}
    <path d="M-96,-404 Q-96,-432 -68,-432 L68,-432 Q96,-432 96,-404 L102,-196 L-102,-196 Z" fill="${top}"/>
    <path d="M-30,-432 L0,-380 L30,-432 Z" fill="#FFFFFF"/>
    ${arm(1, armR, itemR)}
    <rect x="-19" y="-456" width="38" height="34" fill="${skin}"/>
    <circle cx="0" cy="-520" r="78" fill="${skin}"/>
    ${fringe}
    <ellipse cx="-27" cy="-520" rx="9" ry="${eyeRy}" fill="#1E1A1D"/><ellipse cx="27" cy="-520" rx="9" ry="${eyeRy}" fill="#1E1A1D"/>
    ${brows}
    <circle cx="-48" cy="-492" r="12" fill="#F28B82" opacity=".35"/><circle cx="48" cy="-492" r="12" fill="#F28B82" opacity=".35"/>
    ${mouths[mood] || mouths.smile}
    ${sweat ? `<path d="M76,-560 q14,24 0,34 q-14,-10 0,-34 Z" fill="#7CC7F2" opacity="${sweat}"/>` : ''}
  </g>`;
}

// Teléfono. content: string SVG dibujado en coordenadas locales de la pantalla (w x h).
function phone({ x, y, w = 560, h = 1000, rot = 0, content = '', title = '', badge = 0 }) {
  const sh = h - 40, sw = w - 40;
  return `<g transform="translate(${x},${y}) rotate(${rot},${w / 2},${h / 2})">
    <rect x="8" y="18" width="${w}" height="${h}" rx="68" fill="rgba(0,0,0,.18)"/>
    <rect width="${w}" height="${h}" rx="68" fill="#15141B"/>
    <rect x="20" y="20" width="${sw}" height="${sh}" rx="50" fill="#FFFFFF"/>
    <svg x="20" y="20" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}">
      <rect width="${sw}" height="${sh}" fill="#FFFFFF"/>
      ${content}
      <rect width="${sw}" height="128" fill="#F4F3F7"/>
      <text x="${sw / 2}" y="98" text-anchor="middle" font-family="J" font-weight="800" font-size="34" fill="#15141B">${xml(title)}</text>
    </svg>
    <rect x="${w / 2 - 70}" y="34" width="140" height="34" rx="17" fill="#15141B"/>
    ${badge ? `<g transform="translate(${w - 30},20)"><circle r="${badge > 9 ? 62 : 52}" fill="#E5322D"/><text y="22" text-anchor="middle" font-family="J" font-weight="800" font-size="${badge > 9 ? 60 : 56}" fill="#fff">${badge}</text></g>` : ''}
  </g>`;
}

// Fila de bandeja de mensajes.
function inboxRow(y, w, name, text, color, time, op = 1) {
  return `<g transform="translate(0,${y})" opacity="${op}">
    <circle cx="70" cy="62" r="40" fill="${color}"/><text x="70" y="76" text-anchor="middle" font-family="J" font-weight="800" font-size="34" fill="#fff">${xml(name[0])}</text>
    <text x="130" y="52" font-family="J" font-weight="800" font-size="30" fill="#15141B">${xml(name)}</text>
    <text x="130" y="94" font-family="F" font-weight="500" font-size="28" fill="#5E5869">${xml(text)}</text>
    <text x="${w - 30}" y="52" text-anchor="end" font-family="F" font-size="24" fill="#8E889A">${xml(time)}</text>
    <circle cx="${w - 46}" cy="88" r="13" fill="#25A36A"/>
    <rect x="130" y="123" width="${w - 150}" height="2" fill="#EEECF2"/>
  </g>`;
}

// Burbuja de chat con ajuste de líneas manual (aprox. 0.5 * fontSize por carácter).
function bubble({ x, y, maxW, text, mine, label = '', fs = 31, sc = 1, op = 1, dark = '#12202E', light = '#EEF0F4', labelColor = '#3CC3F7' }) {
  const words = String(text).split(' '); const lines = []; let cur = '';
  const maxChars = Math.floor((maxW - 48) / (fs * 0.52));
  for (const wd of words) { if ((cur + ' ' + wd).trim().length > maxChars) { lines.push(cur.trim()); cur = wd; } else cur += ' ' + wd; }
  if (cur.trim()) lines.push(cur.trim());
  const lh = fs * 1.32, lw = Math.min(maxW, Math.max(...lines.map((l) => l.length)) * fs * 0.52 + 48, maxW);
  const top = label ? 40 : 0; const h = lines.length * lh + 34 + top;
  const bx = mine ? x - lw : x;
  const fill = mine ? dark : light, ink = mine ? '#FFFFFF' : '#15141B';
  return { h, svg: `<g opacity="${op}" transform="translate(${bx + (mine ? lw : 0)},${y}) scale(${sc}) translate(${mine ? -lw : 0},0)">
    <rect width="${lw}" height="${h}" rx="30" fill="${fill}"/>
    ${label ? `<text x="24" y="40" font-family="J" font-weight="800" font-size="20" letter-spacing="2" fill="${mine ? labelColor : '#7A4A9A'}">${xml(label.toUpperCase())}</text>` : ''}
    ${lines.map((l, i) => `<text x="24" y="${top + 42 + i * lh}" font-family="F" font-weight="500" font-size="${fs}" fill="${ink}">${xml(l)}</text>`).join('')}
  </g>` };
}

// Edificio residencial. Base en (x, y), ancho w, pisos n.
function building({ x, y, w = 520, floors = 9, wall = '#FFFFFF', shade = '#E4E8EE', win = '#5B7C9C', lit = [] }) {
  const fh = 112, h = floors * fh + 40, x0 = x - w / 2, y0 = y - h;
  let s = `<rect x="${x0 - 14}" y="${y0 - 26}" width="${w + 28}" height="34" rx="6" fill="${shade}"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x0 + w - 70}" y="${y0}" width="70" height="${h}" fill="${shade}" opacity=".55"/>`;
  for (let f = 0; f < floors; f++) {
    const fy = y0 + 30 + f * fh;
    for (let c = 0; c < 4; c++) {
      const wx = x0 + 34 + c * ((w - 68) / 4);
      const on = lit.includes(f * 4 + c);
      s += `<rect x="${wx}" y="${fy}" width="${(w - 68) / 4 - 22}" height="70" rx="6" fill="${on ? '#FFD66B' : win}"/><rect x="${wx}" y="${fy + 74}" width="${(w - 68) / 4 - 22}" height="8" rx="3" fill="${shade}"/>`;
    }
  }
  s += `<rect x="${x - 60}" y="${y - 150}" width="120" height="150" rx="8" fill="#3E5A73"/><rect x="${x - 80}" y="${y - 160}" width="160" height="16" rx="6" fill="${shade}"/>`;
  return s;
}

// Letrero tipo "SE ARRIENDA". Cuelga del punto (x, y).
function sign({ x, y, w = 360, h = 220, rot = 0, l1 = 'SE', l2 = 'ARRIENDA', color = '#E5322D', fs = 64, sub = '+56 9 •••• ••••' }) {
  return `<g transform="translate(${x},${y}) rotate(${rot})">
    <path d="M${-w / 3},0 L0,-50 L${w / 3},0" fill="none" stroke="#6B6B76" stroke-width="5"/>
    <rect x="${-w / 2}" y="0" width="${w}" height="${h}" rx="14" fill="${color}"/>
    <rect x="${-w / 2 + 12}" y="12" width="${w - 24}" height="${h - 24}" rx="8" fill="none" stroke="#fff" stroke-width="4"/>
    ${l1 ? `<text x="0" y="${h * 0.38}" text-anchor="middle" font-family="J" font-weight="800" font-size="${fs * 0.7}" fill="#fff">${xml(l1)}</text>` : ''}
    <text x="0" y="${l1 ? h * 0.7 : h * 0.6}" text-anchor="middle" font-family="J" font-weight="800" font-size="${fs}" fill="#fff">${xml(l2)}</text>
    ${sub ? `<text x="0" y="${h - 26}" text-anchor="middle" font-family="F" font-weight="700" font-size="22" fill="#fff" opacity=".9">${xml(sub)}</text>` : ''}
  </g>`;
}

function ghost({ x, y, s = 1, op = 0.95, wave = 0 }) {
  return `<g transform="translate(${x},${y}) scale(${s})" opacity="${op}">
    <ellipse cx="0" cy="150" rx="80" ry="14" fill="rgba(0,0,0,.12)"/>
    <path d="M-95,60 L-95,-50 C-95,-160 95,-160 95,-50 L95,60 Q80,${80 + wave} 63,58 Q47,${80 - wave} 32,58 Q16,${80 + wave} 0,58 Q-16,${80 - wave} -32,58 Q-47,${80 + wave} -63,58 Q-80,${80 - wave} -95,60 Z" fill="#FFFFFF"/>
    <path d="M95,-50 C95,-120 60,-150 20,-158 C70,-130 80,-80 78,0 L78,52 Q86,62 95,60 Z" fill="#E6E1F5"/>
    <ellipse cx="-30" cy="-50" rx="13" ry="19" fill="#1E1A28"/><ellipse cx="30" cy="-50" rx="13" ry="19" fill="#1E1A28"/>
    <ellipse cx="0" cy="-8" rx="15" ry="18" fill="#1E1A28"/>
    <circle cx="-54" cy="-22" r="12" fill="#F7A6C0" opacity=".6"/><circle cx="54" cy="-22" r="12" fill="#F7A6C0" opacity=".6"/>
  </g>`;
}

function clock({ x, y, r = 110, minutes = 0, hour = 11, face = '#FFFFFF', ink = '#2A2333' }) {
  const mAng = minutes * 6, hAng = (hour % 12) * 30 + minutes * 0.5;
  let ticks = '';
  for (let i = 0; i < 12; i++) ticks += `<rect x="-4" y="${-r + 14}" width="8" height="${i % 3 ? 14 : 24}" rx="3" fill="${ink}" transform="rotate(${i * 30})"/>`;
  return `<g transform="translate(${x},${y})"><circle r="${r + 12}" fill="${ink}"/><circle r="${r}" fill="${face}"/>${ticks}
    <rect x="-7" y="${-r * 0.5}" width="14" height="${r * 0.5}" rx="7" fill="${ink}" transform="rotate(${hAng})"/>
    <rect x="-5" y="${-r * 0.78}" width="10" height="${r * 0.78}" rx="5" fill="#E5484D" transform="rotate(${mAng})"/>
    <circle r="12" fill="${ink}"/></g>`;
}

function tumbleweed({ x, y, r = 70, rot = 0 }) {
  let s = '';
  for (let i = 0; i < 9; i++) s += `<ellipse rx="${r}" ry="${r * 0.45}" fill="none" stroke="#B0844F" stroke-width="5" transform="rotate(${i * 20})"/>`;
  return `<g transform="translate(${x},${y}) rotate(${rot})">${s}<circle r="${r * 0.35}" fill="none" stroke="#8E6638" stroke-width="5"/></g>`;
}

function check(x, y, r = 34, fill = '#23A26D', sc = 1) {
  return `<g transform="translate(${x},${y}) scale(${sc})"><circle r="${r}" fill="${fill}"/><path d="M${-r * 0.42},0 L${-r * 0.1},${r * 0.32} L${r * 0.45},${-r * 0.3}" fill="none" stroke="#fff" stroke-width="${r * 0.2}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

function confetti(t, t0, cx, cy, n = 28, colors = ['#E5322D', '#FFD66B', '#2F7F79', '#748DED', '#F28B82']) {
  const k = prog(t, t0, t0 + 1.6); if (k <= 0 || k >= 1) return '';
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i, sp = 260 + (i % 5) * 70;
    const px = cx + Math.cos(a) * sp * eo(k), py = cy + Math.sin(a) * sp * eo(k) + 500 * k * k;
    s += `<rect x="${px}" y="${py}" width="16" height="26" rx="4" fill="${colors[i % colors.length]}" opacity="${1 - k}" transform="rotate(${i * 40 + k * 400},${px},${py})"/>`;
  }
  return s;
}

window.IL = { clamp, prog, eo, eio, back, pop, fade, lerp, xml, spark, person, phone, inboxRow, bubble, building, sign, ghost, clock, tumbleweed, check, confetti };
})();
