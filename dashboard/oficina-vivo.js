/* Oficina virtual viva: vista isométrica en canvas, sin librerías ni imágenes.
   Personas (agentes) caminan, se sientan a trabajar y visitan otras salas.
   Estado real: lo calcula app.js desde datos del panel.
   - trabajando / al día: sentado trabajando; a ratos camina al punto de encuentro.
   - manual: sentado, pantalla violeta (se hace desde los chats).
   - en reposo: cabeza abajo, "zZ".
   - por activar: silueta holograma, sin actividad (el agente aún no existe). */
const OficinaVivo = (function () {
  const TW = 56, TH = 28, WALL = 46;
  const RW = 9, RD = 8, GAP = 1.6, PAD = 1, PS = 1.25;
  const GRID = [["marketing", "comercial", "ventas", "desarrollo", "finanzas"], ["inteligencia", "operaciones", "direccion", "cerebro", "clientes"], [null, "creatividad", "descanso", "terraza", null]];
  const NC = 5, NR = 3;
  const TOTW = PAD * 2 + NC * RW + (NC - 1) * GAP, TOTD = PAD * 2 + NR * RD + (NR - 1) * GAP;
  const HUBS = { creatividad: [4.4, 5.6], descanso: [4.4, 6.6], terraza: [4.4, 6.2] };
  const PAL = { marketing: "#C77DFF", comercial: "#8B8CFF", ventas: "#7C3AED", desarrollo: "#4DA3FF", finanzas: "#2DD4BF", inteligencia: "#F2C14E", operaciones: "#38BDF8", clientes: "#F472B6", direccion: "#E9D5FF", cerebro: "#FBBF24", creatividad: "#FF7A59", descanso: "#FDA4AF", terraza: "#86EFAC" };
  const NAMES = { marketing: "MARKETING", comercial: "COMERCIAL", ventas: "VENTAS", desarrollo: "DESARROLLO Y TI", finanzas: "ADMIN. Y FINANZAS", inteligencia: "INTELIGENCIA", operaciones: "OPERACIONES", clientes: "ATENCIÓN AL CLIENTE", direccion: "DIRECCIÓN", cerebro: "CEREBRO", creatividad: "ZONA CREATIVA", descanso: "CAFÉ Y DESCANSO", terraza: "TERRAZA" };
  const SKINS = ["#F2C9A8", "#E8B894", "#C68B63", "#8D5A3B", "#F6D7BE", "#D9A27C"];
  const HAIRS = ["#3A2618", "#141019", "#A0522D", "#5A3A22", "#D9B7F2", "#2B1B3A"];
  const STATE_COL = { trabajando: "#5BD69A", listo: "#5BD69A", manual: "#C9A6FF", persona: "#F2C14E", espera: "#8E86A0", plan: "#7DE8FF" };
  const ROOMS = {};
  GRID.forEach((row, r) => row.forEach((id, c) => id && (ROOMS[id] = { id, c, r, x: PAD + c * (RW + GAP), y: PAD + r * (RD + GAP), w: RW, d: RD })));
  const VX = Array.from({ length: NC + 1 }, (_, c) => c).map((c) => PAD + c * (RW + GAP) - GAP / 2);           // pasillos verticales
  const HY = Array.from({ length: NR }, (_, r) => r).map((r) => PAD + r * (RD + GAP) + RD + GAP / 2);          // pasillos horizontales
  const LANE = RW - 0.45;                                                   // carril lateral de cada sala
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hash = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const shade = (h, f) => { const n = parseInt(h.slice(1), 16); return `rgb(${((n >> 16) & 255) * f | 0},${((n >> 8) & 255) * f | 0},${(n & 255) * f | 0})`; };
  const tri = (h) => [shade(h, 1), shade(h, 0.82), shade(h, 0.66)];
  const FRAME_COLS = ["#FF7A59", "#7C5CFF", "#2DD4BF", "#F2C14E", "#F472B6", "#4DA3FF"];
  const iso = (x, y, z = 0) => [(x - y) * TW / 2, (x + y) * TH / 2 - z];

  function mount(root, cfg) {
    const cv = document.createElement("canvas"); cv.className = "ov-canvas"; root.appendChild(cv);
    const tip = document.createElement("div"); tip.className = "ov-tip"; tip.hidden = true; root.appendChild(tip);
    const ctx = cv.getContext("2d");
    const dark = document.documentElement.dataset.theme !== "light";
    const T = dark
      ? { floor: "rgba(255,255,255,0.035)", room: 0.10, line: "rgba(217,183,242,0.10)", ground: "#150B20", corridor: "rgba(217,183,242,0.05)", wall: "rgba(255,255,255,0.06)", desk: ["#3A2A4F", "#2C1F3D", "#241833"], text: "#F5EEFB", sub: "#A796B8", metal: ["#4A3B5E", "#382C4A", "#2A2038"], chair: "#1B1226" }
      : { floor: "rgba(80,8,104,0.04)", room: 0.16, line: "rgba(80,8,104,0.10)", ground: "#EDE6F4", corridor: "rgba(80,8,104,0.06)", wall: "rgba(80,8,104,0.07)", desk: ["#F4EEFA", "#DCD2E8", "#C9BEDA"], text: "#170A21", sub: "#655873", metal: ["#CFC4DC", "#B8ABC9", "#A396B8"], chair: "#8E81A3" };

    // ---------- modelo ----------
    const rooms = {}; for (const id in ROOMS) rooms[id] = { ...ROOMS[id], col: PAL[id], list: [], wh: id === "terraza" ? 12 : WALL };
    cfg.agents.forEach((a) => rooms[a.room] && rooms[a.room].list.push(a));
    const people = [];
    for (const id in rooms) {
      const R = rooms[id], n = R.list.length, rows = Math.max(1, Math.ceil(n / 3)), tot = (rows - 1) * 2.4 + 1.9, y0 = (RD - tot) / 2 + 0.4;
      R.rows = []; for (let j = 0; j < rows; j++) R.rows.push(y0 + j * 2.4);
      R.hub = HUBS[id] || [RW / 2, R.rows[rows - 1] + 1.75];
      R.list.forEach((a, i) => {
        const col = i % 3, row = Math.floor(i / 3), lone = n - row * 3, cnt = Math.min(3, lone);
        const xs = cnt === 3 ? [1.6, 4.5, 7.4][col] : cnt === 2 ? [2.9, 6.1][col] : 4.5;
        const h = hash(a.id), seat = [R.x + xs, R.y + R.rows[row]];
        people.push({ a, R, id: a.id, seat, aisle: R.y + R.rows[row] + 1.75, x: seat[0], y: seat[1], look: { skin: SKINS[h % 6], hair: HAIRS[(h >> 3) % 6], style: (h >> 5) % 4, glasses: (h >> 7) % 3 === 0 }, ph: (h % 100) / 10,
          state: "seat", route: [], timer: 2 + (h % 9), dir: 1, mode: a.s.st, roam: a.s.st === "persona" || a.id === "coordinador" });
      });
    }
    const colOf = (p) => (p.mode === "persona" ? "#F2C14E" : p.R.col);

    // ---------- rutas ----------
    const lane = (R) => R.x + LANE;
    function exitPath(p) {                       // del asiento al pasillo de la sala
      const R = p.R, sx = p.seat[0], sy = p.seat[1];
      return [[sx + 1.3, sy], [sx + 1.3, p.aisle], [lane(R), p.aisle], [lane(R), R.y + RD - 0.2], [lane(R), HY[R.r]]];
    }
    function route(p, T) {                       // de mi asiento hasta el punto de encuentro de la sala T (o el mío)
      const out = exitPath(p);
      if (T === p.R) { return [[p.seat[0] + 1.3, p.seat[1]], [p.seat[0] + 1.3, p.aisle], [T.x + T.hub[0], p.aisle]]; }
      let [cx, cy] = [lane(p.R), HY[p.R.r]];
      const goto = (x, y) => { out.push([x, y]); cx = x; cy = y; };
      if (p.R.r !== T.r) { const vx = VX[Math.min(NC, p.R.c + 1)] <= lane(p.R) ? VX[p.R.c] : VX[p.R.c + 1]; goto(vx, cy); goto(vx, HY[T.r]); }
      goto(lane(T), HY[T.r]); goto(lane(T), T.y + RD - 0.2); goto(lane(T), T.y + T.hub[1]); goto(T.x + T.hub[0], T.y + T.hub[1]);
      return out;
    }
    function startTrip(p) {
      const inspira = p.R.id === "marketing" && Math.random() < 0.75;   // regla de Thom: marketing va a la Zona creativa a inspirarse
      const T = inspira ? rooms.creatividad : p.roam ? rooms[Object.keys(rooms)[(Math.random() * Object.keys(rooms).length) | 0]] : p.R;
      p.dest = T; p.route = route(p, T); p.back = false; p.state = "walk";
    }

    // ---------- cámara ----------
    const cam = { x: 0, y: 0, z: 1 }, goal = { x: 0, y: 0, z: 1 };
    let W = 0, H = 0, dpr = 1, zona = cfg.zona || "todo", sel = cfg.sel || null, hover = null, mouse = null;
    const corners = (R) => [iso(R.x, R.y), iso(R.x + R.w, R.y), iso(R.x + R.w, R.y + R.d), iso(R.x, R.y + R.d)];
    function frame(R) {
      const pts = R ? corners(R) : [iso(0, 0), iso(TOTW, 0), iso(TOTW, TOTD), iso(0, TOTD)];
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - WALL - 30, y1 = Math.max(...ys) + 20;
      goal.x = (x0 + x1) / 2; goal.y = (y0 + y1) / 2; goal.z = Math.min(W / ((x1 - x0) * 1.08), H / ((y1 - y0) * 1.08), R ? 2.6 : 1.2);
    }
    function zoomTo(z) { zona = z; frame(z === "todo" ? null : rooms[z]); }
    function resize() {
      const r = root.getBoundingClientRect(); W = Math.max(320, r.width); H = Math.max(360, Math.min(900, W * 0.72)); dpr = Math.min(2, devicePixelRatio || 1);
      cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr; frame(zona === "todo" ? null : rooms[zona]); cam.x = goal.x; cam.y = goal.y; cam.z = goal.z;
    }
    const S = (x, y, z = 0) => { const [ix, iy] = iso(x, y, z); return [(ix - cam.x) * cam.z + W / 2, (iy - cam.y) * cam.z + H / 2]; };

    // ---------- dibujo ----------
    function poly(pts, fill, stroke, lw) { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } }
    function box(x, y, w, d, h, z0, cols) {
      const P = (px, py, z) => S(px, py, z);
      poly([P(x, y + d, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)], cols[1]);
      poly([P(x + w, y, z0), P(x + w, y + d, z0), P(x + w, y + d, z0 + h), P(x + w, y, z0 + h)], cols[2]);
      poly([P(x, y, z0 + h), P(x + w, y, z0 + h), P(x + w, y + d, z0 + h), P(x, y + d, z0 + h)], cols[0]);
    }
    function glow(x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, "0")); g.addColorStop(1, col + "00"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }

    function wq(R, plane, u, z) { return plane === "y" ? S(R.x + u, R.y + 0.04, z) : S(R.x + 0.04, R.y + u, z); }
    function wallQuad(R, plane, u0, u1, z0, z1, fill, stroke, lw) { poly([wq(R, plane, u0, z0), wq(R, plane, u1, z0), wq(R, plane, u1, z1), wq(R, plane, u0, z1)], fill, stroke, lw ? lw * cam.z : 1); }
    function wallText(R, plane, u, z, txt, col, px) {
      const o = wq(R, plane, u, z), k = cam.z; ctx.save(); ctx.translate(o[0], o[1]); ctx.transform(k, plane === "y" ? 0.5 * k : -0.5 * k, 0, k, 0, 0);
      ctx.font = `800 ${px}px "Plus Jakarta Sans",sans-serif`; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 9 * k; ctx.fillText(txt, 0, 0); ctx.restore();
    }
    function drawFloor(t) {
      const ex = TOTW, ey = TOTD;
      poly([S(0, 0), S(ex, 0), S(ex, ey), S(0, ey)], T.ground);
      // circuitos en pasillos con pulsos
      ctx.lineWidth = 1.2 * cam.z; ctx.strokeStyle = T.line;
      const seg = (a, b) => { const p = S(a[0], a[1]), q = S(b[0], b[1]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
      VX.forEach((x) => seg([x, 0.5], [x, ey - 0.5])); HY.forEach((y) => seg([0.5, y], [ex - 0.5, y]));
      const pulses = [[VX[1], 0], [VX[2], 1], [0, HY[0]], [1, HY[1]], [2, HY[2]]];
      pulses.forEach((q, i) => { const k = ((t * 0.12 + i * 0.37) % 1), vert = i < 2 ? true : false, along = vert ? [q[0], 0.5 + k * (ey - 1)] : [0.5 + k * (ex - 1), q[1]]; const p = S(along[0], along[1]); glow(p[0], p[1], 7 * cam.z, "#C77DFF", 0.9); });
      for (const id in rooms) {
        const R = rooms[id], c = R.col;
        poly(corners(R).map((q, i) => S([R.x, R.x + R.w, R.x + R.w, R.x][i], [R.y, R.y, R.y + R.d, R.y + R.d][i])), c + Math.round(T.room * 255).toString(16).padStart(2, "0"), c + "66", 1.2);
        ctx.strokeStyle = T.line; ctx.lineWidth = 1;
        for (let i = 1; i < R.w; i++) { const a = S(R.x + i, R.y), b = S(R.x + i, R.y + R.d); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        for (let j = 1; j < R.d; j++) { const a = S(R.x, R.y + j), b = S(R.x + R.w, R.y + j); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        if (id === "terraza") for (let i = 0; i < R.w; i += 2) poly([S(R.x + i, R.y), S(R.x + i + 1, R.y), S(R.x + i + 1, R.y + R.d), S(R.x + i, R.y + R.d)], dark ? "rgba(80,200,120,.10)" : "rgba(40,160,80,.14)");
        else {   // alfombra de color en el punto de encuentro
          const hx = R.x + R.hub[0], hy = R.y + R.hub[1] - 0.5, rw = 2.7, rd = 1.5;
          poly([S(hx - rw, hy - rd), S(hx + rw, hy - rd), S(hx + rw, hy + rd), S(hx - rw, hy + rd)], c + (dark ? "26" : "30"), c + "88", 1.2);
          poly([S(hx - rw + 0.35, hy - rd + 0.3), S(hx + rw - 0.35, hy - rd + 0.3), S(hx + rw - 0.35, hy + rd - 0.3), S(hx - rw + 0.35, hy + rd - 0.3)], null, c + "55", 1);
        }
      }
    }
    function drawWalls(R, dim) {
      const c = R.col, a = S(R.x, R.y + R.d), b = S(R.x, R.y), d = S(R.x + R.w, R.y);
      const WH = R.wh, up = (q) => [q[0], q[1] - WH * cam.z];
      const g = ctx.createLinearGradient(0, b[1] - WH * cam.z, 0, b[1]); g.addColorStop(0, c + "40"); g.addColorStop(1, c + "08");
      poly([a, b, up(b), up(a)], g); poly([b, d, up(d), up(b)], g);
      ctx.strokeStyle = c; ctx.lineWidth = 2 * cam.z; ctx.shadowColor = c; ctx.shadowBlur = 10 * cam.z;
      ctx.beginPath(); ctx.moveTo(up(a)[0], up(a)[1]); ctx.lineTo(up(b)[0], up(b)[1]); ctx.lineTo(up(d)[0], up(d)[1]); ctx.stroke(); ctx.shadowBlur = 0;
      // cartel holográfico
      const tx = b[0], ty = b[1] - (WH + 14) * cam.z, nm = NAMES[R.id], f = Math.max(10, 12 * cam.z);
      ctx.font = `700 ${f}px "Plus Jakarta Sans",sans-serif`; const w = ctx.measureText(nm).width + 22 * cam.z;
      ctx.fillStyle = dark ? "rgba(20,10,32,.78)" : "rgba(255,255,255,.88)"; ctx.strokeStyle = c; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(tx - w / 2, ty - f * 0.95, w, f * 1.9, 6 * cam.z); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(tx - w / 2 + 9 * cam.z, ty, 2.6 * cam.z, 0, 7); ctx.fill();
      ctx.fillStyle = T.text; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(nm, tx - w / 2 + 16 * cam.z, ty + 0.5);
      if (R.id !== "terraza") {   // cuadros de arte en la pared del fondo
        const h0 = hash(R.id), fc = (i) => FRAME_COLS[(h0 + i * 2) % 6];
        [[1.0, 1.9], [4.1, 5.3], [6.6, 7.9]].forEach(([u0, u1], i) => {
          if (R.id === "creatividad" && i > 0) return; if (R.id === "descanso" && i === 0) return;
          wallQuad(R, "y", u0, u1, 24, 38, dark ? "#1B1226" : "#FFFFFF", fc(i), 1.6);
          wallQuad(R, "y", u0 + 0.18, u1 - 0.18, 26, 36, fc(i) + "BB");
          wallQuad(R, "y", (u0 + u1) / 2 - 0.12, (u0 + u1) / 2 + 0.12, 28, 33, FRAME_COLS[(h0 + i * 2 + 3) % 6]);
        });
      }
    }

    // muebles = objetos con profundidad para ordenar junto a las personas
    const items = [];
    const nowT = () => performance.now() / 1000;
    const add = (R, lx, ly, fn) => items.push({ z: R.x + R.y + lx + ly, draw: fn });
    const W3 = (R, x, y, z) => S(R.x + x, R.y + y, z);
    function disc(cx, cy, r, z, fill, stroke) { const pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; pts.push(S(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); } poly(pts, fill, stroke, 1); }
    function bean(R, x, y, col, r) { add(R, x, y + r, () => { disc(R.x + x, R.y + y, r, 0, "rgba(0,0,0,.25)"); const q = W3(R, x, y, r * 11), rr = r * TW / 2 * cam.z; ctx.fillStyle = shade(col, 0.75); ctx.beginPath(); ctx.ellipse(q[0], q[1] + 3 * cam.z, rr, rr * 0.78, 0, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 2 * cam.z, rr * 0.9, rr * 0.62, 0, 0, 7); ctx.fill(); }); }
    function sofa(R, x, y, w, col) { add(R, x + w / 2, y + 1.4, () => { box(R.x + x, R.y + y, w, 1.0, 9, 0, tri(col)); box(R.x + x, R.y + y + 1.0, w, 0.35, 20, 0, tri(col)); box(R.x + x - 0.22, R.y + y, 0.25, 1.35, 14, 0, tri(col)); box(R.x + x + w - 0.03, R.y + y, 0.25, 1.35, 14, 0, tri(col)); }); }
    function tree(R, x, y, h) { add(R, x, y + 0.3, () => { disc(R.x + x, R.y + y, 0.7, 0, "rgba(0,0,0,.22)"); box(R.x + x - 0.18, R.y + y - 0.18, 0.36, 0.36, h * 0.5, 0, tri("#8B5E3C")); [[0, 0, h * 0.62, 17, "#1F8F54"], [-7, 3, h * 0.78, 14, "#2FA866"], [7, 3, h * 0.78, 14, "#2FA866"], [0, -4, h * 0.95, 13, "#3CC47A"]].forEach((l) => { const q = S(R.x + x, R.y + y, l[2]); ctx.fillStyle = l[4]; ctx.beginPath(); ctx.arc(q[0] + l[0] * cam.z, q[1] + l[1] * cam.z, l[3] * cam.z, 0, 7); ctx.fill(); }); }); }
    function pendant(R, x, y, col) { add(R, x, y, () => { const a = W3(R, x, y, WALL), b = W3(R, x, y, WALL - 9), o = nowT(); ctx.strokeStyle = T.sub; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); glow(b[0], b[1] + 3 * cam.z, 26 * cam.z, col, 0.42 + Math.sin(o * 2 + x) * 0.04); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b[0], b[1], 3.6 * cam.z, 0, 7); ctx.fill(); }); }

    function furnish(id, R) {
      const col = R.col;
      if (!["creatividad", "descanso", "terraza"].includes(id)) {
        add(R, 0.45, 0.7, () => { box(R.x + 0.3, R.y + 0.55, 0.3, 0.3, 3, 0, T.metal); box(R.x + 0.42, R.y + 0.67, 0.06, 0.06, 36, 3, T.metal); const q = W3(R, 0.45, 0.7, 42); glow(q[0], q[1], 26 * cam.z, col, 0.5); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], 4 * cam.z, 0, 7); ctx.fill(); });
        pendant(R, 3.1, 3.4, col); pendant(R, 6.3, 3.4, col);
      }
      if (id === "creatividad") {
        add(R, 2.7, 1.0, () => { const k = nowT(), cs = ["#FF7A59", "#7C5CFF", "#2DD4BF", "#F2C14E"], c = cs[Math.floor(k / 2.5) % 4];
          box(R.x + 1.1, R.y + 0.15, 3.2, 0.75, 9, 0, tri("#6B4428")); wallQuad(R, "y", 1.0, 4.4, 11, 35, "#0B0614", "#241833", 2); wallQuad(R, "y", 1.2, 4.2, 13, 33, c);
          wallQuad(R, "y", 1.2, 2.6, 13, 24, "rgba(255,255,255,.18)"); const q = W3(R, 2.7, 0.3, 24); glow(q[0], q[1], 46 * cam.z, c, 0.30);
          box(R.x + 2.2, R.y + 0.35, 1.0, 0.5, 3, 9, [shade("#1B1226", 1), shade("#1B1226", 0.8), shade("#1B1226", 0.7)]); const l = W3(R, 2.7, 0.9, 11); glow(l[0], l[1], 6 * cam.z, "#4DA3FF", 0.95); });
        add(R, 2.7, 2.9, () => { box(R.x + 1.7, R.y + 1.8, 2.0, 0.9, 6, 0, tri("#F4EEFA")); [[2.1, "#FF7A59"], [3.0, "#2DD4BF"]].forEach(([x, c]) => { const q = W3(R, x, 2.3, 8); glow(q[0], q[1], 5 * cam.z, c, 0.9); }); });
        sofa(R, 1.2, 3.3, 3.0, "#FF7A59");
        [6.0, 7.3].forEach((x, i) => add(R, x + 1, 1.4, () => { const k = nowT(), cs = ["#7C5CFF", "#2DD4BF", "#F2C14E", "#FF7A59"], c = cs[(Math.floor(k * 3) + i) % 4];
          box(R.x + x, R.y + 0.3, 1.0, 0.85, 38, 0, tri(i ? "#3A2A4F" : "#2B1B3A")); const yf = R.y + 1.15;
          poly([S(R.x + x + 0.12, yf, 20), S(R.x + x + 0.88, yf, 20), S(R.x + x + 0.88, yf, 32), S(R.x + x + 0.12, yf, 32)], c); const q = S(R.x + x + 0.5, yf, 26); glow(q[0], q[1], 20 * cam.z, c, 0.4);
          poly([S(R.x + x + 0.1, yf, 12), S(R.x + x + 0.9, yf, 12), S(R.x + x + 0.9, yf, 16), S(R.x + x + 0.1, yf, 16)], "#FF7A59"); }));
        add(R, 6.6, 4.0, () => { [[5.3, 2.5], [7.8, 2.5], [5.3, 3.7], [7.8, 3.7]].forEach(([a, b]) => box(R.x + a, R.y + b, 0.12, 0.12, 6, 0, T.metal));
          box(R.x + 5.2, R.y + 2.4, 2.8, 1.4, 3, 6, tri("#2563EB")); poly([S(R.x + 5.25, R.y + 3.1, 9.1), S(R.x + 7.95, R.y + 3.1, 9.1)], null, "#fff", 1);
          const a = S(R.x + 6.6, R.y + 2.4, 9), b = S(R.x + 6.6, R.y + 3.8, 9), c = S(R.x + 6.6, R.y + 3.8, 15), d = S(R.x + 6.6, R.y + 2.4, 15); poly([a, b, c, d], "rgba(255,255,255,.55)", "#fff", 1); });
        bean(R, 1.2, 6.3, "#FF7A59", 0.8); bean(R, 2.7, 7.0, "#2DD4BF", 0.7); bean(R, 0.8, 7.5, "#F2C14E", 0.65);
        add(R, 1, 3, () => { wallQuad(R, "x", 6.2, 2.0, 14, 38, dark ? "#EDE6F4" : "#FFFFFF", "#B7A9C9", 1.6);
          [[2.5, 30, "#FF7A59"], [3.4, 34, "#F2C14E"], [4.4, 28, "#2DD4BF"], [5.2, 33, "#F472B6"], [3.0, 22, "#7C5CFF"], [4.8, 20, "#4DA3FF"]].forEach(([u, z, c]) => wallQuad(R, "x", u + 0.6, u, z, z + 4.5, c)); });
        add(R, 5.2, 0.2, () => { wallText(R, "y", 4.55, 40, "CREA", "#FF7A59", 11); });
      }
      if (id === "descanso") {
        add(R, 3.5, 1.2, () => { box(R.x + 0.9, R.y + 0.2, 5.2, 0.95, 18, 0, tri("#E8DDF3")); box(R.x + 0.9, R.y + 0.2, 5.2, 0.95, 1.5, 18, tri("#6B4428"));
          box(R.x + 1.4, R.y + 0.4, 0.6, 0.5, 8, 19.5, tri("#2B1B3A")); const q = W3(R, 1.7, 0.7, 31); glow(q[0], q[1], 7 * cam.z, "#FF5A5A", 0.95);
          [[3.6, "#FF7A59"], [4.1, "#F2C14E"], [4.6, "#7ED957"]].forEach(([x, c]) => { const p = W3(R, x, 0.75, 22); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p[0], p[1], 3.4 * cam.z, 0, 7); ctx.fill(); }); });
        [1.9, 3.3, 4.7].forEach((x, i) => add(R, x, 2.2, () => { box(R.x + x, R.y + 1.7, 0.5, 0.5, 11, 0, tri(["#FF7A59", "#2DD4BF", "#F2C14E"][i])); }));
        add(R, 3.0, 4.4, () => { box(R.x + 1.1, R.y + 2.6, 3.8, 0.35, 8, 0, tri("#A9763F")); box(R.x + 1.1, R.y + 3.9, 3.8, 0.35, 8, 0, tri("#A9763F")); box(R.x + 1.3, R.y + 3.1, 3.4, 0.8, 3, 11, tri("#E7C28C")); [[1.4, 3.15], [4.5, 3.15], [1.4, 3.7], [4.5, 3.7]].forEach(([a, b]) => box(R.x + a, R.y + b, 0.12, 0.12, 11, 0, tri("#7A5230"))); });
        pendant(R, 2.2, 3.5, "#FFB86B"); pendant(R, 3.9, 3.5, "#FFB86B");
        sofa(R, 5.9, 4.6, 2.4, "#7C5CFF");
        add(R, 0.9, 7.2, () => { box(R.x + 0.2, R.y + 5.6, 0.7, 2.0, 42, 0, tri("#8B5E3C")); const bc = ["#FF7A59", "#2DD4BF", "#F2C14E", "#7C5CFF", "#F472B6", "#4DA3FF"];
          for (let r = 0; r < 4; r++) for (let b = 0; b < 8; b++) poly([S(R.x + 0.9, R.y + 5.7 + b * 0.23, 5 + r * 9.5), S(R.x + 0.9, R.y + 5.7 + b * 0.23 + 0.17, 5 + r * 9.5), S(R.x + 0.9, R.y + 5.7 + b * 0.23 + 0.17, 5 + r * 9.5 + 7.5), S(R.x + 0.9, R.y + 5.7 + b * 0.23, 5 + r * 9.5 + 7.5)], bc[(b + r * 2) % 6]); });
        add(R, 5, 0.2, () => { wallText(R, "y", 6.4, 38, "CAFÉ", "#FDA4AF", 11); });
      }
      if (id === "terraza") {
        tree(R, 0.8, 3.7, 62); tree(R, 5.6, 0.9, 54);
        add(R, 3.0, 3.4, () => { box(R.x + 1.8, R.y + 1.6, 2.4, 0.4, 7, 0, tri("#8B5E3C")); box(R.x + 1.8, R.y + 3.3, 2.4, 0.4, 7, 0, tri("#8B5E3C")); box(R.x + 1.9, R.y + 2.2, 2.2, 1.0, 3, 11, tri("#B98A5B")); [[2.0, 2.3], [3.9, 2.3], [2.0, 2.9], [3.9, 2.9]].forEach(([a, b]) => box(R.x + a, R.y + b, 0.14, 0.14, 11, 0, tri("#7A5230"))); });
        [3.7, 4.7].forEach((y, i) => add(R, 5.8, y + 0.9, () => { box(R.x + 4.7, R.y + y, 1.5, 0.8, 5, 0, tri(i ? "#FF7A59" : "#F2C14E")); box(R.x + 4.7, R.y + y - 0.05, 0.4, 0.9, 12, 0, tri(i ? "#FF7A59" : "#F2C14E")); }));
        add(R, 2.4, 6.3, () => { const k = nowT(); disc(R.x + 2.2, R.y + 5.7, 0.8, 0, "#2A2038"); disc(R.x + 2.2, R.y + 5.7, 0.55, 2, "#3A2A4F"); const q = W3(R, 2.2, 5.7, 8); glow(q[0], q[1], (30 + Math.sin(k * 9) * 3) * cam.z, "#FF9F43", 0.6); ctx.fillStyle = "#FFB86B"; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 2 * cam.z, 4.5 * cam.z, (7 + Math.sin(k * 11) * 1.5) * cam.z, 0, 0, 7); ctx.fill();
          [[0.9, 5.7], [3.5, 5.7], [2.2, 4.4]].forEach(([a, b]) => box(R.x + a, R.y + b - 0.3, 0.6, 0.6, 7, 0, tri("#8B5E3C"))); });
        add(R, 8.0, 4.6, () => { box(R.x + 7.2, R.y + 1.2, 0.9, 0.9, 38, 0, tri("#4DA3FF")); box(R.x + 7.15, R.y + 1.15, 1.0, 1.0, 4, 34, tri("#F2C14E"));
          poly([S(R.x + 7.25, R.y + 2.1, 33), S(R.x + 8.05, R.y + 2.1, 33), S(R.x + 8.05, R.y + 4.8, 1), S(R.x + 7.25, R.y + 4.8, 1)], "#FF5A5A", "#B83A3A", 1); poly([S(R.x + 7.25, R.y + 2.1, 33), S(R.x + 7.25, R.y + 4.8, 1), S(R.x + 7.25, R.y + 4.8, 4), S(R.x + 7.25, R.y + 2.1, 36)], "#C93B3B"); });
        add(R, 4.5, 0.2, () => { const k = nowT(); for (let i = 0; i < 14; i++) { const u = 0.3 + i * 0.64, z = 40 - Math.sin(i / 13 * Math.PI) * 6, q = W3(R, u, 0.1, z); const c = FRAME_COLS[i % 6]; glow(q[0], q[1], (9 + Math.sin(k * 3 + i) * 2) * cam.z, c, 0.8); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q[0], q[1], 1.8 * cam.z, 0, 7); ctx.fill(); } });
        add(R, 4.5, 0.1, () => { wallText(R, "y", 3.2, 52, "RESPIRA", "#86EFAC", 10); });
      }
    }
    for (const id in rooms) {
      const R = rooms[id];
      people.filter((p) => p.R === R).forEach((p) => {
        const [x, y] = p.seat;
        items.push({ z: x + y - 0.2, draw: () => box(x - 0.34, y - 0.34, 0.68, 0.68, 9, 0, [T.chair, T.chair, T.chair]) });
        items.push({ z: x + y + 0.95, draw: () => {
          box(x - 0.85, y + 0.45, 1.7, 0.8, 16, 0, T.desk);
          box(x - 0.42, y + 0.8, 0.84, 0.07, 15, 16, T.metal);
          const lc = STATE_COL[p.mode] || "#8E86A0", q = S(x, y + 0.84, 33); if (p.mode !== "plan") glow(q[0], q[1], 5 * cam.z, lc, 0.9);
          if (p.mode === "trabajando" || p.mode === "listo" || p.mode === "manual") { const gl = S(x, y + 0.6, 17); glow(gl[0], gl[1], 22 * cam.z, p.mode === "manual" ? "#C9A6FF" : "#5BD69A", dark ? 0.22 : 0.12); }
        } });
      });
      const plant = (x, y) => items.push({ z: R.x + R.y + x + y, draw: () => { const a = R.x + x, b = R.y + y; box(a - 0.25, b - 0.25, 0.5, 0.5, 8, 0, [T.metal[0], T.metal[1], T.metal[2]]); const q = S(a, b, 12); ctx.fillStyle = "#2FA866"; [[0, 0, 7], [-5, 3, 5], [5, 3, 5], [0, -6, 5]].forEach((l) => { ctx.beginPath(); ctx.arc(q[0] + l[0] * cam.z, q[1] + l[1] * cam.z - 2 * cam.z, l[2] * cam.z, 0, 7); ctx.fill(); }); } });
      plant(0.6, RD - 0.8); plant(RW - 0.7, 0.8);
      if (id === "desarrollo") for (let i = 0; i < 4; i++) items.push({ z: R.x + R.y + 1 + i * 1.6, draw: () => { const a = R.x + 0.7 + i * 1.6; box(a, R.y + 0.35, 1.1, 0.7, 30, 0, T.metal); [8, 14, 20].forEach((h, k) => { const q = S(a + 0.3, R.y + 1.05, h); glow(q[0], q[1], 4 * cam.z, k === 1 ? "#5BD69A" : "#4DA3FF", 0.95); }); } });
      if (id === "cerebro") items.push({ z: R.x + R.y + 9, draw: () => { const q = S(R.x + 4.5, R.y + 5.2, 0); box(R.x + 4.1, R.y + 4.8, 0.8, 0.8, 8, 0, T.metal); const o = S(R.x + 4.5, R.y + 5.2, 34 + Math.sin(performance.now() / 700) * 3); glow(o[0], o[1], 28 * cam.z, "#FBBF24", 0.5); ctx.fillStyle = "#FBBF24"; ctx.beginPath(); ctx.arc(o[0], o[1], 7 * cam.z, 0, 7); ctx.fill(); } });
      if (id === "direccion") items.push({ z: R.x + R.y + 11, draw: () => { box(R.x + 2.6, R.y + 5.2, 3.8, 1.4, 12, 0, T.desk); const o = S(R.x + 4.5, R.y + 5.9, 24); glow(o[0], o[1], 30 * cam.z, "#E9D5FF", 0.35); poly([S(R.x + 3.6, R.y + 5.9, 14), S(R.x + 5.4, R.y + 5.9, 14), S(R.x + 5.4, R.y + 5.9, 34), S(R.x + 3.6, R.y + 5.9, 34)], "rgba(217,183,242,.22)", "#E9D5FF", 1); } });
      furnish(id, R);
    }

    function person(p, t) {
      const [sx, sy] = S(p.x, p.y), z = cam.z * PS, a = p.a, ghost = p.mode === "plan", L = p.look, c = colOf(p);
      const walking = p.state !== "seat", seated = !walking, sleep = p.mode === "espera";
      ctx.save(); ctx.translate(sx, sy); ctx.scale(z * PS, z * PS);
      if (ghost) { ctx.globalAlpha = 0.34; ctx.shadowColor = "#7DE8FF"; ctx.shadowBlur = 10; }
      else if (p.mode === "espera") ctx.globalAlpha = 0.62;
      const skin = ghost ? "#7DE8FF" : L.skin, shirt = ghost ? "#7DE8FF" : c, pants = ghost ? "#7DE8FF" : (dark ? "#2A2F45" : "#3A3F55"), hair = ghost ? "#7DE8FF" : L.hair;
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(0, 1, 9, 3.2, 0, 0, 7); ctx.fill();
      const sw = Math.sin(p.ph * 6) , bob = walking ? Math.abs(sw) * 1.3 : 0, hy = walking ? -38 : -33;
      ctx.translate(0, -bob);
      if (walking) {
        ctx.lineCap = "round"; ctx.strokeStyle = pants; ctx.lineWidth = 3.6;
        [[-2.6, sw], [2.6, -sw]].forEach(([dx, s]) => { ctx.beginPath(); ctx.moveTo(dx, -15); ctx.lineTo(dx + s * 3 * p.dir, -1 + Math.max(0, -Math.abs(s)) ); ctx.stroke(); ctx.fillStyle = "#16101F"; ctx.beginPath(); ctx.ellipse(dx + s * 3 * p.dir, 0, 3, 1.6, 0, 0, 7); ctx.fill(); });
      }
      const ty = walking ? -32 : -27;
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.roundRect(-6.8, ty, 13.6, 16, 4.5); ctx.fill();
      ctx.lineCap = "round"; ctx.strokeStyle = shirt; ctx.lineWidth = 3.2;
      const arm = (side) => {
        ctx.beginPath(); ctx.moveTo(side * 7, ty + 3);
        if (walking) ctx.lineTo(side * 7.5 - side * 0 + (-sw * side) * 1.2, ty + 13); else ctx.lineTo(side * 4.5, ty + 12 + (a.s.st === "espera" ? 0 : Math.sin(t * 9 + side) * 0.9));
        ctx.stroke(); ctx.fillStyle = skin; const e = walking ? [side * 7.5 - sw * side * 1.2, ty + 14] : [side * 4.5, ty + 13]; ctx.beginPath(); ctx.arc(e[0], e[1], 1.9, 0, 7); ctx.fill();
      };
      arm(-1); arm(1);
      let hx = 0, hyy = hy; if (sleep) { hyy += 3; hx = 2.5; }
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hyy, 6.2, 0, 7); ctx.fill();
      ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(hx, hyy - 0.6, 6.7, Math.PI, 0); ctx.fill();
      if (L.style === 1) { ctx.fillRect(hx - 6.7, hyy - 1, 2.4, 10); ctx.fillRect(hx + 4.3, hyy - 1, 2.4, 10); }
      if (L.style === 2) { ctx.fillRect(hx - 7, hyy - 1.5, 14, 2); }
      if (L.style === 3) { ctx.beginPath(); ctx.arc(hx, hyy - 7.5, 2.8, 0, 7); ctx.fill(); }
      if (!ghost) { ctx.fillStyle = "#1B1226"; if (sleep) { ctx.fillRect(hx - 3.2, hyy + 0.4, 2.4, 0.9); ctx.fillRect(hx + 0.8, hyy + 0.4, 2.4, 0.9); } else { ctx.beginPath(); ctx.arc(hx - 2.3, hyy + 0.4, 0.95, 0, 7); ctx.arc(hx + 2.3, hyy + 0.4, 0.95, 0, 7); ctx.fill(); }
        if (L.glasses) { ctx.strokeStyle = "#1B1226"; ctx.lineWidth = 0.9; ctx.strokeRect(hx - 4.4, hyy - 1.5, 3.6, 3.2); ctx.strokeRect(hx + 0.8, hyy - 1.5, 3.6, 3.2); } }
      ctx.restore();
      // estado sobre la cabeza
      ctx.save(); ctx.translate(sx, sy - (walking ? 52 : 47) * z);
      if (sleep) { ctx.fillStyle = dark ? "#C9C1D6" : "#655873"; ctx.font = `700 ${11 * z}px "Plus Jakarta Sans"`; ctx.textAlign = "center"; ctx.fillText("zZ", 8 * z, -Math.abs(Math.sin(t * 2)) * 4 * z); }
      else if (!ghost && p.state === "stay" && p.dest && p.dest.id === "creatividad" && p.R.id === "marketing") {   // idea: bombilla
        const b = -Math.abs(Math.sin(t * 3)) * 2 * z; glow(0, b - 2 * z, 16 * z, "#FFD84D", 0.7); ctx.fillStyle = "#FFD84D"; ctx.beginPath(); ctx.arc(0, b - 3 * z, 4.2 * z, 0, 7); ctx.fill(); ctx.fillStyle = "#B8902A"; ctx.fillRect(-1.8 * z, b + 0.5 * z, 3.6 * z, 2.4 * z); }
      else if (!ghost) { ctx.fillStyle = STATE_COL[p.mode] || "#8E86A0"; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(0, 0, 2.6 * z, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = "#7DE8FF"; ctx.font = `700 ${12 * z}px "Plus Jakarta Sans"`; ctx.textAlign = "center"; ctx.globalAlpha = 0.8; ctx.fillText("+", 0, 2 * z); }
      ctx.restore();
      if (p.id === sel || p.id === hover || cam.z > 1.35) {
        ctx.save(); ctx.font = `600 ${Math.max(10, 11 * z)}px "Plus Jakarta Sans"`; const nm = a.short, w = ctx.measureText(nm).width + 12;
        ctx.translate(sx, sy - (walking ? 64 : 58) * z); ctx.fillStyle = dark ? "rgba(20,10,32,.85)" : "rgba(255,255,255,.92)"; ctx.strokeStyle = p.id === sel ? "#fff" : c; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(-w / 2, -9, w, 18, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = T.text; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(nm, 0, 0.5); ctx.restore();
      }
      if (p.id === sel) { ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.ellipse(sx, sy, (13 + Math.sin(t * 4) * 1.5) * z, 5.5 * z, 0, 0, 7); ctx.stroke(); ctx.restore(); }
      p.sx = sx; p.sy = sy;
    }

    // ---------- bucle ----------
    let last = performance.now(), raf = 0, alive = true;
    function step(dt) {
      for (const p of people) {
        if (p.mode === "plan" || p.mode === "espera" || reduce) continue;
        if (p.state === "seat") {
          p.timer -= dt; if (p.timer <= 0) { if (p.mode === "manual" && !p.roam) { p.timer = 20; continue; } startTrip(p); }
        } else if (p.state === "walk") {
          const goal = p.route[0]; if (!goal) { p.state = p.back ? "seat" : "stay"; p.timer = p.back ? (p.R.id === "marketing" ? 6 + Math.random() * 10 : 8 + Math.random() * 18) : (p.dest.id === "creatividad" && p.R.id === "marketing" ? 12 + Math.random() * 10 : 4 + Math.random() * 7); if (p.back) { p.x = p.seat[0]; p.y = p.seat[1]; } continue; }
          const dx = goal[0] - p.x, dy = goal[1] - p.y, d = Math.hypot(dx, dy), sp = 1.15 * dt;
          p.ph += dt * 1.6; if (d <= sp) { p.x = goal[0]; p.y = goal[1]; p.route.shift(); } else { p.x += dx / d * sp; p.y += dy / d * sp; const sdx = (dx - dy); if (Math.abs(sdx) > 0.01) p.dir = sdx > 0 ? 1 : -1; }
        } else if (p.state === "stay") {
          p.timer -= dt; if (p.timer <= 0) { p.route = route(p, p.dest).reverse(); p.route.push([p.seat[0], p.seat[1]]); p.back = true; p.state = "walk"; }
        }
      }
    }
    function render(now) {
      if (!alive) return; if (!cv.isConnected) return destroy();
      const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
      if (!document.hidden) {
        step(dt);
        cam.x += (goal.x - cam.x) * 0.12; cam.y += (goal.y - cam.y) * 0.12; cam.z += (goal.z - cam.z) * 0.12;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        drawFloor(t);
        const order = Object.values(rooms).sort((a, b) => a.x + a.y - b.x - b.y);
        order.forEach((R) => drawWalls(R));
        const draws = items.map((i) => ({ z: i.z, f: i.draw })).concat(people.map((p) => ({ z: p.x + p.y + (p.state === "seat" ? 0 : 0.35), f: () => person(p, t) })));
        draws.sort((a, b) => a.z - b.z).forEach((d) => d.f());
      }
      raf = requestAnimationFrame(render);
    }
    function pick(e) {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 1e9;
      people.forEach((p) => { const d = Math.hypot(p.sx - x, (p.sy - 24 * cam.z * PS) - y); if (d < 24 * cam.z * PS && d < bd) { bd = d; best = p; } });
      return best;
    }
    cv.addEventListener("mousemove", (e) => { const p = pick(e); hover = p ? p.id : null; cv.style.cursor = p ? "pointer" : "default";
      if (p) { const r = root.getBoundingClientRect(); tip.hidden = false; tip.style.left = e.clientX - r.left + 14 + "px"; tip.style.top = e.clientY - r.top + 14 + "px"; tip.innerHTML = `<b>${p.a.nombre.replace(/</g, "&lt;")}</b><span>${(p.state === "stay" && p.dest && p.dest.id === "creatividad" && p.R.id === "marketing" ? "En la Zona creativa buscando inspiración. " : "") + (p.a.s.txt ? p.a.s.txt.replace(/</g, "&lt;") : "")}</span>`; } else tip.hidden = true; });
    cv.addEventListener("mouseleave", () => { hover = null; tip.hidden = true; });
    cv.addEventListener("click", (e) => { const p = pick(e); if (p) cfg.onPick(p.id); });
    const ro = new ResizeObserver(resize); ro.observe(root);
    function destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); }
    resize(); raf = requestAnimationFrame(render);
    return { zoom: zoomTo, select: (id) => (sel = id), destroy };
  }
  return { mount, PAL };
})();
