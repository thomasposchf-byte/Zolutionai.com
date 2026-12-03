// Plantilla ANTES / DESPUÉS: gancho → "Sin IA" (problemas con ✕, personaje estresado, reloj corriendo)
// → barrido de color → "Con IA" (resultados con ✓, personaje tranquilo) → palabra clave.
// Guion: { gancho, antes: { titulo?, puntos: [3] }, despues: { titulo?, puntos: [3] }, palabra }
FABRICA.PLANTILLAS['antes-despues'] = (S, P, U) => {
  const { prog, eo, pop, fade, lerp, clock, check } = IL;
  const H1 = 2.9;
  const A = (S.antes && S.antes.puntos) || [], D = (S.despues && S.despues.puntos) || [];
  const len = (arr) => arr.reduce((s, x) => s + x.length, 0);
  const dA = Math.max(4.2, 1.4 + A.length * 0.7 + len(A) * 0.03), dD = Math.max(4.2, 1.4 + D.length * 0.7 + len(D) * 0.03);
  const A0 = H1, A1 = A0 + dA, D0 = A1 + 0.5, D1 = D0 + dD, END = D1 + 3.4;
  const gris = P.dark ? 'rgba(0,0,0,.45)' : 'rgba(60,60,72,.32)';

  const xIcon = (x, y, sc) => `<g transform="translate(${x},${y}) scale(${sc})"><circle r="34" fill="#E5484D"/><path d="M-12,-12 L12,12 M12,-12 L-12,12" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g>`;
  const puntos = (t, arr, a0, icon) => {
    let svg = '', html = '';
    arr.forEach((p, i) => {
      const a = a0 + 0.7 + i * 0.75, y = 560 + i * 200;
      if (t < a) return;
      const k = eo(prog(t, a, a + 0.35));
      svg += `<g opacity="${k}"><rect x="70" y="${y - 14}" width="940" height="170" rx="40" fill="rgba(255,255,255,.92)"/></g>${icon(150, y + 71, pop(t, a, 0.4))}`;
      html += `<div class="p" style="left:210px;top:${y + 4}px;width:770px;height:140px;display:flex;align-items:center;opacity:${k};font-size:${U.fit(p, 'p', 770, 140, 48, 32)}px;color:#15141B">${U.esc(p)}</div>`;
    });
    return { svg, html };
  };

  const sonidos = [
    { t: 0.3, s: 'pop' },
    { t: A0 + 0.1, s: 'whoosh' },
    ...A.map((_, i) => ({ t: A0 + 0.7 + i * 0.75, s: 'thud' })),
    { t: A0 + 0.6, s: 'tick', dur: A1 - A0 - 0.6 },
    { t: A1 - 0.1, s: 'swoop' },
    { t: D0 + 0.25, s: 'ding' },
    ...D.map((_, i) => ({ t: D0 + 0.9 + i * 0.75, s: 'check' })),
    { t: D1 - 0.05, s: 'whoosh' }, { t: D1 + 0.1, s: 'tada' },
  ];
  const secciones = [{ t: 0, modo: 'tenso' }, { t: A1 - 0.1, modo: 'brillante' }, { t: D1, modo: 'cierre' }];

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
        svg += `<g opacity="${op}">${U.quien({ x: 360, y: 1760, s: 0.72, mood: 'sad', armL: 150, armR: 20, sweat: 0.6, blink: (t % 2.6) < 0.12 })}${U.quien({ x: 760, y: 1760, s: 0.72, mood: 'big', armL: 18, armR: 24, itemR: 'mug', flip: true, blink: (t % 2.3) < 0.12 })}</g>`;
        html += `<div class="k" style="top:250px;opacity:${op * eo(prog(t, 0.05, 0.4))}">${U.esc(U.rubroNombre)}</div>`;
        html += U.texto(t, S.gancho, { top: 320, a: 0.15, b: H1 + 0.2, maxH: 520 });
      }
      // 2 · Sin IA
      if (t >= A0 && t < D0) {
        const op = fade(t, A0, D0 + 0.2);
        svg += `<rect width="1080" height="1920" fill="${gris}" opacity="${op}"/>`;
        const pA = puntos(t, A, A0, xIcon);
        svg += `<g opacity="${op}">${pA.svg}${clock({ x: 860, y: 1330, r: 95, minutes: (t - A0) * 140, hour: 11 + (t - A0) * 2.3, face: '#FFFFFF', ink: '#2A2333' })}${U.quien({ x: 330, y: 1790, s: 0.66, mood: (t - A0) > 2 ? 'o' : 'sad', armL: 150, armR: 150, itemR: 'phone', sweat: 0.6 + 0.4 * Math.sin(t * 7), blink: (t % 2.6) < 0.12 })}</g>`;
        html += `<div class="pill" style="top:330px;background:#2A2333;color:#fff;opacity:${op};transform:translateX(-50%) scale(${pop(t, A0 + 0.1, 0.4)})">${U.esc((S.antes && S.antes.titulo) || 'Sin IA')}</div>` + `<div style="opacity:${op}">${pA.html}</div>`;
      }
      // Barrido
      if (t >= A1 - 0.1 && t < D0 + 0.6) {
        const grow = eo(prog(t, A1 - 0.1, D0)), shrink = eo(prog(t, D0, D0 + 0.55));
        svg += `<circle cx="540" cy="960" r="${grow * 1200}" fill="${P.acc}" opacity="${1 - shrink}"/>`;
      }
      // 3 · Con IA
      if (t >= D0 && t < D1 + 0.3) {
        const op = fade(t, D0, D1 + 0.25);
        const pD = puntos(t, D, D0 + 0.2, (x, y, sc) => check(x, y, 34, '#23A26D', sc));
        svg += `<g opacity="${op}">${pD.svg}${clock({ x: 860, y: 1330, r: 95, minutes: 20 + (t - D0) * 6, hour: 10, face: '#FFFFFF', ink: P.ink === '#FFFFFF' ? '#2A2333' : P.ink })}${U.quien({ x: 330, y: 1790, s: 0.66, mood: 'big', armL: 18, armR: 24, itemR: 'mug', bob: Math.sin(t * 3) * 6, blink: (t % 2.4) < 0.12 })}</g>`;
        html += `<div class="pill" style="top:330px;background:${P.acc};color:${P.onacc};opacity:${op};transform:translateX(-50%) scale(${pop(t, D0 + 0.25, 0.45)})">${U.esc((S.despues && S.despues.titulo) || 'Con un agente de IA')}</div>` + `<div style="opacity:${op}">${pD.html}</div>`;
      }
      // 4 · Cierre
      if (t >= D1) { const c = U.cierre(t, D1, S, P, U.quien); svg += c.svg; html += c.html; }
      return { svg, html, sinMarca: t >= D1 };
    },
  };
};
