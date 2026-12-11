// Datos en vivo para el panel: consulta Windsor.ai (Instagram, LinkedIn, Meta Ads) cada vez que se abre el panel.
// Requiere la variable de entorno WINDSOR_API_KEY en Netlify. Sin ella responde 503 y el panel usa los datos guardados.
const IG_ACCOUNT = "17841478834927788"; // @zolutions.ai
const LI_ACCOUNT = "106159308";         // Zolutions AI (página)
const TZ_OFFSET_H = -3;                 // Chile (verano)

async function windsor(key, connector, fields, extra = {}) {
  const u = new URL(`https://connectors.windsor.ai/${connector}`);
  u.searchParams.set("api_key", key);
  u.searchParams.set("fields", fields.join(","));
  for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${connector}: HTTP ${r.status}`);
  const j = await r.json();
  return Array.isArray(j) ? j : j.data || [];
}
const onlyAcc = (rows, id) => rows.filter((r) => !r.account_id || String(r.account_id) === id);
const local = (ts) => new Date(new Date(String(ts).replace(/\+0000$/, "Z")).getTime() + TZ_OFFSET_H * 3600e3);
const isoDay = (d) => d.toISOString().slice(0, 10);
const monday = (s) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return isoDay(d); };
const firstLine = (t, n = 90) => { const l = String(t || "").split("\n").find((x) => x.trim()) || ""; return l.length > n ? l.slice(0, n - 1) + "…" : l; };

export default async () => {
  const key = process.env.WINDSOR_API_KEY;
  if (!key) return Response.json({ error: "WINDSOR_API_KEY no configurada" }, { status: 503 });
  const L30 = { date_preset: "last_30dT" };
  const settled = await Promise.allSettled([
    windsor(key, "instagram", ["account_id", "followers_count", "media_count"]),
    windsor(key, "instagram", ["account_id", "date", "views", "total_interactions"], L30),
    windsor(key, "instagram", ["account_id", "timestamp", "media_caption", "media_permalink", "media_reach", "media_views", "media_engagement"], L30),
    windsor(key, "linkedin_organic", ["account_id", "organization_follower_count"]),
    windsor(key, "linkedin_organic", ["account_id", "date", "account_analytics_impression_count", "account_analytics_total_engagements", "account_analytics_click_count", "followers_gain_organic", "followers_gain_paid"], L30),
    windsor(key, "linkedin_organic", ["account_id", "share_published_time", "share_text", "share_post_type", "share_impression_count", "share_total_engagements"], L30),
    windsor(key, "facebook", ["date", "spend", "impressions", "clicks"], L30),
  ]);
  const val = (i) => (settled[i].status === "fulfilled" ? settled[i].value : null);
  const errors = settled.map((s, i) => (s.status === "rejected" ? String(s.reason?.message || s.reason) : null)).filter(Boolean);
  const [igProf, igDaily, igMedia, liProf, liDaily, liShares, ads] = [0, 1, 2, 3, 4, 5, 6].map(val);
  if (!igProf && !liProf) return Response.json({ error: "Windsor no respondió", errors }, { status: 502 });

  const ig = onlyAcc(igProf || [], IG_ACCOUNT)[0] || {};
  const li = onlyAcc(liProf || [], LI_ACCOUNT)[0] || {};
  const weeks = {};
  const wk = (d) => (weeks[monday(d)] ||= { semana: monday(d), linkedin: { impresiones: 0, interacciones: 0, clics: 0, nuevos_seguidores: 0 }, instagram: { vistas: 0, interacciones: 0 }, _d: new Set() });
  for (const r of onlyAcc(liDaily || [], LI_ACCOUNT)) {
    const w = wk(r.date); w._d.add(r.date);
    w.linkedin.impresiones += +r.account_analytics_impression_count || 0;
    w.linkedin.interacciones += +r.account_analytics_total_engagements || 0;
    w.linkedin.clics += +r.account_analytics_click_count || 0;
    w.linkedin.nuevos_seguidores += (+r.followers_gain_organic || 0) + (+r.followers_gain_paid || 0);
  }
  for (const r of onlyAcc(igDaily || [], IG_ACCOUNT)) {
    const w = wk(r.date); w._d.add(r.date);
    w.instagram.vistas += +r.views || 0; w.instagram.interacciones += +r.total_interactions || 0;
  }
  const semanas = Object.keys(weeks).sort().map((k) => { const { _d, ...w } = weeks[k]; return { ...w, dias_con_datos: _d.size }; });

  const posts = [], top = [];
  for (const m of onlyAcc(igMedia || [], IG_ACCOUNT)) {
    const d = local(m.timestamp), t = firstLine(m.media_caption);
    posts.push({ fecha: isoDay(d), hora: d.toISOString().slice(11, 16), red: "instagram", formato: "Reel", titulo: t, estado: "publicado", pilar: "", url: m.media_permalink || "" });
    top.push({ red: "instagram", titulo: t, fecha: isoDay(d), alcance: +m.media_reach || 0, vistas: +m.media_views || 0, interacciones: +m.media_engagement || 0, url: m.media_permalink || "" });
  }
  for (const s of onlyAcc(liShares || [], LI_ACCOUNT)) {
    const f = String(s.share_published_time).slice(0, 10), t = firstLine(s.share_text);
    const fmt = { video: "Video", image: "Imagen", document: "Carrusel", multiImage: "Imágenes", article: "Artículo", text: "Texto", poll: "Encuesta" }[s.share_post_type] || "Post";
    posts.push({ fecha: f, hora: "", red: "linkedin", formato: fmt, titulo: t, estado: "publicado", pilar: "", url: "" });
    top.push({ red: "linkedin", titulo: t, fecha: f, alcance: +s.share_impression_count || 0, vistas: null, interacciones: +s.share_total_engagements || 0, url: "" });
  }
  const diario = (ads || []).filter((r) => +r.spend > 0 || +r.impressions > 0)
    .map((r) => ({ fecha: r.date, gasto: Math.round(+r.spend || 0), impresiones: +r.impressions || 0, clics: +r.clicks || 0 }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const now = new Date();
  return new Response(JSON.stringify({
    generado: now.toISOString(), errors,
    metrics: { _nota: "En vivo vía Windsor.ai", actualizado: isoDay(local(now)), actual: { instagram: { seguidores: +ig.followers_count || 0, publicaciones: +ig.media_count || 0 }, linkedin: { seguidores: +li.organization_follower_count || 0 } }, semanas, top_posts: top },
    posts, ads_diario: diario,
  }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "netlify-cdn-cache-control": "public, durable, s-maxage=600, stale-while-revalidate=3600" } });
};

export const config = { path: "/api/social" };
