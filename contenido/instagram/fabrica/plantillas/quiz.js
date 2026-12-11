// Plantilla QUIZ: gancho → preguntas → puntaje con apodos → giro opcional → palabra clave.
// Tres mecánicas, según S.mecanica:
//   "opciones" (por defecto): preguntas: [{ nivel: facil|media|dificil|final, pregunta, opciones: [3 textos], correcta: 0|1|2 }]
//   "sino":     preguntas: [{ pregunta }]   (el público cuenta sus «sí»; no hay respuesta correcta)
//   "iahumano": preguntas: [{ cliente, respuesta, es: "ia"|"humano" }]
// Guion común: { gancho, gancho_sub?, kicker?, preguntas, puntaje_titulo?, puntaje: [[rango, apodo], ...], mandar, giro?, nota?, etiqueta?, palabra }
FABRICA.PLANTILLAS.quiz = (S, P, U) => {
  const { clamp, prog, eo, pop, fade, lerp, bubble, check, confetti } = IL;
  const mec = S.mecanica || 'opciones';
  const Q = S.preguntas || [];
  const N = Q.length;
  const H1 = 3.0;
  const NIV = { facil: { t: 'FÁCIL', c: '#23A26D' }, media: { t: 'MEDIA', c: '#F08A00' }, dificil: { t: 'DIFÍCIL', c: '#E5322D' }, final: { t: 'FINAL', c: '#7C3AED' } };
  const VERDE = '#23A26D', ROJO = '#E5322D';
  const TINTA = '#15141B';

  // Medidor de altura de texto (para centrar en las tarjetas).
  const meas = document.createElement('div'); document.body.appendChild(meas);
  const altoDe = (text, cls, w, fs) => {
    meas.className = cls;
    meas.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;right:auto;width:${w}px;font-size:${fs}px`;
    meas.innerHTML = U.esc(String(text).replace(/\*/g, ''));
    return meas.scrollHeight;
  };

  // Posiciones del gancho: el subtítulo y la leyenda siguen al título, sea cual sea su alto.
  const fsT = U.fit(S.gancho, 'h', 940, 520, 104, 56), hT = altoDe(S.gancho, 'h', 940, fsT);
  const subTop = 430 + hT + 70;
  const fsS = S.gancho_sub ? U.fit(S.gancho_sub, 's', 900, 200, 50, 36) : 0, hS = S.gancho_sub ? altoDe(S.gancho_sub, 's', 900, fsS) : 0;
  const legY = subTop + hS + 100;

  // ---------- Tiempos ----------
  let cur = H1;
  const T = Q.map((q) => {
    let intro, think, rev;
    if (mec === 'sino') {
      intro = 0.45; think = clamp(1.6 + (q.pregunta || '').length / 45, 2.4, 3.2); rev = 0.4;
    } else if (mec === 'iahumano') {
      intro = 1.05; think = clamp(1.6 + ((q.cliente || '').length + (q.respuesta || '').length) / 70, 2.4, 3.4); rev = 1.2;
    } else {
      const chars = (q.pregunta || '').length + (q.opciones || []).join('').length;
      intro = 0.5; think = clamp(1.8 + chars / 60, 2.6, 3.8); rev = 0.95;
    }
    const r = { a: cur, m: cur + intro, k: cur + intro + think, b: cur + intro + think + rev };
    cur = r.b; return r;
  });
  const rows = S.puntaje || [];
  const PUN = cur, PUNE = PUN + 1.0 + rows.length * 0.4 + 2.8;
  const G = S.giro ? 2.8 : 0;
  const CE = PUNE + G, END = CE + 3.4;

  const sonidos = [{ t: 0.25, s: 'pop' }];
  Q.forEach((q, i) => {
    const { a, m, k } = T[i];
    sonidos.push({ t: a, s: 'whoosh' });
    if (mec === 'iahumano') {
      sonidos.push({ t: a + 0.2, s: 'msg_in' }, { t: a + 0.55, s: 'typing', dur: m - a - 0.6 }, { t: m, s: 'msg_out' });
      sonidos.push({ t: m + 0.15, s: 'tick', dur: Math.max(0.6, k - m - 0.15) }, { t: k, s: 'ding' });
    } else {
      sonidos.push({ t: a + 0.15, s: 'pop', n: (i % 5) + 1 }, { t: m, s: 'tick', dur: k - m });
      sonidos.push(mec === 'sino' ? { t: k, s: 'pop', n: 4 } : { t: k, s: 'ding' });
    }
  });
  sonidos.push({ t: PUN - 0.05, s: 'whoosh' }, ...rows.map((_, i) => ({ t: PUN + 0.5 + i * 0.4, s: 'pop', n: i + 1 })));
  if (G) sonidos.push({ t: PUNE - 0.05, s: 'whoosh' }, { t: PUNE + 0.25, s: 'check' });
  sonidos.push({ t: CE - 0.05, s: 'whoosh' }, { t: CE + 0.1, s: 'tada' });
  const secciones = [{ t: 0, modo: 'pulso' }, { t: PUN, modo: 'brillante' }, { t: CE, modo: 'cierre' }];

  // ---------- Piezas ----------
  const tierColors = (n) => {
    const base = ['#E5322D', '#F08A00', '#2F7BFF', VERDE];
    return Array.from({ length: n }, (_, i) => base[n === 1 ? 3 : Math.round(i * 3 / (n - 1))]);
  };
  const levels = [...new Set(Q.map((q) => q.nivel).filter(Boolean))];

  const badge = (t, a, i, m, k) => {
    const R = 68, C = 2 * Math.PI * R;
    const f = 1 - clamp((t - m) / Math.max(0.1, k - m), 0, 1);
    const sc = pop(t, a + 0.1, 0.45);
    return `<g transform="translate(150,384) scale(${sc})"><circle r="80" fill="#FFFFFF"/>
      <circle r="${R}" fill="none" stroke="rgba(0,0,0,.14)" stroke-width="12"/>
      <circle r="${R}" fill="none" stroke="${P.acc2}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${f * C} ${C}" transform="rotate(-90)"/>
      <circle r="52" fill="${P.acc}"/><text y="22" text-anchor="middle" font-family="J" font-weight="800" font-size="62" fill="${P.onacc}">${i + 1}</text></g>`;
  };
  const card = (y, h) => `<rect x="70" y="${y + 14}" width="940" height="${h}" rx="56" fill="rgba(0,0,0,.10)"/><rect x="70" y="${y}" width="940" height="${h}" rx="56" fill="#FFFFFF"/>`;
  const pill = (t, a, text, bg, fg) => `<div class="pill" style="top:292px;background:${bg};color:${fg};transform:translateX(-50%) scale(${pop(t, a + 0.05, 0.4)})">${U.esc(text)}</div>`;
  const boton = (x, y, w, h, fill, txt, fs, ink, sc = 1, op = 1) => `<g opacity="${op}" transform="translate(${x + w / 2},${y + h / 2}) scale(${sc}) translate(${-w / 2},${-h / 2})"><rect x="0" y="12" width="${w}" height="${h}" rx="48" fill="rgba(0,0,0,.12)"/><rect width="${w}" height="${h}" rx="48" fill="${fill}"/><text x="${w / 2}" y="${h / 2 + fs * 0.35}" text-anchor="middle" font-family="J" font-weight="800" font-size="${fs}" fill="${ink}">${U.esc(txt)}</text></g>`;

  // Pregunta de opciones múltiples.
  function escenaOpciones(t, q, i, { a, m, k, b }) {
    const OY = [830, 1002, 1174], OH = 150;
    const nv = NIV[q.nivel] || NIV.media;
    let svg = card(384, 400) + badge(t, a, i, m, k), html = pill(t, a, nv.t, nv.c, '#FFFFFF');
    const fs = U.fit(q.pregunta, 'h', 800, 330, 66, 40), hq = altoDe(q.pregunta, 'h', 800, fs);
    html += `<div style="--acc:${P.accTexto}">${U.texto(t, q.pregunta, { top: Math.round(384 + (400 - hq) / 2 + 6), a: a + 0.15, b: b + 0.3, w: 800, left: 140, maxH: 330, max: 66, min: 40, color: TINTA, stagger: 0.03 })}</div>`;
    (q.opciones || []).forEach((txt, j) => {
      const ap = eo(prog(t, a + 0.35 + j * 0.14, a + 0.75 + j * 0.14));
      if (ap <= 0) return;
      const rev = t >= k, ok = j === q.correcta, win = rev && ok;
      const op = ap * (rev && !ok ? 0.35 : 1);
      const sc = win ? 1 + 0.035 * Math.sin(Math.PI * clamp((t - k) / 0.4, 0, 1)) : 1;
      const yy = OY[j] + (1 - ap) * 60;
      svg += `<g opacity="${op}" transform="translate(540,${yy + OH / 2}) scale(${sc}) translate(-540,${-OH / 2})">
        <rect x="90" y="12" width="900" height="${OH}" rx="42" fill="rgba(0,0,0,.10)"/><rect x="90" width="900" height="${OH}" rx="42" fill="${win ? VERDE : '#FFFFFF'}"/>
        <circle cx="170" cy="${OH / 2}" r="44" fill="${win ? '#FFFFFF' : P.acc}"/>
        <text x="170" y="${OH / 2 + 18}" text-anchor="middle" font-family="J" font-weight="800" font-size="50" fill="${win ? VERDE : P.onacc}">${'ABC'[j]}</text>
        ${win ? check(936, OH / 2, 38, '#0F7A4D') : ''}</g>`;
      const fo = U.fit(txt, 'p', 640, 126, 54, 28);
      html += `<div style="position:absolute;left:240px;width:640px;top:${yy}px;height:${OH}px;display:flex;align-items:center;font:700 ${fo}px/1.18 F;color:${win ? '#FFFFFF' : TINTA};opacity:${op}">${U.esc(txt)}</div>`;
    });
    return { svg, html };
  }

  // Pregunta de sí / no.
  function escenaSiNo(t, q, i, { a, m, k, b }) {
    const fs = U.fit(q.pregunta, 'h', 800, 380, 78, 44), hq = altoDe(q.pregunta, 'h', 800, fs);
    let svg = card(384, 500) + badge(t, a, i, m, k), html = pill(t, a, `${S.etiqueta || 'Pregunta'} ${i + 1} de ${N}`, P.acc, P.onacc);
    html += `<div style="--acc:${P.accTexto}">${U.texto(t, q.pregunta, { top: Math.round(384 + (500 - hq) / 2 + 8), a: a + 0.15, b: b + 0.3, w: 800, left: 140, maxH: 380, max: 78, min: 44, color: TINTA, stagger: 0.03 })}</div>`;
    const ap = eo(prog(t, a + 0.4, a + 0.8)), rv = t >= k ? 1 + 0.05 * Math.sin(Math.PI * clamp((t - k) / 0.35, 0, 1)) : 1;
    svg += boton(90, 960 + (1 - ap) * 60, 430, 210, VERDE, 'SÍ', 110, '#FFFFFF', rv, ap) + boton(560, 960 + (1 - ap) * 60, 430, 210, ROJO, 'NO', 110, '#FFFFFF', rv, ap);
    html += `<div class="s" style="top:1240px;opacity:${eo(prog(t, a + 0.7, a + 1.1))};color:${P.ink}">${U.esc(S.pista || 'Cuenta tus *SÍ*').replace(/\*(.*?)\*/g, '<em>$1</em>')}</div>`;
    return { svg, html };
  }

  // Mensaje de un cliente y respuesta: ¿la escribió una IA o una persona?
  function escenaIaHumano(t, q, i, { a, m, k, b }) {
    const esIA = q.es === 'ia';
    let svg = card(384, 680) + badge(t, a, i, m, k), html = pill(t, a, `${S.etiqueta || 'Mensaje'} ${i + 1} de ${N}`, P.acc, P.onacc);
    const FS = 44;
    const c = bubble({ x: 120, y: 500, maxW: 700, text: q.cliente, mine: false, label: 'Cliente', fs: FS, sc: Math.min(1, pop(t, a + 0.2, 0.35)), light: '#EEF0F4' });
    svg += c.svg;
    const yR = 500 + c.h + 36;
    const r = bubble({ x: 960, y: yR, maxW: 780, text: q.respuesta, mine: true, label: 'Respuesta', fs: FS, sc: Math.min(1, pop(t, m, 0.35)), dark: P.dark ? P.bg : P.ink, labelColor: P.dark ? P.acc : '#3CC3F7' });
    if (t >= a + 0.55 && t < m) svg += U.escribiendo(960 - 128, yR, t, '#E4E2EA', '#7C7689');
    if (t >= m) svg += r.svg;
    const ap = eo(prog(t, m + 0.1, m + 0.5)), rev = t >= k;
    const winIA = rev && esIA, winH = rev && !esIA;
    const opIA = ap * (rev && !esIA ? 0.35 : 1), opH = ap * (rev && esIA ? 0.35 : 1);
    const pulso = rev ? 1 + 0.05 * Math.sin(Math.PI * clamp((t - k) / 0.4, 0, 1)) : 1;
    svg += boton(90, 1130 + (1 - ap) * 60, 430, 190, winIA ? VERDE : '#FFFFFF', 'IA', 92, winIA ? '#FFFFFF' : P.accTexto, winIA ? pulso : 1, opIA);
    svg += boton(560, 1130 + (1 - ap) * 60, 430, 190, winH ? VERDE : '#FFFFFF', 'HUMANO', 66, winH ? '#FFFFFF' : P.accTexto, winH ? pulso : 1, opH);
    if (rev) {
      html += `<div class="s" style="top:1380px;opacity:${eo(prog(t, k + 0.1, k + 0.4))};color:${P.ink};font-weight:800">${U.esc(esIA ? 'Lo escribió una *IA*' : 'Lo escribió una *persona*').replace(/\*(.*?)\*/g, '<em>$1</em>')}</div>`;
    }
    return { svg, html };
  }

  const escena = mec === 'sino' ? escenaSiNo : mec === 'iahumano' ? escenaIaHumano : escenaOpciones;

  return {
    duration: END,
    sonidos,
    secciones,
    cover: 2.0,
    render(t) {
      let svg = '', html = '';
      // 1 · Gancho
      if (t < H1 + 0.3) {
        const op = 1 - eo(prog(t, H1 - 0.1, H1 + 0.25));
        svg += `<g opacity="${op}">${U.quien({ x: 540, y: 1760, s: 0.8, mood: t > 1.4 ? 'big' : 'smile', armL: 10, armR: 160 + 10 * Math.sin(t * 7), blink: (t % 2.6) < 0.12 })}</g>`;
        html += `<div class="k" style="top:350px;opacity:${op * eo(prog(t, 0.05, 0.4))}">${U.esc(S.kicker || 'Quiz')}</div>`;
        html += U.texto(t, S.gancho, { top: 430, a: 0.15, b: H1 + 0.2, maxH: 520, max: 104 });
        if (S.gancho_sub) html += U.texto(t, S.gancho_sub, { cls: 's', top: subTop, a: 0.7, b: H1 + 0.2, maxH: 200, max: 50, min: 36, color: P.ink });
        if (mec === 'opciones' && levels.length) {
          const W = { facil: 190, media: 190, dificil: 220, final: 190 }, gap = 16;
          const total = levels.reduce((s, n) => s + W[n], 0) + gap * (levels.length - 1);
          let x = (1080 - total) / 2;
          levels.forEach((n, j) => {
            const sc = pop(t, 1.1 + j * 0.25, 0.4), w = W[n];
            svg += `<g opacity="${op}" transform="translate(${x + w / 2},${legY + 32}) scale(${sc}) translate(${-w / 2},-32)"><rect width="${w}" height="64" rx="32" fill="${NIV[n].c}"/><text x="${w / 2}" y="43" text-anchor="middle" font-family="J" font-weight="800" font-size="28" letter-spacing="2" fill="#FFFFFF">${NIV[n].t}</text></g>`;
            x += w + gap;
          });
        }
      }
      // 2 · Preguntas
      Q.forEach((q, i) => {
        const { a, b } = T[i];
        if (t < a - 0.05 || t > b + 0.35) return;
        const dx = (1 - eo(prog(t, a, a + 0.45))) * 1100 - eo(prog(t, b - 0.05, b + 0.3)) * 1100;
        const e = escena(t, q, i, T[i]);
        svg += `<g transform="translate(${dx},0)">${e.svg}</g>`;
        html += `<div style="position:absolute;inset:0;transform:translateX(${dx}px)">${e.html}${S.nota ? `<div class="tiny" style="top:1545px">${U.esc(S.nota)}</div>` : ''}</div>`;
        let dots = '';
        Q.forEach((_, j) => { dots += `<circle cx="${540 + (j - (N - 1) / 2) * 44}" cy="1480" r="${j === i ? 13 : 9}" fill="${j <= i ? P.acc : (P.dark ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.18)')}"/>`; });
        svg += `<g opacity="${fade(t, a, b + 0.3)}">${dots}</g>`;
      });
      if (t >= H1 && t < PUN + 0.3) {
        const op = fade(t, H1, PUN + 0.25);
        html += `<div class="k" style="top:200px;opacity:${op}">${U.esc(S.kicker || 'Quiz')}</div>`;
        svg += `<g opacity="${op}">${U.quien({ x: 170, y: 1900, s: 0.42, mood: 'smile', armL: 10, armR: 20, bob: Math.sin(t * 4) * 5, blink: (t % 2.4) < 0.12 })}</g>`;
      }
      // 3 · Puntaje
      if (t >= PUN && t < PUNE + 0.3) {
        const op = fade(t, PUN, PUNE + 0.25), col = tierColors(rows.length);
        html += U.texto(t, S.puntaje_titulo || '¿Cuántas acertaste?', { top: 270, a: PUN + 0.05, b: PUNE + 0.25, maxH: 200, max: 96, min: 56 });
        rows.forEach(([rango, apodo], i) => {
          const a2 = PUN + 0.5 + i * 0.4, vis = eo(prog(t, a2, a2 + 0.25)) * op;
          if (vis <= 0) return;
          const y = 520 + i * 188, sc = pop(t, a2, 0.4);
          svg += `<g opacity="${vis}" transform="translate(540,${y + 70}) scale(${sc}) translate(-540,-70)"><rect x="90" y="12" width="900" height="140" rx="40" fill="rgba(0,0,0,.10)"/><rect x="90" width="900" height="140" rx="40" fill="#FFFFFF"/>
            <rect x="110" y="15" width="230" height="110" rx="30" fill="${col[i]}"/><text x="225" y="92" text-anchor="middle" font-family="J" font-weight="800" font-size="${rango.length > 4 ? 52 : 62}" fill="#FFFFFF">${U.esc(rango)}</text></g>`;
          const fs = U.fit(apodo, 'h', 560, 120, 54, 32);
          html += `<div style="position:absolute;left:370px;width:580px;top:${y}px;height:140px;display:flex;align-items:center;font:800 ${fs}px/1.04 J;letter-spacing:-.02em;color:${TINTA};opacity:${vis};transform:scale(${sc});transform-origin:170px 70px">${U.esc(apodo)}</div>`;
        });
        const yEnd = 520 + rows.length * 188 + 20, a3 = PUN + 0.5 + rows.length * 0.4;
        html += `<div class="pill" style="top:${yEnd}px;background:${P.acc};color:${P.onacc};opacity:${op * eo(prog(t, a3, a3 + 0.2))};transform:translateX(-50%) scale(${pop(t, a3, 0.4)})">Comenta tu puntaje</div>`;
        if (S.mandar) html += U.texto(t, S.mandar, { cls: 's', top: yEnd + 110, a: a3 + 0.3, b: PUNE + 0.25, maxH: 170, max: 44, min: 32, color: P.ink });
      }
      // 4 · Giro (opcional)
      if (G && t >= PUNE && t < CE + 0.3) {
        const op = fade(t, PUNE, CE + 0.25);
        svg += `<g opacity="${op}">${U.quien({ x: 540, y: 1760, s: 0.8, mood: 'big', armL: 18, armR: 24, itemR: 'mug', bob: Math.sin(t * 3) * 6, blink: (t % 2.4) < 0.12 })}</g>`;
        html += U.texto(t, S.giro, { top: 340, a: PUNE + 0.1, b: CE + 0.25, maxH: 560 });
      }
      // 5 · Cierre
      if (t >= CE) { const c = U.cierre(t, CE, S, P, U.quien); svg += c.svg; html += c.html; }
      return { svg, html, sinMarca: t >= CE };
    },
  };
};
