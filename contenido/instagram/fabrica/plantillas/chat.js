// Plantilla CHAT: gancho con notificaciones → conversación cliente / agente de IA en el teléfono → remate → cierre.
// Guion: { gancho, notifs: [3 textos cortos], momento, chat: { titulo, mensajes: [['c'|'a', texto], ...] }, remate, logros: [2 textos], palabra }
FABRICA.PLANTILLAS.chat = (S, P, U) => {
  const { prog, eo, pop, fade, lerp, bubble, phone, check, xml } = IL;
  const H1 = 3.0;
  const W = 780, PH = 1040, SW = W - 40, SH = PH - 40, MAXW = 540, FS = 33;
  const mineFill = P.dark ? P.bg : P.ink;

  // Diagramación y tiempos de los mensajes.
  let cur = H1 + 0.8, y = 158;
  const items = [];
  for (const [who, text] of (S.chat && S.chat.mensajes) || []) {
    const mine = who === 'a';
    const h = bubble({ x: 0, y: 0, maxW: MAXW, text, mine, label: mine ? 'Agente IA' : '', fs: FS }).h;
    if (mine) { items.push({ mine, text, typing: cur, at: cur + 0.8, y, h }); cur += 0.8; }
    else items.push({ mine, text, at: cur, y, h });
    cur += 0.6 + text.length * 0.033;
    y += h + 18;
  }
  const chatEnd = cur + 0.7, R = chatEnd + 3.0, END = R + 3.4;
  // Desplazamiento del chat cuando los mensajes no caben.
  const events = [];
  items.forEach((m) => { if (m.typing != null) events.push([m.typing, m.y + 72]); events.push([m.at, m.y + m.h]); });
  const scrollAt = (t) => {
    let s = 0;
    for (const [te, bottom] of events) {
      const target = Math.max(0, bottom - (SH - 30));
      if (t < te) break;
      s = lerp(s, target, eo(prog(t, te, te + 0.3)));
    }
    return s;
  };

  const notifs = (S.notifs || []).slice(0, 3);
  const NPOS = [[110, 790], [420, 930], [140, 1070]];
  const COLS = [P.acc, P.acc2, '#E2A23B'];
  const pill = (x, yy, text, color, sc, op) => {
    const w = Math.min(860, text.length * 17 + 140);
    return `<g opacity="${op}" transform="translate(${x + w / 2},${yy + 43}) scale(${sc}) translate(${-w / 2},-43)">
      <rect x="4" y="8" width="${w}" height="86" rx="43" fill="rgba(0,0,0,.12)"/><rect width="${w}" height="86" rx="43" fill="#FFFFFF"/>
      <circle cx="44" cy="43" r="26" fill="${color}"/><text x="88" y="54" font-family="F" font-weight="700" font-size="31" fill="#15141B">${xml(text)}</text></g>`;
  };
  const logroPill = (yy, text, sc, op) => {
    const w = Math.min(860, text.length * 20 + 150);
    return `<g opacity="${op}" transform="translate(540,${yy + 46}) scale(${sc}) translate(${-w / 2},-46)">
      <rect x="4" y="8" width="${w}" height="92" rx="46" fill="rgba(0,0,0,.12)"/><rect width="${w}" height="92" rx="46" fill="#FFFFFF"/>
      ${check(52, 46, 28, '#23A26D')}<text x="98" y="58" font-family="J" font-weight="800" font-size="36" fill="#15141B">${xml(text)}</text></g>`;
  };

  const sonidos = [
    ...notifs.map((_, i) => ({ t: 0.7 + i * 0.4, s: 'notif', n: i })),
    { t: H1, s: 'whoosh' },
    ...items.flatMap((m) => (m.typing != null ? [{ t: m.typing, s: 'typing', dur: m.at - m.typing }, { t: m.at, s: 'msg_out' }] : [{ t: m.at, s: 'msg_in' }])),
    { t: chatEnd, s: 'whoosh' },
    ...(S.logros || []).slice(0, 2).map((_, i) => ({ t: chatEnd + 0.9 + i * 0.4, s: 'check' })),
    { t: R - 0.05, s: 'whoosh' }, { t: R + 0.1, s: 'tada' },
  ];
  const secciones = [{ t: 0, modo: 'suave' }, { t: R, modo: 'cierre' }];

  return {
    duration: END,
    sonidos,
    secciones,
    cover: 2.2,
    render(t) {
      let svg = '', html = '';
      // 1 · Gancho
      if (t < H1 + 0.3) {
        const op = 1 - eo(prog(t, H1 - 0.1, H1 + 0.25));
        notifs.forEach((n, i) => { const a = 0.7 + i * 0.4; if (t >= a) svg += pill(NPOS[i][0], NPOS[i][1], n, COLS[i], pop(t, a, 0.4), op); });
        svg += `<g opacity="${op}">${U.quien({ x: 540, y: 1760, s: 0.74, mood: t > 1.9 ? 'o' : 'sad', armL: 20, armR: 150, itemR: 'phone', sweat: 0.5 + 0.4 * Math.sin(t * 6), blink: (t % 2.6) < 0.12 })}</g>`;
        html += `<div class="k" style="top:250px;opacity:${op * eo(prog(t, 0.05, 0.4))}">${U.esc(U.rubroNombre)}</div>`;
        html += U.texto(t, S.gancho, { top: 320, a: 0.15, b: H1 + 0.2, maxH: 420 });
      }
      // 2 · Conversación
      if (t >= H1 && t < chatEnd + 0.3) {
        const op = fade(t, H1, chatEnd + 0.25);
        const py = lerp(1920, 430, eo(prog(t, H1, H1 + 0.55)));
        const sc = scrollAt(t);
        let c = `<g transform="translate(0,${-sc})">`;
        for (const m of items) {
          if (m.typing != null && t >= m.typing && t < m.at) c += U.escribiendo(SW - 20 - 128, m.y, t, '#E4E2EA', '#7C7689');
          if (t >= m.at) c += bubble({ x: m.mine ? SW - 20 : 20, y: m.y, maxW: MAXW, text: m.text, mine: m.mine, label: m.mine ? 'Agente IA' : '', fs: FS, sc: Math.min(1, pop(t, m.at, 0.35)), dark: mineFill, light: '#EEF0F4', labelColor: P.dark ? P.acc : '#3CC3F7' }).svg;
        }
        c += '</g>';
        svg += `<g opacity="${op}">${phone({ x: 150, y: py, w: W, h: PH, content: c, title: (S.chat && S.chat.titulo) || 'Chat' })}</g>`;
        html += U.texto(t, S.momento || 'Así responde un *agente de IA*', { top: 268, a: H1 + 0.1, b: chatEnd + 0.25, maxH: 140, max: 76, min: 48 });
        html += `<div class="tiny" style="top:1500px;opacity:${op}">Ejemplo con datos ficticios</div>`;
      }
      // 3 · Remate
      if (t >= chatEnd && t < R + 0.3) {
        const op = fade(t, chatEnd, R + 0.25);
        (S.logros || []).slice(0, 2).forEach((l, i) => { const a = chatEnd + 0.9 + i * 0.4; if (t >= a) svg += logroPill(830 + i * 120, l, pop(t, a, 0.4), op); });
        svg += `<g opacity="${op}">${U.quien({ x: 540, y: 1740, s: 0.78, mood: 'big', armL: 18, armR: 24, itemR: 'mug', bob: Math.sin(t * 3) * 6, blink: (t % 2.4) < 0.12 })}</g>`;
        html += U.texto(t, S.remate, { top: 320, a: chatEnd + 0.1, b: R + 0.25, maxH: 440 });
      }
      // 4 · Cierre
      if (t >= R) { const c = U.cierre(t, R, S, P, U.quien); svg += c.svg; html += c.html; }
      return { svg, html, sinMarca: t >= R };
    },
  };
};
