// Plantilla CUENTA: gancho → la cuenta que nadie hace (supuestos × supuestos) → resultado que sube como contador
// → el giro con IA → palabra clave. Los números son un ejemplo ilustrativo, no una estadística.
// Guion: { gancho, supuestos: [[valor, etiqueta], ...], resultado: { numero, prefijo?, unidad, texto }, giro: { titulo, texto }, palabra }
FABRICA.PLANTILLAS.cuenta = (S, P, U) => {
  const { prog, eo, pop, fade, lerp, clock } = IL;
  const H1 = 2.9;
  const sup = (S.supuestos || []).slice(0, 3);
  const R = S.resultado || {}, G = S.giro || {};
  const E0 = H1, E1 = E0 + 0.6 + sup.length * 1.0 + 0.4;   // supuestos
  const N1 = E1 + 3.6;                                       // resultado
  const G1 = N1 + 3.2, END = G1 + 3.4;                       // giro y cierre
  const fmt = (n) => Math.round(n).toLocaleString('es-CL');
  const cardFill = P.dark ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.88)';

  const sonidos = [
    { t: 0.3, s: 'tick', dur: H1 - 0.3 },
    { t: E0 - 0.05, s: 'whoosh' },
    ...sup.map((_, i) => ({ t: E0 + 0.5 + i * 1.0, s: 'pop', n: i + 1 })),
    { t: E1 + 0.3, s: 'count', dur: 1.7 },
    { t: E1 + 2.0, s: 'ding' },
    { t: N1, s: 'whoosh' }, { t: N1 + 0.15, s: 'pop', n: 5 },
    { t: G1 - 0.05, s: 'whoosh' }, { t: G1 + 0.1, s: 'tada' },
  ];
  const secciones = [{ t: 0, modo: 'pulso' }, { t: N1, modo: 'brillante' }, { t: G1, modo: 'cierre' }];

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
        svg += `<g opacity="${op}">${clock({ x: 540, y: 1180, r: 120, minutes: t * 90, hour: 9 + t, face: '#FFFFFF', ink: '#2A2333' })}${U.quien({ x: 540, y: 1790, s: 0.6, mood: 'o', armL: 150, armR: 150, sweat: 0.7, blink: (t % 2.6) < 0.12 })}</g>`;
        html += `<div class="k" style="top:250px;opacity:${op * eo(prog(t, 0.05, 0.4))}">${U.esc(U.rubroNombre)}</div>`;
        html += U.texto(t, S.gancho, { top: 320, a: 0.15, b: H1 + 0.2, maxH: 460 });
      }
      // 2 · Supuestos
      if (t >= E0 && t < N1 + 0.3) {
        const op = fade(t, E0, N1 + 0.25);
        const shrink = eo(prog(t, E1, E1 + 0.5));
        html += `<div class="k" style="top:270px;opacity:${op}">${U.esc(S.titulo_cuenta || 'La cuenta que nadie hace')}</div>`;
        sup.forEach(([valor, etiqueta], i) => {
          const a = E0 + 0.5 + i * 1.0;
          if (t < a) return;
          const k = eo(prog(t, a, a + 0.4));
          const y = lerp(440 + i * 270, 400 + i * 150, shrink), h = lerp(230, 130, shrink);
          svg += `<g opacity="${op * k}"><rect x="140" y="${y}" width="800" height="${h}" rx="40" fill="${cardFill}"/></g>`;
          html += `<div style="position:absolute;left:140px;width:800px;top:${y}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:${op * k}">
            <div style="font:800 ${lerp(104, 64, shrink)}px/1 J;letter-spacing:-.03em;color:${P.acc}">${U.esc(valor)}</div>
            <div style="font:600 ${lerp(40, 32, shrink)}px/1.2 F;color:${P.sub};margin-top:${lerp(12, 6, shrink)}px">${U.esc(etiqueta)}</div></div>`;
          if (i > 0) html += `<div style="position:absolute;left:0;width:1080px;text-align:center;top:${lerp(440 + i * 270 - 60, 400 + i * 150 - 34, shrink)}px;font:800 ${lerp(64, 44, shrink)}px/1 J;color:${P.ink};opacity:${op * k}">×</div>`;
        });
        // Resultado
        if (t >= E1) {
          const k = eo(prog(t, E1 + 0.3, E1 + 2.0));
          const yTop = 400 + sup.length * 150 + 10;
          html += `<div class="num" style="top:${yTop}px;opacity:${op * eo(prog(t, E1 + 0.2, E1 + 0.5))};font-size:${U.fit(`${R.prefijo || ''}${fmt(R.numero || 0)}`, 'num', 1000, 240, 230, 120)}px">${U.esc(R.prefijo || '')}${fmt((R.numero || 0) * k)}</div>`;
          html += `<div class="h" style="top:${yTop + 250}px;font-size:58px;opacity:${op * eo(prog(t, E1 + 1.6, E1 + 2.0))}">${U.esc(R.unidad || '')}</div>`;
          html += U.texto(t, R.texto || '', { cls: 's', top: yTop + 350, a: E1 + 2.0, b: N1 + 0.25, maxH: 180, max: 48, min: 34, color: P.ink });
        }
        html += `<div class="tiny" style="top:1500px;opacity:${op}">Ejemplo ilustrativo</div>`;
      }
      // 3 · Giro
      if (t >= N1 && t < G1 + 0.3) {
        const op = fade(t, N1, G1 + 0.25);
        svg += `<g opacity="${op}">${U.quien({ x: 540, y: 1770, s: 0.8, mood: 'big', armL: 18, armR: 24, itemR: 'mug', bob: Math.sin(t * 3) * 6, blink: (t % 2.4) < 0.12 })}</g>`;
        html += `<div class="pill" style="top:300px;background:${P.acc};color:${P.onacc};opacity:${op};transform:translateX(-50%) scale(${pop(t, N1 + 0.1, 0.45)})">${U.esc(G.titulo || 'Con un agente de IA')}</div>`;
        html += U.texto(t, G.texto || '', { top: 430, a: N1 + 0.4, b: G1 + 0.25, maxH: 520 });
      }
      // 4 · Cierre
      if (t >= G1) { const c = U.cierre(t, G1, S, P, U.quien); svg += c.svg; html += c.html; }
      return { svg, html, sinMarca: t >= G1 };
    },
  };
};
