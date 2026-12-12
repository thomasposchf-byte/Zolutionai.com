/* Oficina virtual en pixel art (canvas, sin librerías ni imágenes externas).
   Todo el arte se dibuja con rectángulos. Los agentes caminan, trabajan o duermen
   según el estado que les pasa app.js (calculado desde datos reales del panel). */
(function () {
  const T = 24;            // px por baldosa
  const SC = 1.5;          // escala de los muñequitos
  const COLS = 48, ROWS = 47;
  const W = COLS * T, H = ROWS * T;

  // Salas en baldosas (incluyen muros). door: "top" | "bottom" | "both"
  const ROOMS = {
    marketing:  { x: 1,  y: 1,  w: 22, h: 11, door: "bottom", floor: ["#F3E6FA", "#EBD9F6"] },
    comercial:  { x: 25, y: 1,  w: 11, h: 11, door: "bottom", floor: ["#EDE3F5", "#E2D3EF"] },
    ventas:     { x: 36, y: 1,  w: 11, h: 11, door: "bottom", floor: ["#F1E4F7", "#E7D6F1"] },
    cerebro:    { x: 1,  y: 13, w: 14, h: 9,  door: "both",   floor: ["#5B4630", "#54402C"] },
    direccion:  { x: 16, y: 13, w: 16, h: 9,  door: "both",   floor: ["#2A1638", "#311B41"] },
    descanso:   { x: 33, y: 13, w: 14, h: 9,  door: "both",   floor: ["#E7F3EE", "#DCEDE6"] },
    finanzas:   { x: 1,  y: 23, w: 22, h: 11, door: "top",    floor: ["#E3F2EF", "#D6EBE6"] },
    desarrollo: { x: 25, y: 23, w: 22, h: 11, door: "top",    floor: ["#E4E2F4", "#D8D5EE"] },
    inteligencia: { x: 1,  y: 35, w: 14, h: 11, door: "top",  floor: ["#FBF1DE", "#F4E6CB"] },
    operaciones:  { x: 16, y: 35, w: 16, h: 11, door: "top",  floor: ["#E2EEF8", "#D4E5F3"] },
    clientes:     { x: 33, y: 35, w: 14, h: 11, door: "top",  floor: ["#FBE6EC", "#F5D8E1"] },
  };
  const ROOM_NAME = { marketing: "MARKETING", comercial: "COMERCIAL", ventas: "VENTAS", desarrollo: "DESARROLLO Y TI", finanzas: "ADMINISTRACIÓN Y FINANZAS", cerebro: "CEREBRO", direccion: "DIRECCIÓN", descanso: "DESCANSO", inteligencia: "INTELIGENCIA", operaciones: "OPERACIONES", clientes: "ATENCIÓN AL CLIENTE" };

  const FONT = '"Pixelify Sans", "Courier New", monospace';
  let state = null;

  // ---------- utilidades de dibujo ----------
  function px(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = Math.min(255, Math.max(0, Math.round(r * f))); g = Math.min(255, Math.max(0, Math.round(g * f))); b = Math.min(255, Math.max(0, Math.round(b * f)));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  const doorX = (r) => r.x + Math.floor(r.w / 2) - 1; // 2 baldosas de puerta

  // ---------- escenario estático (se dibuja una vez) ----------
  function drawStatic(model) {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d");
    // exterior y pasillos
    px(g, 0, 0, W, H, "#1B0F26");
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { px(g, x * T, y * T, T, T, (x + y) % 2 ? "#CFC6DA" : "#C6BCD2"); px(g, x * T, y * T, T, 1, "#BDB2CB"); }
    for (const [id, r] of Object.entries(ROOMS)) drawRoom(g, id, r, model);
    return c;
  }

  function drawRoom(g, id, r, model) {
    const X = r.x * T, Y = r.y * T, Wd = r.w * T, Hd = r.h * T;
    // piso a cuadros
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++)
      px(g, x * T, y * T, T, T, (x + y) % 2 ? r.floor[0] : r.floor[1]);
    // muros
    const wall = id === "direccion" ? "#0E0716" : "#170A21", wallFace = id === "direccion" ? "#3A2050" : "#500868";
    px(g, X, Y, Wd, T, wall); px(g, X, Y + T - 8, Wd, 8, wallFace);
    px(g, X, Y + Hd - T / 2, Wd, T / 2, wall);
    px(g, X, Y, T / 2, Hd, wall); px(g, X + Wd - T / 2, Y, T / 2, Hd, wall);
    // puertas
    const dx = doorX(r) * T;
    if (r.door === "bottom" || r.door === "both") px(g, dx, Y + Hd - T / 2, 2 * T, T / 2, r.floor[0]);
    if (r.door === "top" || r.door === "both") { px(g, dx, Y, 2 * T, T, r.floor[1]); }
    // cartel con el nombre de la sala
    const name = ROOM_NAME[id];
    g.font = `700 15px ${FONT}`;
    const tw = g.measureText(name).width + 16, sx = X + T, sy = Y + 3;
    px(g, sx, sy, tw, 20, "#FFFFFF"); px(g, sx, sy + 18, tw, 2, "#D9B7F2");
    g.fillStyle = "#170A21"; g.textBaseline = "middle"; g.fillText(name, sx + 8, sy + 10);
    // decoración por sala
    deco(g, id, r, model);
  }

  function plant(g, x, y) { px(g, x + 6, y + 14, 12, 9, "#9A5B2E"); px(g, x + 4, y + 2, 16, 13, "#2F9E5B"); px(g, x + 8, y - 3, 8, 7, "#3DBB6E"); px(g, x + 2, y + 6, 4, 6, "#2F9E5B"); px(g, x + 18, y + 6, 4, 6, "#2F9E5B"); }
  function shelf(g, x, y, w) {
    px(g, x, y, w, 2 * T, "#6B4428"); px(g, x + 2, y + 2, w - 4, 2 * T - 4, "#4A2E19");
    const cols = ["#D9B7F2", "#E56B8F", "#5BA8E5", "#F2C14E", "#7AD19B", "#B04FCF"];
    for (let row = 0; row < 3; row++) for (let i = 0; i < w / 6 - 1; i++) px(g, x + 4 + i * 6, y + 4 + row * 14, 4, 11, cols[(i + row * 2) % cols.length]);
  }
  function board(g, x, y, w, color) { px(g, x, y, w, 30, "#FFFFFF"); px(g, x, y + 28, w, 3, "#8E86A0"); px(g, x + 6, y + 6, w * 0.5, 3, color); px(g, x + 6, y + 13, w * 0.7, 3, "#C9C1D6"); px(g, x + 6, y + 20, w * 0.35, 3, "#C9C1D6"); }

  function deco(g, id, r, model) {
    const X = r.x * T, Y = r.y * T;
    if (["marketing", "comercial", "ventas", "desarrollo", "finanzas", "inteligencia", "operaciones", "clientes"].includes(id)) {
      const col = (model.areas.find((a) => a.id === id) || {}).color || "#500868";
      board(g, X + (r.w - (r.w > 16 ? 6 : 4)) * T, Y + 2, 3 * T, col);
      plant(g, X + T / 2 + 2, Y + (r.h - 2) * T);
      plant(g, X + (r.w - 2) * T, Y + (r.h - 2) * T);
      if (id === "marketing") { // pantalla de métricas
        px(g, X + (r.w - 10) * T, Y + 2, 3 * T, 30, "#170A21");
        [12, 20, 8, 26, 16].forEach((h, i) => px(g, X + (r.w - 10) * T + 8 + i * 12, Y + 28 - h, 8, h, i % 2 ? "#D9B7F2" : "#E56B8F"));
      }
      if (id === "desarrollo") for (let i = 0; i < 3; i++) { px(g, X + (r.w - 11 + i) * T + 4, Y + 4, 16, 26, "#2A2F45"); px(g, X + (r.w - 11 + i) * T + 7, Y + 8, 10, 3, "#7AD19B"); px(g, X + (r.w - 11 + i) * T + 7, Y + 14, 10, 3, "#5BA8E5"); }
      if (id === "finanzas") { px(g, X + (r.w - 9) * T, Y + 4, 2 * T, 26, "#8E86A0"); px(g, X + (r.w - 9) * T + 4, Y + 8, 2 * T - 8, 3, "#D6CEE3"); px(g, X + (r.w - 9) * T + 4, Y + 18, 2 * T - 8, 3, "#D6CEE3"); }
    }
    if (id === "cerebro") {
      for (let i = 0; i < 4; i++) shelf(g, X + T + i * 3 * T, Y + T + 2, 2 * T + 12);
      // mesa holográfica con grafo
      const cx = X + 7 * T, cy = Y + 6 * T;
      px(g, cx - 40, cy + 10, 80, 14, "#2A1638"); px(g, cx - 36, cy + 6, 72, 6, "#3A2050");
      const nodes = [[-26, -14], [-8, -26], [12, -18], [26, -6], [0, -6], [-18, 0], [16, 2]];
      g.strokeStyle = "rgba(217,183,242,.7)"; g.lineWidth = 1;
      nodes.forEach(([a, b], i) => nodes.slice(i + 1, i + 3).forEach(([c2, d]) => { g.beginPath(); g.moveTo(cx + a, cy + b); g.lineTo(cx + c2, cy + d); g.stroke(); }));
      nodes.forEach(([a, b]) => px(g, cx + a - 2, cy + b - 2, 5, 5, "#F4ECFA"));
    }
    if (id === "direccion") {
      px(g, X + 3 * T, Y + 3 * T, 10 * T, 5 * T, "#500868"); px(g, X + 3 * T + 6, Y + 3 * T + 6, 10 * T - 12, 5 * T - 12, "#5E1179"); // alfombra
      plant(g, X + T, Y + 2 * T); plant(g, X + (r.w - 2) * T, Y + 2 * T);
      px(g, X + 6 * T, Y + 1 * T + 4, 4 * T, 20, "#D9B7F2"); g.font = `700 12px ${FONT}`; g.fillStyle = "#170A21"; g.fillText("ZOLUTIONS AI", X + 6 * T + 10, Y + T + 14);
    }
    if (id === "descanso") {
      // sofás y mesa de café
      for (let i = 0; i < 2; i++) {
        const sx = X + (2 + i * 6) * T, sy = Y + 5 * T;
        px(g, sx, sy, 4 * T, 16, "#B04FCF"); px(g, sx, sy + 16, 4 * T, 22, "#9638B4"); px(g, sx - 6, sy + 6, 8, 32, "#7E2C98"); px(g, sx + 4 * T - 2, sy + 6, 8, 32, "#7E2C98");
      }
      px(g, X + 5 * T, Y + 2 * T + 8, 3 * T, 22, "#9A5B2E"); px(g, X + 5 * T + 10, Y + 2 * T + 2, 10, 8, "#FFFFFF"); px(g, X + 7 * T, Y + 2 * T + 2, 10, 8, "#FFFFFF");
      px(g, X + (r.w - 3) * T, Y + T + 6, 26, 40, "#4A4E5C"); px(g, X + (r.w - 3) * T + 6, Y + T + 14, 14, 8, "#E56B8F"); // cafetera
      plant(g, X + T, Y + (r.h - 2) * T);
    }
  }

  function desk(g, x, y, screen, empty, t) {
    // escritorio de 2 baldosas, monitor y silla
    px(g, x, y, 2 * T, 10, "#E9E3F0"); px(g, x, y + 10, 2 * T, 12, "#B9AFC8"); px(g, x + 2, y + 22, 4, 8, "#8E86A0"); px(g, x + 2 * T - 6, y + 22, 4, 8, "#8E86A0");
    px(g, x + 26, y - 16, 20, 15, "#2A2F45");
    let sc = empty ? "#3A3F55" : screen;
    if (!empty && screen === "#9BE7B4") sc = (Math.floor(t / 400) % 2) ? "#9BE7B4" : "#7FD9A0";
    px(g, x + 28, y - 14, 16, 11, sc); px(g, x + 34, y - 1, 4, 2, "#2A2F45");
    if (!empty && screen === "#9BE7B4") { px(g, x + 30, y - 12, 8, 2, "#2A6B45"); px(g, x + 30, y - 8, 10, 2, "#2A6B45"); }
  }

  function hiringSign(g, x, y) {
    px(g, x + 14, y - 8, 3, 14, "#8E86A0"); px(g, x - 2, y - 34, 36, 26, "#F2C14E"); px(g, x - 2, y - 10, 36, 3, "#B7791F");
    g.font = `700 11px ${FONT}`; g.fillStyle = "#5A3A00"; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText("SE", x + 16, y - 27); g.fillText("BUSCA", x + 16, y - 16); g.textAlign = "left";
  }

  // ---------- sprites ----------
  function sprite(g, a, x, y, t) {
    // x,y = pies (centro inferior). Arte de 12x16 pixeles, P=2.
    const s = a.look, ox = -12, oy = -32;
    g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(SC, SC);
    const walking = a.moving, f = Math.floor(t / 160) % 2;
    const back = a.facing === "up";
    px(g, ox + 2, oy + 30, 20, 3, "rgba(23,10,33,.18)"); // sombra
    // piernas
    const l1 = walking && f ? 2 : 0, l2 = walking && !f ? 2 : 0;
    px(g, ox + 6, oy + 24 - l1, 5, 7 + l1, s.pants); px(g, ox + 13, oy + 24 - l2, 5, 7 + l2, s.pants);
    px(g, ox + 6, oy + 30, 5, 2, "#170A21"); px(g, ox + 13, oy + 30, 5, 2, "#170A21");
    // cuerpo
    px(g, ox + 4, oy + 15, 16, 10, s.shirt); px(g, ox + 4, oy + 15, 16, 2, shade(s.shirt, 1.15));
    // brazos
    const typing = a.mode === "work" && !walking;
    const arm = typing ? (Math.floor(t / 140) % 2 ? 1 : -1) : walking ? (f ? 2 : -2) : 0;
    px(g, ox + 1, oy + 16 + arm, 4, 8, s.shirt); px(g, ox + 19, oy + 16 - arm, 4, 8, s.shirt);
    px(g, ox + 1, oy + 23 + arm, 4, 3, s.skin); px(g, ox + 19, oy + 23 - arm, 4, 3, s.skin);
    // cabeza
    px(g, ox + 4, oy + 3, 16, 13, s.skin);
    px(g, ox + 3, oy + 1, 18, 5, s.hair); px(g, ox + 3, oy + 1, 3, 10, s.hair); px(g, ox + 18, oy + 1, 3, 10, s.hair);
    if (back) px(g, ox + 4, oy + 3, 16, 11, s.hair);
    else if (a.mode === "sleep") { px(g, ox + 7, oy + 10, 4, 1, "#170A21"); px(g, ox + 13, oy + 10, 4, 1, "#170A21"); }
    else {
      const blink = Math.floor((t + a.seed * 997) / 120) % 40 === 0;
      px(g, ox + 8, oy + 8, 2, blink ? 1 : 3, "#170A21"); px(g, ox + 14, oy + 8, 2, blink ? 1 : 3, "#170A21");
      px(g, ox + 10, oy + 13, 4, 1, shade(s.skin, 0.75));
    }
    if (s.acc === "glasses" && !back && a.mode !== "sleep") { px(g, ox + 6, oy + 7, 6, 1, "#170A21"); px(g, ox + 12, oy + 7, 6, 1, "#170A21"); }
    if (s.acc === "cap") { px(g, ox + 2, oy, 20, 4, s.shirt); px(g, ox + (back ? 2 : 12), oy + 3, 10, 2, shade(s.shirt, 0.7)); }
    g.restore();
  }

  function bubble(g, a, x, y, t) {
    const by = y - 62; x += 10;
    if (a.mode === "sleep") {
      const k = (t / 900 + a.seed) % 1;
      g.font = `700 ${11 + k * 5}px ${FONT}`; g.fillStyle = `rgba(80,8,104,${1 - k})`; g.fillText("z", x + 10 + k * 8, by - k * 14 + 8);
      g.font = `700 10px ${FONT}`; g.fillStyle = "rgba(80,8,104,.6)"; g.fillText("z", x + 6, by + 10);
    } else if (a.mode === "work" && !a.moving) {
      px(g, x + 6, by - 4, 26, 14, "#FFFFFF"); px(g, x + 6, by + 10, 26, 2, "#D6CEE3");
      for (let i = 0; i < 3; i++) px(g, x + 10 + i * 7, by + 1, 4, 4, Math.floor(t / 250) % 3 === i ? "#500868" : "#D9B7F2");
    } else if (a.badge === "ok" && !a.moving) {
      px(g, x + 6, by - 4, 16, 14, "#EAF7EF"); px(g, x + 9, by + 2, 3, 3, "#1E8E4E"); px(g, x + 12, by + 4, 3, 3, "#1E8E4E"); px(g, x + 15, by - 1, 3, 6, "#1E8E4E");
    } else if (a.badge === "chat" && !a.moving) {
      px(g, x + 6, by - 4, 26, 14, "#F4ECFA"); g.font = `700 9px ${FONT}`; g.fillStyle = "#500868"; g.fillText("chat", x + 9, by + 3);
    }
  }

  function tag(g, a, x, y, sel) {
    // etiqueta flotante: nombre + dato real
    const top = y - 84;
    g.font = `700 14px ${FONT}`;
    const w1 = g.measureText(a.short).width;
    g.font = `600 12px ${FONT}`;
    const w2 = a.metric ? g.measureText(a.metric).width : 0;
    const w = Math.max(w1, w2) + 22, h = a.metric ? 36 : 21, lx = Math.round(x - w / 2);
    g.fillStyle = sel ? "rgba(80,8,104,.95)" : "rgba(23,10,33,.82)"; g.fillRect(lx, top - h + 18, w, h);
    px(g, lx, top - h + 18, 3, h, a.dot);
    g.textBaseline = "middle"; g.font = `700 14px ${FONT}`; g.fillStyle = "#FFFFFF"; g.fillText(a.short, lx + 9, top - h + 29);
    if (a.metric) { g.font = `600 12px ${FONT}`; g.fillStyle = "#D9B7F2"; g.fillText(a.metric, lx + 9, top - h + 45); }
  }

  // ---------- movimiento ----------
  const tile = (tx, ty) => ({ x: tx * T + T / 2, y: ty * T + T / 2 });
  function routeToRest(a) {
    const r = ROOMS[a.room], d = ROOMS.descanso, pts = [];
    const fromTop = r.y < 12, fromBottom = r.y > 22 && r.y < 35, fromLast = r.y >= 35;
    const dx = doorX(r) + 1;
    if (fromLast) { pts.push({ x: dx * T, y: r.y * T + 12 }, { x: dx * T, y: 34 * T + 12 }, { x: 24 * T, y: 34 * T + 12 }, { x: 24 * T, y: 22 * T + 12 }, { x: (doorX(d) + 1) * T, y: 22 * T + 12 }); }
    else if (fromTop) { pts.push({ x: dx * T, y: (r.y + r.h - 1) * T + 12 }, { x: dx * T, y: 12 * T + 12 }, { x: (doorX(d) + 1) * T, y: 12 * T + 12 }); }
    else if (fromBottom) { pts.push({ x: dx * T, y: r.y * T + 12 }, { x: dx * T, y: 22 * T + 12 }, { x: (doorX(d) + 1) * T, y: 22 * T + 12 }); }
    else if (a.room !== "descanso") { pts.push({ x: dx * T, y: (r.y + r.h - 1) * T + 12 }, { x: dx * T, y: 22 * T + 12 }, { x: (doorX(d) + 1) * T, y: 22 * T + 12 }); }
    pts.push(a.rest);
    return pts;
  }

  function step(a, dt) {
    if (!a.path.length) { a.moving = false; return; }
    const tgt = a.path[0], sp = 70 * dt; // px por segundo
    const dx = tgt.x - a.x, dy = tgt.y - a.y;
    a.moving = true;
    if (Math.abs(dx) > 1) { a.x += Math.sign(dx) * Math.min(sp, Math.abs(dx)); a.facing = "side"; }
    else if (Math.abs(dy) > 1) { a.y += Math.sign(dy) * Math.min(sp, Math.abs(dy)); a.facing = dy < 0 ? "up" : "down"; }
    else { a.x = tgt.x; a.y = tgt.y; a.path.shift(); if (!a.path.length) { a.moving = false; a.facing = "down"; } }
  }

  function think(a, now) {
    if (a.path.length || now < a.nextThink) return;
    a.nextThink = now + 6000 + Math.random() * 9000;
    if (a.mode === "sleep") return;
    const r = ROOMS[a.room];
    if (a.wander) {
      // pequeña vuelta por la sala (decorativa) y regreso al puesto
      const tx = r.x + 2 + Math.floor(Math.random() * (r.w - 4)), ty = r.y + r.h - 3;
      a.path = [{ x: a.x, y: a.y + 14 }, tile(tx, ty), { x: a.home.x, y: a.home.y + 14 }, a.home];
    }
  }

  // ---------- montaje ----------
  function mount(canvas, model, onPick) {
    stop();
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const staticLayer = drawStatic(model);
    const desks = [], agents = [];

    model.agents.forEach((m, i) => {
      const r = ROOMS[m.room];
      let hx, hy;
      if (m.slot != null) {
        const cols = Math.floor((r.w - 1) / 5), c = m.slot % cols, row = Math.floor(m.slot / cols);
        const deskX = (r.x + 2 + c * 5) * T, deskY = (r.y + 5 + row * 4) * T;
        desks.push({ x: deskX, y: deskY, id: m.id, empty: m.planned, screen: m.mode === "work" ? "#9BE7B4" : m.mode === "sleep" ? "#3A3F55" : "#CFC6DA" });
        hx = deskX + T - 8; hy = deskY - 2;
      } else { hx = m.pos[0] * T; hy = m.pos[1] * T; }
      if (m.planned) return;
      const a = {
        ...m, seed: i * 0.37, x: hx, y: hy, home: { x: hx, y: hy }, path: [], moving: false, facing: "down",
        nextThink: performance.now() + 2000 + Math.random() * 6000,
        rest: { x: (ROOMS.descanso.x + 3 + (i % 3) * 3) * T, y: (ROOMS.descanso.y + 6) * T + 4 },
      };
      if (a.mode === "sleep") a.path = routeToRest(a).slice(); // caminan al descanso al abrir
      if (a.mode === "roam") a.wander = true;
      agents.push(a);
    });

    let last = performance.now(), hover = null;
    const pick = (ev) => {
      const b = canvas.getBoundingClientRect(), sx = W / b.width;
      const x = (ev.clientX - b.left) * sx, y = (ev.clientY - b.top) * (H / b.height);
      for (const a of agents) if (Math.abs(x - a.x) < 18 && y < a.y + 4 && y > a.y - 52) return a.id;
      for (const d of desks) if (x > d.x - 4 && x < d.x + 2 * T + 4 && y > d.y - 30 && y < d.y + 30) return d.id;
      return null;
    };
    canvas.onmousemove = (e) => { hover = pick(e); canvas.style.cursor = hover ? "pointer" : "default"; };
    canvas.onmouseleave = () => (hover = null);
    canvas.onclick = (e) => onPick(pick(e));

    function frame(now) {
      if (!canvas.isConnected) return stop();
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.drawImage(staticLayer, 0, 0);
      agents.forEach((a) => { think(a, now); step(a, dt); });
      // escritorios y personas ordenados por profundidad
      const items = [...desks.map((d) => ({ y: d.y + 6, draw: () => { desk(ctx, d.x, d.y, d.screen, d.empty, now); if (d.empty) hiringSign(ctx, d.x, d.y); } })),
        ...agents.map((a) => ({ y: a.y, draw: () => sprite(ctx, a, a.x, a.y, now) }))];
      items.sort((p, q) => p.y - q.y).forEach((it) => it.draw());
      agents.forEach((a) => { bubble(ctx, a, a.x, a.y, now); });
      agents.forEach((a) => tag(ctx, a, a.x, a.y, a.id === state.sel || a.id === hover));
      desks.filter((d) => d.empty && (d.id === state.sel || d.id === hover)).forEach((d) => {
        const m = model.agents.find((x) => x.id === d.id);
        tag(ctx, { short: m.short, metric: "Por contratar", dot: "#F2C14E" }, d.x + T, d.y + 10, true);
      });
      state.raf = requestAnimationFrame(frame);
    }
    state = { raf: requestAnimationFrame(frame), sel: model.sel };
  }
  function stop() { if (state && state.raf) cancelAnimationFrame(state.raf); }
  function select(id) { if (state) state.sel = id; }

  window.OficinaPixel = { mount, select, ROOMS, COLS, ROWS };
})();
