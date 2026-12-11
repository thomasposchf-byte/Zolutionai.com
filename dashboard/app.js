/* Zolutions AI · Panel interno — app estática (sin build).
   Los datos viven en /data/*.json. Para actualizar: editar esos archivos y volver a desplegar. */
(function () {
  const FILES = ["posts", "tasks", "metrics", "leads", "proposals", "campaign", "viral", "oficina"];
  const D = {};
  const $view = document.getElementById("view");
  const tip = document.getElementById("tooltip");

  const NET = {
    linkedin: { name: "LinkedIn", color: "var(--li)" },
    instagram: { name: "Instagram", color: "var(--ig)" },
    whatsapp: { name: "WhatsApp", color: "var(--wa)" },
    web: { name: "Web", color: "var(--web)" },
  };
  const LABEL = {
    idea: "Idea", en_produccion: "En producción", programado: "Programado", publicado: "Publicado",
    por_hacer: "Por hacer", en_curso: "En curso", revision: "En revisión", listo: "Listo",
    nuevo: "Nuevo", contactado: "Contactado", reunion: "Reunión", propuesta: "Propuesta",
    negociacion: "Negociación", ganado: "Ganado", perdido: "Perdido",
    borrador: "Borrador", enviada: "Enviada", aceptada: "Aceptada", rechazada: "Rechazada",
  };

  // ---------- helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Number(n || 0).toLocaleString("es-CL");
  const clp = (n) => "$" + num(Math.round(n || 0));
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const TODAY = iso(today);
  const fdate = (s, opt = { day: "numeric", month: "short" }) => (s ? parse(s).toLocaleDateString("es-CL", opt) : "—");
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const badge = (st) => `<span class="badge st-${esc(st)}">${esc(LABEL[st] || st)}</span>`;
  const net = (k) => { const n = NET[k] || { name: k, color: "var(--muted)" }; return `<span class="badge"><i class="dot" style="background:${n.color}"></i>${esc(n.name)}</span>`; };
  const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
  const delta = (a, b) => { if (b == null) return "primera semana registrada"; const p = pct(a, b); const cls = p >= 0 ? "up" : "down"; return `<span class="${cls}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p).toFixed(0)}%</span> vs semana anterior`; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const empty = (title, text) => `<div class="empty"><strong>${esc(title)}</strong>${esc(text)}</div>`;

  function showTip(html, e) {
    tip.innerHTML = html; tip.hidden = false;
    const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + "px"; tip.style.top = e.clientY + 14 + "px";
  }
  const hideTip = () => (tip.hidden = true);

  // ---------- charts (SVG propio, sin librerías) ----------
  function lineChart(id, labels, series, fmt = num) {
    const W = 560, H = 220, P = { l: 44, r: 84, t: 12, b: 26 };
    const all = series.flatMap((s) => s.values);
    const max = niceMax(Math.max(...all, 1));
    const x = (i) => P.l + (labels.length < 2 ? 0 : (i * (W - P.l - P.r)) / (labels.length - 1));
    const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
    let g = "";
    for (let k = 0; k <= 4; k++) { const v = (max / 4) * k; g += `<line class="grid-line" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
    labels.forEach((l, i) => (g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`));
    // etiquetas directas al final, separadas si chocan
    const ends = series.map((s) => ({ s, yy: y(s.values[s.values.length - 1]) })).sort((a, b) => a.yy - b.yy);
    for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 14) ends[i].yy = ends[i - 1].yy + 14;
    series.forEach((s) => {
      const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      s.values.forEach((v, i) => (g += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`));
    });
    ends.forEach(({ s, yy }) => (g += `<text class="series-label" x="${W - P.r + 8}" y="${yy + 4}" style="fill:var(--text)">${esc(s.name)}</text>`));
    g += `<line id="${id}-x" class="grid-line" y1="${P.t}" y2="${H - P.b}" style="stroke:var(--line-strong)" visibility="hidden"/>`;
    g += `<rect id="${id}-hit" x="${P.l - 10}" y="0" width="${W - P.l - P.r + 20}" height="${H}" fill="transparent"/>`;
    setTimeout(() => {
      const hit = document.getElementById(id + "-hit"), cross = document.getElementById(id + "-x");
      if (!hit) return;
      const svg = hit.ownerSVGElement;
      hit.addEventListener("mousemove", (e) => {
        const r = svg.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W;
        const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - P.l) / (W - P.l - P.r)) * (labels.length - 1))));
        cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
        showTip(`<b>${esc(labels[i])}</b><br>` + series.map((s) => `<i class="dot" style="background:${s.color}"></i> ${esc(s.name)}: <b>${fmt(s.values[i])}</b>`).join("<br>"), e);
      });
      hit.addEventListener("mouseleave", () => { cross.setAttribute("visibility", "hidden"); hideTip(); });
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de líneas">${g}</svg>`;
  }

  function barChart(id, labels, values, color, fmt = num, tipFmt) {
    const W = 560, H = 200, P = { l: 52, r: 8, t: 12, b: 26 };
    const max = niceMax(Math.max(...values, 1));
    const bw = (W - P.l - P.r) / labels.length;
    const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
    let g = "";
    for (let k = 0; k <= 4; k++) { const v = (max / 4) * k; g += `<line class="grid-line" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
    const step = Math.ceil(labels.length / 10);
    values.forEach((v, i) => {
      const bx = P.l + i * bw + 2, w = Math.max(bw - 4, 2), by = y(v), h = H - P.b - by;
      g += `<path d="M${bx},${H - P.b}V${by + Math.min(4, h)}q0,-4 4,-4h${w - 8}q4,0 4,4V${H - P.b}Z" fill="${color}" data-i="${i}" class="bar-${id}"/>`;
      if (i % step === 0) g += `<text x="${bx + w / 2}" y="${H - 6}" text-anchor="middle">${esc(labels[i])}</text>`;
    });
    setTimeout(() => document.querySelectorAll(".bar-" + id).forEach((el) => {
      el.addEventListener("mousemove", (e) => { const i = +el.dataset.i; showTip(tipFmt ? tipFmt(i) : `<b>${esc(labels[i])}</b><br>${fmt(values[i])}`, e); });
      el.addEventListener("mouseleave", hideTip);
    }));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">${g}</svg>`;
  }
  function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  const short = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1).replace(".0", "") + "M" : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(".0", "") + "k" : num(v));

  // ---------- views ----------
  const VIEWS = {
    resumen: { title: "Resumen", render: renderResumen },
    calendario: { title: "Calendario de publicaciones", render: renderCalendario },
    trabajo: { title: "Trabajo en curso", render: renderTrabajo },
    metricas: { title: "Métricas de redes", render: renderMetricas },
    crm: { title: "CRM · Leads", render: renderCRM },
    propuestas: { title: "Propuestas", render: renderPropuestas },
    campana: { title: "Campaña pagada", render: renderCampana },
    viral: { title: "Estudio viral diario", render: renderViral },
    oficina: { title: "Oficina virtual", render: renderOficina },
  };

  function renderResumen() {
    const posts = D.posts.posts, tasks = D.tasks.tasks, leads = D.leads.leads;
    const wkEnd = iso(addDays(today, 7));
    const next = posts.filter((p) => p.fecha >= TODAY && p.fecha <= wkEnd && p.estado !== "idea").sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const open = leads.filter((l) => !["ganado", "perdido"].includes(l.etapa));
    const pipe = open.reduce((s, l) => s + l.valor_mensual, 0);
    const won = leads.filter((l) => l.etapa === "ganado").reduce((s, l) => s + l.valor_mensual, 0);
    const s = D.metrics.semanas, a = s[s.length - 1], b = s[s.length - 2];
    const tot = (w, k) => (w ? (w.linkedin?.[k] || 0) + (w.instagram?.[k] || 0) : null);
    const act = D.metrics.actual;
    const followers = act ? (act.linkedin?.seguidores || 0) + (act.instagram?.seguidores || 0) : null;
    const inter = tot(a, "interacciones");
    const actions = open.filter((l) => l.proxima_fecha <= wkEnd).sort((x, y) => x.proxima_fecha.localeCompare(y.proxima_fecha));
    const urgent = tasks.filter((t) => t.estado !== "listo").sort((x, y) => x.vence.localeCompare(y.vence)).slice(0, 6);
    const c = D.campaign.campana, days = D.campaign.diario;
    const spent = days.reduce((s, d) => s + (d.gasto || 0), 0);

    return `
      <div class="grid kpis">
        ${kpi("Publicaciones próximos 7 días", next.length, `${next.filter((p) => p.estado === "programado").length} ya programadas`)}
        ${kpi("Seguidores (LI + IG)", act ? num(followers) : "—", act ? `LinkedIn ${num(act.linkedin.seguidores)} · Instagram ${num(act.instagram.seguidores)}` : "Sin datos aún")}
        ${kpi("Interacciones esta semana", a ? num(inter) : "—", a ? `LinkedIn ${num(a.linkedin.interacciones)} · Instagram ${num(a.instagram.interacciones)}` : "Sin datos aún")}
        ${kpi("Leads abiertos", open.length, `${leads.filter((l) => l.etapa === "nuevo").length} nuevos sin contactar`)}
        ${kpi("Pipeline mensual", clp(pipe), `Ganado: ${clp(won)}/mes`)}
        ${kpi("Campaña", days.length ? clp(spent) : "Por iniciar", days.length ? (c.presupuesto_total ? `de ${clp(c.presupuesto_total)}` : "gastado") : c.inicio ? `Arranca ${fdate(c.inicio, { weekday: "long", day: "numeric", month: "short" })}` : "Sin datos aún")}
      </div>
      <div class="grid two section-gap">
        <div class="card"><h3>Hoy y próximos 7 días <a href="#calendario"><small>Ver calendario →</small></a></h3>
          ${next.length ? `<ul class="list">${next.map((p) => `<li><span class="when">${fdate(p.fecha, { weekday: "short", day: "numeric" })}<br>${esc(p.hora)}</span><div class="grow"><div>${esc(p.titulo)}</div><div class="meta">${[p.formato, p.pilar].filter(Boolean).map(esc).join(" · ")}</div></div>${net(p.red)} ${badge(p.estado)}</li>`).join("")}</ul>` : empty("Nada programado", "No hay publicaciones en los próximos 7 días.")}
        </div>
        <div class="card"><h3>Seguimientos de leads esta semana <a href="#crm"><small>Ver CRM →</small></a></h3>
          ${actions.length ? `<ul class="list">${actions.map((l) => `<li><span class="when ${l.proxima_fecha < TODAY ? "down" : ""}">${fdate(l.proxima_fecha, { weekday: "short", day: "numeric" })}</span><div class="grow"><div><b>${esc(l.proxima_accion)}</b> · ${esc(l.nombre)}</div><div class="meta">${esc(l.empresa)} · ${clp(l.valor_mensual)}/mes</div></div>${net(l.canal)}</li>`).join("")}</ul>` : empty("Sin seguimientos", "No hay acciones pendientes esta semana.")}
        </div>
        <div class="card"><h3>Tareas abiertas más urgentes <a href="#trabajo"><small>Ver tablero →</small></a></h3>
          ${urgent.length ? "" : empty("Sin tareas cargadas", "Aquí aparecerán las tareas abiertas por fecha de vencimiento.")}<ul class="list">${urgent.map((t) => `<li><span class="when ${t.vence < TODAY ? "down" : ""}">${fdate(t.vence)}</span><div class="grow"><div>${esc(t.titulo)}</div><div class="meta">${esc(t.area)} · ${esc(t.responsable)}${t.prioridad === "alta" ? ' · <span class="prio-alta">Alta</span>' : ""}</div></div>${badge(t.estado)}</li>`).join("")}</ul>
        </div>
        <div class="card"><h3>Interacciones por semana <a href="#metricas"><small>Ver métricas →</small></a></h3>
          ${!s.length ? empty("Sin datos aún", "Se llenará al conectar LinkedIn e Instagram.") : lineChart("r-int", s.map(wlabel), [
            { name: "LinkedIn", color: "var(--li)", values: s.map((w) => w.linkedin.interacciones) },
            { name: "Instagram", color: "var(--ig)", values: s.map((w) => w.instagram.interacciones) },
          ])}
        </div>
      </div>`;
  }
  const kpi = (label, value, sub) => `<div class="card kpi"><div class="label">${esc(label)}</div><div class="value">${value}</div><div class="sub">${sub}</div></div>`;

  let calMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let calNet = "todas";
  function renderCalendario() {
    const posts = D.posts.posts.filter((p) => calNet === "todas" || p.red === calNet);
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const first = new Date(y, m, 1), start = addDays(first, -((first.getDay() + 6) % 7));
    let cells = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => `<div class="dow">${d}</div>`).join("");
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i), k = iso(d);
      if (i >= 35 && d.getMonth() !== m) break;
      const evs = posts.filter((p) => p.fecha === k).sort((a, b) => a.hora.localeCompare(b.hora));
      cells += `<div class="day ${d.getMonth() !== m ? "out" : ""} ${k === TODAY ? "today" : ""}"><span class="n">${d.getDate()}</span>${evs.map((p) => `<span class="ev ${p.red} ${p.estado}" data-tip="${esc(`<b>${p.titulo}</b><br>${NET[p.red].name} · ${p.formato} · ${p.hora}<br>${LABEL[p.estado]} · ${p.pilar}`)}">${esc(p.hora)} ${esc(p.titulo)}</span>`).join("")}</div>`;
    }
    const monthPosts = D.posts.posts.filter((p) => parse(p.fecha).getMonth() === m && parse(p.fecha).getFullYear() === y);
    const cnt = (st) => monthPosts.filter((p) => p.estado === st).length;
    setTimeout(() => {
      document.getElementById("prev").onclick = () => { calMonth = new Date(y, m - 1, 1); render(); };
      document.getElementById("next").onclick = () => { calMonth = new Date(y, m + 1, 1); render(); };
      document.getElementById("hoy").onclick = () => { calMonth = new Date(today.getFullYear(), today.getMonth(), 1); render(); };
      document.querySelectorAll("[data-net]").forEach((b) => (b.onclick = () => { calNet = b.dataset.net; render(); }));
      document.querySelectorAll(".ev").forEach((el) => { el.onmousemove = (e) => showTip(el.dataset.tip, e); el.onmouseleave = hideTip; });
    });
    return `
      <div class="grid kpis">
        ${kpi("Publicadas este mes", cnt("publicado"), "")}${kpi("Programadas", cnt("programado"), "")}${kpi("En producción", cnt("en_produccion"), "")}${kpi("Ideas", cnt("idea"), "")}
      </div>
      <div class="card section-gap">
        <div class="cal-head">
          <button class="btn" id="prev" aria-label="Mes anterior">‹</button>
          <h3>${cap(calMonth.toLocaleDateString("es-CL", { month: "long" }))} ${y}</h3>
          <button class="btn" id="next" aria-label="Mes siguiente">›</button>
          <button class="btn" id="hoy">Hoy</button>
          <div class="toggle">${["todas", "linkedin", "instagram"].map((n) => `<button data-net="${n}" class="${calNet === n ? "on" : ""}">${n === "todas" ? "Todas" : NET[n].name}</button>`).join("")}</div>
          <div class="legend"><span><i class="dot" style="background:var(--li)"></i>LinkedIn</span><span><i class="dot" style="background:var(--ig)"></i>Instagram</span><span>Atenuado = idea</span></div>
        </div>
        <div class="cal">${cells}</div>
      </div>`;
  }

  function renderTrabajo() {
    const t = D.tasks.tasks;
    const cols = ["por_hacer", "en_curso", "revision", "listo"];
    return `<div class="board">${cols.map((c) => {
      const items = t.filter((x) => x.estado === c).sort((a, b) => a.vence.localeCompare(b.vence));
      return `<div class="col"><h4>${LABEL[c]} <small>${items.length}</small></h4>${items.map((x) => `<div class="item"><div class="t">${esc(x.titulo)}</div><div class="m"><span class="badge">${esc(x.area)}</span><span>${esc(x.responsable)}</span><span class="${x.vence < TODAY && c !== "listo" ? "down" : ""}">· vence ${fdate(x.vence)}</span>${x.prioridad === "alta" ? '<span class="prio-alta">· Alta</span>' : ""}</div></div>`).join("") || '<div class="note">—</div>'}</div>`;
    }).join("")}</div>`;
  }

  const wlabel = (w) => fdate(w.semana) + (w.dias_con_datos < 7 ? "*" : "");
  function renderMetricas() {
    const M = D.metrics, s = M.semanas, act = M.actual;
    if (!s.length && !act) return empty("Sin datos de redes aún", "Cuando conectemos LinkedIn e Instagram verás seguidores, alcance e interacciones.");
    const lab = s.map(wlabel);
    const sum = (k1, k2) => s.reduce((t, w) => t + (w[k1]?.[k2] || 0), 0);
    const top = [...M.top_posts].sort((x, y) => y.interacciones - x.interacciones || y.alcance - x.alcance);
    const partial = s.some((w) => w.dias_con_datos < 7);
    return `
      <p class="note" style="margin:0 0 12px">Fuente: Windsor.ai · actualizado ${fdate(M.actualizado, { day: "numeric", month: "long", year: "numeric" })} · últimos 30 días.</p>
      <div class="grid kpis">
        ${kpi("Seguidores LinkedIn", num(act.linkedin.seguidores), `+${num(sum("linkedin", "nuevos_seguidores"))} nuevos en 30 días`)}
        ${kpi("Impresiones LinkedIn", num(sum("linkedin", "impresiones")), "últimos 30 días")}
        ${kpi("Interacciones LinkedIn", num(sum("linkedin", "interacciones")), "últimos 30 días")}
        ${kpi("Seguidores Instagram", num(act.instagram.seguidores), `${num(act.instagram.publicaciones)} publicaciones en total`)}
        ${kpi("Vistas Instagram", num(sum("instagram", "vistas")), "últimos 30 días")}
        ${kpi("Interacciones Instagram", num(sum("instagram", "interacciones")), "últimos 30 días")}
      </div>
      <div class="grid two section-gap">
        <div class="card"><h3>Interacciones por semana <small>LinkedIn vs Instagram</small></h3>${lineChart("m-int", lab, [
          { name: "LinkedIn", color: "var(--li)", values: s.map((w) => w.linkedin.interacciones) },
          { name: "Instagram", color: "var(--ig)", values: s.map((w) => w.instagram.interacciones) }])}</div>
        <div class="card"><h3>Impresiones LinkedIn <small>por semana</small></h3>${barChart("m-li", lab, s.map((w) => w.linkedin.impresiones), "var(--li)")}</div>
        <div class="card"><h3>Vistas Instagram <small>por semana</small></h3>${barChart("m-ig", lab, s.map((w) => w.instagram.vistas), "var(--ig)")}</div>
      </div>
      ${partial ? '<p class="note">* Semana incompleta (los datos cubren solo algunos días).</p>' : ""}
      <div class="card section-gap"><h3>Publicaciones <small>orden: más interacciones</small></h3>
        ${top.length ? `<table><thead><tr><th>Publicación</th><th>Red</th><th>Fecha</th><th class="num">Alcance / impresiones</th><th class="num">Vistas</th><th class="num">Interacciones</th></tr></thead>
        <tbody>${top.map((p) => `<tr><td>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.titulo)}</a>` : esc(p.titulo)}</td><td>${net(p.red)}</td><td>${fdate(p.fecha)}</td><td class="num">${num(p.alcance)}</td><td class="num">${p.vistas == null ? "—" : num(p.vistas)}</td><td class="num"><b>${num(p.interacciones)}</b></td></tr>`).join("")}</tbody></table>
        <p class="note">Interacciones = me gusta + comentarios + guardados + compartidos (Instagram) o clics + reacciones + comentarios + compartidos (LinkedIn). Alcance = cuentas únicas (Instagram); impresiones (LinkedIn).</p>` : empty("Sin publicaciones en el período", "")}
      </div>`;
  }

  let crmView = "tablero";
  function renderCRM() {
    const L = D.leads.leads;
    const stages = ["nuevo", "contactado", "reunion", "propuesta", "negociacion", "ganado", "perdido"];
    const open = L.filter((l) => !["ganado", "perdido"].includes(l.etapa));
    const byCh = ["whatsapp", "instagram", "linkedin", "web"].map((c) => ({ c, n: L.filter((l) => l.canal === c).length }));
    const closed = L.filter((l) => ["ganado", "perdido"].includes(l.etapa));
    const winRate = closed.length ? (L.filter((l) => l.etapa === "ganado").length / closed.length) * 100 : 0;
    setTimeout(() => document.querySelectorAll("[data-crm]").forEach((b) => (b.onclick = () => { crmView = b.dataset.crm; render(); })));
    const card = (l) => `<div class="item"><div class="t">${esc(l.nombre)}</div><div class="meta" style="color:var(--muted);font-size:12px">${esc(l.empresa)}</div><div class="m">${net(l.canal)}<b style="color:var(--text)">${clp(l.valor_mensual)}</b>/mes</div>${l.proxima_accion ? `<div class="m"><span class="${l.proxima_fecha < TODAY ? "down" : ""}">→ ${esc(l.proxima_accion)} · ${fdate(l.proxima_fecha)}</span></div>` : ""}</div>`;
    return `
      <div class="grid kpis">
        ${kpi("Leads abiertos", open.length, "")}
        ${kpi("Pipeline mensual", clp(open.reduce((s, l) => s + l.valor_mensual, 0)), "suma de leads abiertos")}
        ${kpi("Tasa de cierre", winRate.toFixed(0) + "%", `${closed.length} cerrados`)}
        <div class="card kpi"><div class="label">Origen de leads</div><div class="m" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${byCh.map((x) => `${net(x.c)}<b>${x.n}</b>`).join(" ")}</div></div>
      </div>
      <div class="card section-gap">
        <h3>Pipeline <span class="toggle"><button data-crm="tablero" class="${crmView === "tablero" ? "on" : ""}">Tablero</button><button data-crm="tabla" class="${crmView === "tabla" ? "on" : ""}">Tabla</button></span></h3>
        ${crmView === "tablero"
          ? `<div class="board">${stages.map((st) => { const it = L.filter((l) => l.etapa === st); return `<div class="col"><h4>${LABEL[st]} <small>${it.length}</small></h4>${it.map(card).join("") || '<div class="note">—</div>'}</div>`; }).join("")}</div>`
          : `<table><thead><tr><th>Contacto</th><th>Empresa</th><th>Canal</th><th>Etapa</th><th class="num">Valor/mes</th><th>Próxima acción</th><th>Notas</th></tr></thead><tbody>${L.map((l) => `<tr><td><b>${esc(l.nombre)}</b></td><td>${esc(l.empresa)}</td><td>${net(l.canal)}</td><td>${badge(l.etapa)}</td><td class="num">${clp(l.valor_mensual)}</td><td>${esc(l.proxima_accion)}<div class="note" style="margin:0">${fdate(l.proxima_fecha)}</div></td><td>${esc(l.notas)}</td></tr>`).join("")}</tbody></table>`}
        <p class="note">Próximo paso: que los contactos de WhatsApp, Instagram y LinkedIn entren aquí automáticamente.</p>
      </div>`;
  }

  function renderPropuestas() {
    const P = D.proposals.proposals;
    const sum = (st) => P.filter((p) => p.estado === st).reduce((s, p) => s + p.monto_mensual, 0);
    return `
      <div class="grid kpis">
        ${kpi("Propuestas", P.length, "")}${kpi("Enviadas (en espera)", clp(sum("enviada")), "por mes")}${kpi("Aceptadas", clp(sum("aceptada")), "por mes")}
      </div>
      <div class="card section-gap"><h3>Listado</h3>
        <table><thead><tr><th>Cliente</th><th>Propuesta</th><th>Fecha</th><th>Estado</th><th class="num">Monto/mes</th><th>Archivo</th></tr></thead>
        <tbody>${[...P].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((p) => `<tr><td><b>${esc(p.cliente)}</b></td><td>${esc(p.titulo)}</td><td>${fdate(p.fecha)}</td><td>${badge(p.estado)}</td><td class="num">${clp(p.monto_mensual)}</td><td>${p.archivo ? `<a href="${esc(p.archivo)}" target="_blank" rel="noopener">Abrir PDF</a>` : '<span class="note">Sin archivo</span>'}</td></tr>`).join("")}</tbody></table>
        <p class="note">Por ahora las propuestas se enlazan (Drive/PDF). Subida directa de archivos: siguiente iteración.</p>
      </div>`;
  }

  function renderCampana() {
    const c = D.campaign.campana, d = D.campaign.diario;
    const F = { day: "numeric", month: "short", year: "numeric" };
    const chips = [...(c.plataformas || []).map(esc), c.objetivo && "Objetivo: " + esc(c.objetivo), c.presupuesto_total && "Presupuesto: " + clp(c.presupuesto_total)].filter(Boolean);
    const head = `<div class="card"><h3>${esc(c.nombre || "Campaña pagada")} <small>${c.inicio ? fdate(c.inicio, F) + " → " + (c.fin ? fdate(c.fin, F) : "sin fecha de término") : "Fechas por definir"}</small></h3>
      <div class="m" style="display:flex;gap:8px;flex-wrap:wrap">${chips.length ? chips.map((x) => `<span class="badge">${x}</span>`).join("") : '<span class="note" style="margin:0">Plataformas, objetivo y presupuesto: por definir.</span>'}</div></div>`;
    if (!d.length) {
      const days = c.inicio ? Math.round((parse(c.inicio) - today) / 864e5) : 0;
      return `${head}<div class="section-gap">${empty(days > 0 ? `La campaña arranca en ${days} día${days === 1 ? "" : "s"}` : "Esperando primeros datos", "Cuando empiece, aquí verás gasto diario, impresiones, clics, CTR, CPC, leads y costo por lead.")}</div>`;
    }
    const tot = d.reduce((s, x) => ({ gasto: s.gasto + (x.gasto || 0), impresiones: s.impresiones + (x.impresiones || 0), clics: s.clics + (x.clics || 0), leads: s.leads + (x.leads || 0) }), { gasto: 0, impresiones: 0, clics: 0, leads: 0 });
    const lab = d.map((x) => fdate(x.fecha));
    return `${head}
      <div class="grid kpis section-gap">
        <div class="card kpi"><div class="label">Gasto</div><div class="value">${clp(tot.gasto)}</div>${c.presupuesto_total ? `<div class="sub">de ${clp(c.presupuesto_total)}</div><div class="progress"><i style="width:${Math.min(100, (tot.gasto / c.presupuesto_total) * 100)}%"></i></div>` : ""}</div>
        ${kpi("Impresiones", num(tot.impresiones), "")}${kpi("Clics", num(tot.clics), `CTR ${tot.impresiones ? ((tot.clics / tot.impresiones) * 100).toFixed(2) : 0}%`)}
        ${kpi("CPC", clp(tot.clics ? tot.gasto / tot.clics : 0), "")}${kpi("Leads", num(tot.leads), "")}${kpi("Costo por lead", clp(tot.leads ? tot.gasto / tot.leads : 0), "")}
      </div>
      <div class="grid two section-gap">
        <div class="card"><h3>Gasto diario</h3>${barChart("c-g", lab, d.map((x) => x.gasto || 0), "#7A2E97", (v) => "$" + short(v))}</div>
        <div class="card"><h3>Leads diarios</h3>${barChart("c-l", lab, d.map((x) => x.leads || 0), "#7A2E97")}</div>
      </div>`;
  }


  function renderViral() {
    const V = D.viral;
    if (!V || !V.cuentas?.length) return empty("Sin datos aún", "El estudio diario todavía no ha corrido.");
    const F = { day: "numeric", month: "long", year: "numeric" };
    const own = V.cuentas.find((c) => c.propia);
    const ig = (r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">@${esc(r.cuenta)}</a>`;
    const fichas = Object.fromEntries((V.analisis || []).map((a) => [a.shortcode, a]));
    const fila = (r) => `<tr><td>${ig(r)}${fichas[r.shortcode] ? `<div class="note" style="margin:2px 0 0">“${esc(fichas[r.shortcode].gancho)}”</div>` : ""}</td><td class="num"><b>${r.multiplicador}x</b></td><td class="num">${num(r.vistas)}</td><td class="num">${r.comentarios_por_mil}</td><td class="num">${Math.round(r.duracion_s)} s</td><td>${fdate(r.fecha.slice(0, 10))}</td></tr>`;
    const tabla = (rows) => rows.length ? `<table><thead><tr><th>Reel</th><th class="num">vs. su cuenta</th><th class="num">Vistas</th><th class="num">Coment./mil</th><th class="num">Duración</th><th>Publicado</th></tr></thead><tbody>${rows.map(fila).join("")}</tbody></table>` : empty("Ninguno hoy", "");
    return `
      <p class="note" style="margin:0 0 12px">Fuente: ${esc(V.fuente)} · estudio del ${fdate(V.fecha, F)} · ${num(V.reels_analizados)} reels de ${V.cuentas.length} cuentas. Viral = ≥ ${V.reglas.viral_x}x la mediana de vistas de su propio creador (últimos ${V.reglas.ventana_dias} días, ≥ ${num(V.reglas.min_vistas)} vistas).</p>
      <div class="grid kpis">
        ${kpi("Virales detectados", V.virales.length, `${V.destacados.length} destacados (≥ ${V.reglas.destacado_x}x)`)}
        ${kpi("Fichas de desarme", (V.analisis || []).length, "gancho, estructura y CTA")}
        ${kpi("Ideas para Zolutions", (V.ideas || []).length, "pendientes de aprobar")}
        ${own ? kpi("Mediana @zolutions.ai", num(own.mediana_vistas), `${own.reels_30d} reels en 30 días`) : ""}
      </div>
      ${(V.hallazgos || []).length ? `<div class="card section-gap"><h3>Qué aprendimos hoy</h3><ul class="list">${V.hallazgos.map((h) => `<li><div class="grow">${esc(h)}</div></li>`).join("")}</ul></div>` : ""}
      ${(V.ideas || []).length ? `<div class="card section-gap"><h3>Ideas para nuestro contenido <small>para aprobar antes de producir</small></h3><div class="grid two">${V.ideas.map((i) => `<div class="item"><div class="t">${esc(i.titulo)}</div><div class="m"><span class="badge">Plantilla: ${esc(i.plantilla)}</span><span>Basado en ${esc(i.basado_en)}</span></div><p style="margin:8px 0 4px"><b>Gancho:</b> ${esc(i.gancho)}</p><p style="margin:0 0 4px"><b>CTA:</b> ${esc(i.cta)}</p>${i.nota ? `<div class="note" style="margin:4px 0 0">${esc(i.nota)}</div>` : ""}</div>`).join("")}</div></div>` : ""}
      <div class="card section-gap"><h3>Virales del nicho <small>orden: cuánto superó a su propia cuenta</small></h3>${tabla(V.virales)}</div>
      ${(V.analisis || []).length ? `<div class="card section-gap"><h3>Desarme de los virales</h3><table><thead><tr><th>Reel</th><th>Gancho</th><th>Estructura</th><th>CTA</th><th>Por qué funcionó</th></tr></thead><tbody>${V.analisis.map((a) => `<tr><td><a href="https://www.instagram.com/reel/${esc(a.shortcode)}/" target="_blank" rel="noopener">@${esc(a.cuenta)}</a><div class="note" style="margin:2px 0 0">${esc(a.formato)}</div></td><td>“${esc(a.gancho)}”<div class="note" style="margin:2px 0 0">${esc(a.tipo_gancho)}</div></td><td>${esc(a.estructura)}</td><td>${esc(a.cta)}</td><td>${esc(a.por_que)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      <div class="grid two section-gap">
        <div class="card"><h3>Destacados <small>≥ ${V.reglas.destacado_x}x</small></h3>${tabla(V.destacados)}</div>
        <div class="card"><h3>Cuentas vigiladas <small>mediana de vistas por reel</small></h3>
          <table><thead><tr><th>Cuenta</th><th class="num">Mediana</th><th class="num">Máximo</th><th class="num">Reels 30 d</th><th class="num">Duración</th></tr></thead><tbody>${V.cuentas.map((c) => `<tr${c.propia ? ' style="background:var(--brand-soft)"' : ""}><td><a href="https://www.instagram.com/${esc(c.cuenta)}/" target="_blank" rel="noopener">@${esc(c.cuenta)}</a>${c.propia ? " <b>(nosotros)</b>" : ""}</td><td class="num">${c.mediana_vistas == null ? "—" : num(c.mediana_vistas)}</td><td class="num">${num(c.max_vistas)}</td><td class="num">${c.reels_30d}</td><td class="num">${Math.round(c.duracion_mediana_s)} s</td></tr>`).join("")}</tbody></table></div>
      </div>`;
  }

  // ---------- Oficina virtual ----------
  // Escena SVG: cada área es una sala; cada agente un avatar. El estado de los agentes
  // "activos" sale de datos reales del panel; los planificados se dibujan como puestos vacantes.
  const ICON = {
    "estratega-marca": "🧭", tendencias: "🔥", planificador: "📅", redactor: "✍️", disenador: "🎨", community: "💬", analista: "📈", ads: "🎯",
    "estratega-comercial": "♟️", prospector: "🔎", "investigador-cuentas": "🗂️", sdr: "✉️", seguimiento: "📆", ejecutivo: "🤝",
    arquitecto: "📐", dev: "💻", qa: "✅", soporte: "🛠️", vendo: "🔗",
    facturacion: "🧾", cobranza: "💵", costos: "📊", contabilidad: "📒", thom: "⭐", coordinador: "🧠",
  };
  const SKIN = ["#F2C9A8", "#E8B894", "#C68B63", "#8D5A3B", "#F6D7BE", "#D9A27C"];
  const HAIR = ["#2B1B12", "#5A3A22", "#141019", "#A0522D", "#6B4F3A", "#D9B7F2", "#3A2618"];
  const ST = {
    trabajando: { label: "Trabajando", cls: "st-en_curso" },
    listo: { label: "Al día", cls: "st-listo" },
    espera: { label: "En espera", cls: "st-por_hacer" },
    manual: { label: "Manual (chats)", cls: "st-programado" },
    persona: { label: "Persona", cls: "st-programado" },
    plan: { label: "Por construir", cls: "st-idea" },
  };
  let ofSel = null, ofFiltro = "todos";

  function agentState(a) {
    if (a.tipo === "planificado") return { st: "plan", txt: "Aún no existe. Puesto reservado." };
    if (a.tipo === "manual") return { st: "manual", txt: "Hoy se hace a mano desde los chats con Claude." };
    if (a.tipo === "persona") return { st: "persona", txt: "Aprueba envíos, gastos y ventas." };
    if (a.fuente === "viral") {
      const V = D.viral;
      if (!V || !V.fecha) return { st: "espera", txt: "Sin informes aún." };
      return V.fecha === TODAY
        ? { st: "listo", txt: `Informe de hoy listo · ${num(V.reels_analizados)} reels analizados.` }
        : { st: "espera", txt: `Último informe: ${fdate(V.fecha, { weekday: "long", day: "numeric", month: "short" })}.` };
    }
    if (a.fuente === "calendario") {
      const prog = D.posts.posts.filter((p) => p.estado === "programado").sort((x, y) => (x.fecha + x.hora).localeCompare(y.fecha + y.hora));
      return prog.length
        ? { st: "listo", txt: `${prog.length} publicaciones programadas · próxima ${fdate(prog[0].fecha, { weekday: "short", day: "numeric", month: "short" })} ${prog[0].hora}.` }
        : { st: "espera", txt: "No hay publicaciones programadas." };
    }
    if (a.fuente === "metricas") {
      return D.live
        ? { st: "trabajando", txt: `Conectado en vivo a Windsor · ${new Date(D.live.generado).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}.` }
        : { st: "espera", txt: `Sin conexión en vivo; usa datos guardados del ${fdate(D.metrics.actualizado || TODAY)}.` };
    }
    return { st: "espera", txt: "" };
  }

  function avatar(a, x, y, color, i, sc = 1.3) {
    const s = agentState(a), st = s.st, ghost = st === "plan";
    const skin = a.piel || SKIN[i % SKIN.length], hair = a.pelo || HAIR[(i * 3) % HAIR.length];
    const body = ghost ? `fill="none" stroke="#B9B3C2" stroke-dasharray="3 3"` : `fill="${color}"`;
    const eyes = st === "espera" ? `<path d="M-6,-31h4M2,-31h4" stroke="#141019" stroke-width="1.6" stroke-linecap="round"/>`
      : `<circle cx="-4" cy="-31" r="1.8" fill="#141019"/><circle cx="4" cy="-31" r="1.8" fill="#141019"/>`;
    const face = ghost ? "" : `${eyes}<path d="M-4,-25q4,3 8,0" stroke="#141019" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    const head = ghost ? `<circle cy="-31" r="14" fill="#fff" stroke="#B9B3C2" stroke-dasharray="3 3"/>`
      : `<circle cy="-31" r="14" fill="${skin}"/><path d="M-14,-33a14,14 0 0 1 28,0q-6,-6 -14,-5q-9,0 -14,5z" fill="${hair}"/>`;
    const bubble = st === "listo" ? `<g class="bub"><circle cx="18" cy="-52" r="9" fill="#EAF7EF" stroke="#BFE5CD"/><path d="M14,-52l3,3l5,-6" stroke="#1E8E4E" stroke-width="2" fill="none" stroke-linecap="round"/></g>`
      : st === "espera" ? `<text class="zzz" x="14" y="-48">z</text><text class="zzz z2" x="21" y="-56">z</text>`
      : st === "trabajando" ? `<g class="bub"><rect x="8" y="-61" width="26" height="15" rx="7.5" fill="#fff" stroke="${color}"/><circle class="td d1" cx="15" cy="-53.5" r="1.8" fill="${color}"/><circle class="td d2" cx="21" cy="-53.5" r="1.8" fill="${color}"/><circle class="td d3" cx="27" cy="-53.5" r="1.8" fill="${color}"/></g>`
      : st === "manual" ? `<g class="bub"><rect x="8" y="-61" width="24" height="15" rx="5" fill="#F4ECFA" stroke="#D9B7F2"/><path d="M14,-46l-2,5l6,-5" fill="#F4ECFA" stroke="#D9B7F2"/><text x="20" y="-50" text-anchor="middle" class="bub-t">chat</text></g>` : "";
    const screen = ghost ? "#F3F2F5" : st === "trabajando" ? "#D9B7F2" : st === "listo" ? "#CFEBDB" : "#E9E3F0";
    const hands = st === "trabajando" ? `<circle class="hand h1" cx="-9" cy="-2" r="3.5" fill="${skin}"/><circle class="hand h2" cx="9" cy="-2" r="3.5" fill="${skin}"/>` : "";
    const name = a.nombre.length > 20 ? a.nombre.slice(0, 19) + "…" : a.nombre;
    return `<g class="ag ag-${st} ${a.id === ofSel ? "sel" : ""}" data-ag="${esc(a.id)}" transform="translate(${x},${y})" tabindex="0" role="button" aria-label="${esc(a.nombre)}: ${esc(ST[st].label)}">
      <rect class="hit" x="-66" y="-90" width="132" height="156" rx="12" fill="transparent"/>
      <g transform="scale(${sc})">
      <ellipse cx="0" cy="18" rx="44" ry="6" fill="#170A21" opacity=".06"/>
      <g class="person">
        <path d="M-17,0v-8a17,13 0 0 1 34,0v8z" ${body}/>
        ${head}${face}
        ${bubble}
      </g>
      <rect x="-40" y="-4" width="80" height="18" rx="4" fill="${ghost ? "#FAF8FC" : "#fff"}" stroke="${ghost ? "#D6CEE3" : "#D6CEE3"}" ${ghost ? 'stroke-dasharray="4 3"' : ""}/>
      <rect x="22" y="-24" width="22" height="16" rx="2.5" fill="${screen}" stroke="#B9B3C2"/><rect x="31" y="-8" width="4" height="4" fill="#B9B3C2"/>
      ${hands}
      <text x="-30" y="9" class="ico">${ICON[a.id] || "•"}</text>
      </g>
      <text y="${26 * sc + 12}" text-anchor="middle" class="ag-name">${esc(name)}</text>
      <text y="${26 * sc + 26}" text-anchor="middle" class="ag-st st-t-${st}">${esc(ST[st].label)}</text>
    </g>`;
  }

  function renderOficina() {
    const O = D.oficina, areas = O.areas;
    const all = areas.flatMap((ar) => ar.agentes.map((a) => ({ ...a, area: ar })));
    const n = (t) => all.filter((a) => a.tipo === t).length;
    // Salas: marketing (arriba izq) → comercial (arriba der) → desarrollo (abajo der) → finanzas (abajo izq)
    const POS = { marketing: [20, 20], comercial: [640, 20], desarrollo: [640, 520], finanzas: [20, 520] };
    const RW = 540, RH = 360;
    let g = "";
    areas.forEach((ar) => {
      const [rx, ry] = POS[ar.id];
      const list = ar.agentes.filter((a) => ofFiltro === "todos" || a.tipo !== "planificado");
      const act = ar.agentes.filter((a) => a.tipo === "activo").length, man = ar.agentes.filter((a) => a.tipo === "manual").length;
      g += `<g class="room">
        <rect x="${rx}" y="${ry}" width="${RW}" height="${RH}" rx="18" fill="#fff" stroke="${ar.color}" stroke-opacity=".35" stroke-width="2"/>
        <rect x="${rx}" y="${ry}" width="${RW}" height="${RH}" rx="18" fill="url(#floor)" opacity=".7"/>
        <path d="M${rx + 18},${ry}h${RW - 36}a18,18 0 0 1 18,18v26h-${RW}v-26a18,18 0 0 1 18,-18z" fill="${ar.color}"/>
        <text x="${rx + 18}" y="${ry + 29}" class="room-t">${esc(ar.nombre)}</text>
        <text x="${rx + RW - 16}" y="${ry + 29}" text-anchor="end" class="room-c">${act} activo${act === 1 ? "" : "s"} · ${man} manual · ${ar.agentes.length - act - man} por construir</text>`;
      const cols = 4, cw = RW / cols, rowY = [ry + 130, ry + 290];
      list.forEach((a, i) => {
        const c = i % cols, r = Math.floor(i / cols);
        g += avatar(a, rx + cw * c + cw / 2, rowY[r] || rowY[1], ar.color, ar.agentes.indexOf(a) + ar.id.length);
      });
      if (!list.length) g += `<text x="${rx + RW / 2}" y="${ry + RH / 2 + 10}" text-anchor="middle" class="room-empty">Aún no hay agentes en esta área</text>`;
      g += `</g>`;
    });
    // Flujo entre áreas (diagrama; la animación del trazo es decorativa)
    const flow = [
      { d: "M562,200H638", lx: 600, ly: 184, t: "Leads" },
      { d: "M910,382V518", lx: 910, ly: 450, t: "Venta cerrada" },
      { d: "M638,700H562", lx: 600, ly: 684, t: "A facturar" },
    ];
    g += flow.map((f) => `<path d="${f.d}" class="flow${f.soft ? " soft" : ""}" marker-end="url(#arrow)"/><g class="flow-l"><rect x="${f.lx - (f.t.length * 3.2 + 9)}" y="${f.ly - 11}" width="${f.t.length * 6.4 + 18}" height="20" rx="10"/><text x="${f.lx}" y="${f.ly + 3}" text-anchor="middle">${esc(f.t)}</text></g>`).join("");
    // Dirección (centro)
    g += `<g class="room"><rect x="440" y="390" width="320" height="122" rx="18" fill="#170A21"/><text x="600" y="411" text-anchor="middle" class="room-t" style="font-size:12px;opacity:.8">DIRECCIÓN</text></g>`;
    g += `<g class="dir">${O.direccion.map((a, i) => avatar(a, 530 + i * 140, 452, i ? "#D9B7F2" : "#B04FCF", i, 1)).join("")}</g>`;

    const sel = ofSel && [...all, ...O.direccion.map((a) => ({ ...a, area: { nombre: "Dirección", color: "#170A21" } }))].find((a) => a.id === ofSel);
    const detail = sel ? (() => {
      const s = agentState(sel);
      return `<div class="of-av" style="background:${sel.area.color}">${ICON[sel.id] || "•"}</div>
        <h3 style="margin:10px 0 2px">${esc(sel.nombre)}</h3>
        <div class="note" style="margin:0 0 10px">${esc(sel.area.nombre)}${sel.rol ? " · " + esc(sel.rol) : ""}</div>
        <span class="badge ${ST[s.st].cls}">${ST[s.st].label}</span>
        <p><b>Función:</b> ${esc(sel.funcion)}</p>
        <p><b>Estado:</b> ${esc(s.txt)}</p>
        ${sel.vista ? `<p><a href="#${esc(sel.vista)}">Ver su trabajo en el panel →</a></p>` : ""}
        ${(sel.requiere || []).length ? `<p style="margin-bottom:4px"><b>${sel.tipo === "manual" ? "Para automatizarlo" : "Para activarlo falta"}:</b></p><ul class="of-req">${sel.requiere.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
        ${sel.area.entrega_a ? `<div class="note"><b>El área entrega a:</b> ${esc(sel.area.entrega_a)}</div>` : ""}`;
    })() : `<h3>Cómo leer la oficina</h3>
        <ul class="of-req">
          <li><b>Activos</b>: conectados a datos reales del panel; su estado se calcula al abrir.</li>
          <li><b>Manual (chats)</b>: la tarea existe, pero hoy la haces conmigo desde los chats.</li>
          <li><b>Por construir</b>: puesto reservado (avatar punteado). No tiene actividad.</li>
          <li>Las flechas muestran el ciclo: marketing → comercial → desarrollo → facturación.</li>
        </ul>
        <p class="note">Toca un avatar para ver su función y qué falta para activarlo. El movimiento es decorativo: el estado viene de los datos.</p>`;

    setTimeout(() => {
      document.querySelectorAll("[data-of]").forEach((b) => (b.onclick = () => { ofFiltro = b.dataset.of; render(); }));
      document.querySelectorAll(".ag").forEach((el) => {
        el.onclick = () => { ofSel = ofSel === el.dataset.ag ? null : el.dataset.ag; render(); };
        el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.onclick(); } };
        el.onmousemove = (e) => { const a = el.getAttribute("aria-label"); showTip(esc(a), e); };
        el.onmouseleave = hideTip;
      });
    });

    return `
      <div class="grid kpis">
        ${kpi("Áreas", areas.length, "Marketing · Comercial · Desarrollo · Finanzas")}
        ${kpi("Agentes activos", n("activo"), "conectados a datos reales")}
        ${kpi("Manual desde chats", n("manual") + O.direccion.filter((a) => a.tipo === "manual").length, "se hacen conmigo, sin automatizar")}
        ${kpi("Por construir", n("planificado"), "puestos reservados")}
      </div>
      <div class="of-wrap section-gap">
        <div class="card of-scene">
          <h3>Plano de la oficina <span class="toggle"><button data-of="todos" class="${ofFiltro === "todos" ? "on" : ""}">Todos</button><button data-of="reales" class="${ofFiltro === "reales" ? "on" : ""}">Solo existentes</button></span></h3>
          <svg viewBox="0 0 1200 900" class="office" role="img" aria-label="Oficina virtual de Zolutions AI">
            <defs>
              <pattern id="floor" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28,0H0V28" fill="none" stroke="#E9E3F0" stroke-width="1"/></pattern>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#500868"/></marker>
            </defs>
            ${g}
          </svg>
        </div>
        <div class="card of-detail">${detail}</div>
      </div>`;
  }

  // ---------- router ----------
  function render() {
    const key = (location.hash || "#resumen").slice(1);
    const v = VIEWS[key] || VIEWS.resumen;
    document.getElementById("view-title").textContent = v.title;
    document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.view === (VIEWS[key] ? key : "resumen")));
    hideTip();
    $view.innerHTML = v.render();
  }

  Promise.all(FILES.map((f) => fetch(`data/${f}.json`, { cache: "no-store" }).then((r) => r.json()).then((j) => (D[f] = j))))
    .then(() => {
      // Lo programado cuya hora ya pasó se oculta: si salió, lo trae Windsor como publicado.
      const nowCL = new Date().toLocaleString("sv-SE", { timeZone: "America/Santiago" }).slice(0, 16).replace(" ", "T");
      D.posts.posts = D.posts.posts.filter((p) => p.estado !== "programado" || `${p.fecha}T${p.hora}` > nowCL);
    })
    .then(() => fetch("api/social").then((r) => (r.ok ? r.json() : null)).catch(() => null))
    .then((live) => {
      const st = document.getElementById("live-status");
      D.live = live && live.metrics ? live : null;
      if (live && live.metrics) {
        D.metrics = live.metrics;
        const planned = D.posts.posts.filter((p) => p.estado !== "publicado");
        D.posts.posts = [...planned, ...live.posts];
        if (live.ads_diario?.length) D.campaign.diario = live.ads_diario;
        const t = new Date(live.generado);
        st.textContent = "● En vivo · " + t.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
        st.className = "live on";
        st.title = live.errors?.length ? "Algunas fuentes fallaron: " + live.errors.join("; ") : "Datos consultados a Windsor.ai al abrir el panel";
      } else {
        st.textContent = "Datos guardados del " + fdate(D.metrics.actualizado || TODAY, { day: "numeric", month: "short" });
        st.className = "live off";
        st.title = "No se pudo consultar en vivo; se muestran los últimos datos guardados";
      }
    })
    .then(() => {
      const sample = FILES.some((f) => /EJEMPLO/.test(D[f]._nota || ""));
      document.getElementById("sample-badge").hidden = !sample;
      document.getElementById("updated").textContent = "Hoy: " + today.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
      window.addEventListener("hashchange", render);
      render();
    })
    .catch((e) => ($view.innerHTML = empty("No se pudieron cargar los datos", String(e))));
})();
