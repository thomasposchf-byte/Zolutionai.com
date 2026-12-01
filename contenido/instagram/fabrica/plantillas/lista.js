// Plantilla LISTA: gancho → una tarjeta por punto (número grande, título y detalle) → cierre opcional → palabra clave.
// Guion: { gancho, items: [{ titulo, detalle }], conclusion?, palabra }
FABRICA.PLANTILLAS.lista = (S, P, U) => {
  const { prog, eo, pop, fade, lerp } = IL;
  const H1 = 2.9;
  const items = (S.items || []).slice(0, 5);
  let cur = H1;
  const T = items.map((it) => {
    const d = Math.min(4.6, Math.max(2.8, 1.3 + ((it.titulo || '').length + (it.detalle || '').length) * 0.034));
    const r = { a: cur, b: cur + d }; cur += d; return r;
  });
  const C = cur, CE = S.conclusion ? C + 2.8 : C, END = CE + 3.4;
  const card = '#FFFFFF';

  const sonidos = [
    { t: 0.25, s: 'pop' },
    ...items.flatMap((_, i) => [{ t: T[i].a, s: 'whoosh' }, { t: T[i].a + 0.2, s: 'pop', n: i + 1 }]),
    ...(S.conclusion ? [{ t: C, s: 'whoosh' }, { t: C + 0.25, s: 'check' }] : []),
    { t: CE - 0.05, s: 'whoosh' }, { t: CE + 0.1, s: 'tada' },
  ];
  const secciones = [{ t: 0, modo: 'alegre' }, { t: CE, modo: 'cierre' }];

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
        html += `<div class="k" style="top:250px;opacity:${op * eo(prog(t, 0.05, 0.4))}">${U.esc(U.rubroNombre)}</div>`;
        html += U.texto(t, S.gancho, { top: 330, a: 0.15, b: H1 + 0.2, maxH: 560, max: 104 });
      }
      // 2 · Puntos
      items.forEach((it, i) => {
        const { a, b } = T[i];
        if (t < a - 0.05 || t > b + 0.35) return;
        const inX = (1 - eo(prog(t, a, a + 0.45))) * 1100, outX = -eo(prog(t, b - 0.05, b + 0.3)) * 1100, dx = inX + outX;
        const sc = pop(t, a + 0.2, 0.45);
        svg += `<g transform="translate(${dx},0)">
          <rect x="70" y="${470 + 14}" width="940" height="900" rx="56" fill="rgba(0,0,0,.10)"/><rect x="70" y="470" width="940" height="900" rx="56" fill="${card}"/>
          <g transform="translate(540,600) scale(${sc})"><circle r="92" fill="${P.acc}"/><text y="40" text-anchor="middle" font-family="J" font-weight="800" font-size="118" fill="${P.onacc}">${i + 1}</text></g></g>`;
        html += `<div style="position:absolute;inset:0;transform:translateX(${dx}px);--acc:${P.accTexto}">
          ${U.texto(t, it.titulo, { top: 740, a: a + 0.15, b: b + 0.3, maxH: 300, max: 80, min: 50, w: 840, left: 120, color: '#15141B', stagger: 0.05 })}
          ${it.detalle ? U.texto(t, it.detalle, { cls: 's', top: 1070, a: a + 0.45, b: b + 0.3, maxH: 260, max: 46, min: 32, w: 820, left: 130, color: '#55505F', stagger: 0.025 }) : ''}</div>`;
        // Progreso
        let dots = '';
        items.forEach((_, j) => { dots += `<circle cx="${540 + (j - (items.length - 1) / 2) * 44}" cy="1440" r="${j === i ? 13 : 9}" fill="${j <= i ? P.acc : (P.dark ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.18)')}"/>`; });
        svg += `<g opacity="${fade(t, a, b + 0.3)}">${dots}</g>`;
      });
      if (t >= H1 && t < C + 0.3) {
        const op = fade(t, H1, C + 0.25);
        html += `<div class="k" style="top:270px;opacity:${op}">${U.esc(S.titulo_lista || U.rubroNombre)}</div>`;
        svg += `<g opacity="${op}">${U.quien({ x: 170, y: 1900, s: 0.42, mood: 'smile', armL: 10, armR: 20, bob: Math.sin(t * 4) * 5, blink: (t % 2.4) < 0.12 })}</g>`;
      }
      // 3 · Conclusión
      if (S.conclusion && t >= C && t < CE + 0.3) {
        const op = fade(t, C, CE + 0.25);
        svg += `<g opacity="${op}">${U.quien({ x: 540, y: 1760, s: 0.8, mood: 'big', armL: 18, armR: 24, itemR: 'mug', bob: Math.sin(t * 3) * 6, blink: (t % 2.4) < 0.12 })}</g>`;
        html += U.texto(t, S.conclusion, { top: 340, a: C + 0.1, b: CE + 0.25, maxH: 560 });
      }
      // 4 · Cierre
      if (t >= CE) { const c = U.cierre(t, CE, S, P, U.quien); svg += c.svg; html += c.html; }
      return { svg, html, sinMarca: t >= CE };
    },
  };
};
