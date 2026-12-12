/* Oficina virtual, versión futurista (HTML + SVG, sin librerías ni imágenes).
   Cada área es una cápsula de cristal; los agentes son nodos hexagonales.
   El núcleo (Dirección) se conecta con todas las áreas mediante líneas de datos.
   El estado de cada agente lo calcula app.js desde datos reales del panel. */
const OficinaFuturo = (function () {
  // Posición de cada sala en la rejilla 3x3 (el núcleo va al centro).
  const GRID = [["marketing", "comercial", "desarrollo"], ["inteligencia", "direccion", "finanzas"], ["operaciones", "clientes", "cerebro"]];
  const PAL = { marketing: "#C77DFF", comercial: "#8B8CFF", desarrollo: "#4DA3FF", finanzas: "#2DD4BF", inteligencia: "#F2C14E", operaciones: "#38BDF8", clientes: "#F472B6", direccion: "#E9D5FF", cerebro: "#FBBF24" };
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const initials = (n) => n.replace(/[()]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

  function node(a, sel) {
    const cls = ["of-node", "m-" + a.s.st, sel === a.id ? "sel" : ""].join(" ");
    return `<button type="button" class="${cls}" data-ag="${esc(a.id)}" style="--c0:${esc(PAL[a.room] || a.area.color)}" aria-label="${esc(a.nombre)}">
      <span class="hex"><b>${a.planned ? "+" : esc(initials(a.short))}</b></span>
      <span class="nm">${esc(a.short)}</span>
      <span class="mt">${esc(a.planned ? "por activar" : a.metric || "")}</span>
    </button>`;
  }

  function pod(id, areas, all, sel, zona) {
    const ar = areas[id], ag = all.filter((a) => a.room === id), real = ag.filter((a) => !a.planned).length;
    const dim = zona !== "todo" && zona !== id ? " dim" : "";
    return `<section class="of-pod${id === "direccion" ? " core" : ""}${dim}" data-pod="${id}" style="--c0:${esc(PAL[id] || ar.color)};grid-area:${id}">
      <header><i></i><span>${esc(ar.nombre)}</span><b>${real}/${ag.length}</b></header>
      <div class="nodes">${ag.map((a) => node(a, sel)).join("")}</div>
    </section>`;
  }

  function html(areasList, all, sel, zona) {
    const areas = {};
    areasList.forEach((a) => (areas[a.id] = a));
    const tpl = GRID.map((r) => `'${r.join(" ")}'`).join(" ");
    return `<div class="of-stage"><svg class="of-links" aria-hidden="true"></svg>
      <div class="of-grid" style="grid-template-areas:${tpl}">${GRID.flat().map((id) => pod(id, areas, all, sel, zona)).join("")}</div></div>`;
  }

  // Dibuja las líneas de datos desde el núcleo hasta cada sala.
  function links(root) {
    const svg = root.querySelector(".of-links"), core = root.querySelector('[data-pod="direccion"]');
    if (!svg || !core) return;
    const R = root.getBoundingClientRect(), r0 = core.getBoundingClientRect();
    if (getComputedStyle(svg).display === "none") return;
    const p = (r) => [r.left - R.left + r.width / 2, r.top - R.top + r.height / 2];
    const [cx, cy] = p(r0);
    svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`);
    svg.innerHTML = [...root.querySelectorAll("[data-pod]")].filter((e) => e !== core).map((e) => {
      const [x, y] = p(e.getBoundingClientRect()), col = getComputedStyle(e).getPropertyValue("--c") || "#D9B7F2";
      const mx = (cx + x) / 2;
      return `<path d="M${cx} ${cy} C${mx} ${cy} ${mx} ${y} ${x} ${y}" class="ln" style="stroke:${col.trim()}"/><circle r="3" cx="${x}" cy="${y}" fill="${col.trim()}"/>`;
    }).join("");
  }

  function mount(root, onPick) {
    root.querySelectorAll("[data-ag]").forEach((b) => (b.onclick = () => onPick(b.dataset.ag)));
    links(root);
    new ResizeObserver(() => links(root)).observe(root);
  }
  function select(root, id) { root.querySelectorAll(".of-node").forEach((n) => n.classList.toggle("sel", n.dataset.ag === id)); }
  return { html, mount, select, PAL };
})();
