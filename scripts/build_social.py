"""Genera dashboard/data/metrics.json y posts.json (publicados) desde datos de Windsor.ai.
Uso: python3 scripts/build_social.py <carpeta_raw> <fecha_corte YYYY-MM-DD>
Raw: li_daily.json [fecha,impresiones,interacciones,clics,nuevos_seguidores], ig_daily_full.json [fecha,vistas,interacciones],
ig_posts.json [timestamp_utc,titulo,url,alcance,vistas,interacciones], li_posts.json [fecha,titulo,impresiones,interacciones,tasa_pct],
snapshot.json {instagram:{seguidores,publicaciones},linkedin:{seguidores}}"""
import json, sys, datetime as dt, os
raw, corte = sys.argv[1], sys.argv[2]
L = lambda f: json.load(open(os.path.join(raw, f)))
def monday(d): d = dt.date.fromisoformat(d); return (d - dt.timedelta(days=d.weekday())).isoformat()
weeks = {}
for f, imp, inter, cl, nf in L("li_daily.json"):
    w = weeks.setdefault(monday(f), {"semana": monday(f), "linkedin": {"impresiones": 0, "interacciones": 0, "clics": 0, "nuevos_seguidores": 0}, "instagram": {"vistas": 0, "interacciones": 0}, "dias": set()})
    w["linkedin"]["impresiones"] += imp; w["linkedin"]["interacciones"] += inter; w["linkedin"]["clics"] += cl; w["linkedin"]["nuevos_seguidores"] += nf; w["dias"].add(f)
for f, v, inter in L("ig_daily_full.json"):
    w = weeks.setdefault(monday(f), {"semana": monday(f), "linkedin": {"impresiones": 0, "interacciones": 0, "clics": 0, "nuevos_seguidores": 0}, "instagram": {"vistas": 0, "interacciones": 0}, "dias": set()})
    w["instagram"]["vistas"] += v; w["instagram"]["interacciones"] += inter; w["dias"].add(f)
semanas = []
for k in sorted(weeks):
    w = weeks[k]; w["dias_con_datos"] = len(w.pop("dias")); semanas.append(w)
CL = dt.timedelta(hours=-3)  # Chile (verano, UTC-3)
posts, top = [], []
for ts, t, url, reach, views, eng in L("ig_posts.json"):
    loc = dt.datetime.fromisoformat(ts) + CL
    posts.append({"fecha": loc.date().isoformat(), "hora": loc.strftime("%H:%M"), "red": "instagram", "formato": "Reel", "titulo": t, "estado": "publicado", "pilar": "", "url": url})
    top.append({"red": "instagram", "titulo": t, "fecha": loc.date().isoformat(), "alcance": reach, "vistas": views, "interacciones": eng, "url": url})
for f, t, imp, eng, rate, fmt in L("li_posts.json"):
    posts.append({"fecha": f, "hora": "", "red": "linkedin", "formato": fmt, "titulo": t, "estado": "publicado", "pilar": "", "url": ""})
    top.append({"red": "linkedin", "titulo": t, "fecha": f, "alcance": imp, "vistas": None, "interacciones": eng, "url": ""})
snap = L("snapshot.json"); snap["fecha"] = corte
fuente = "Datos reales vía Windsor.ai (Instagram @zolutions.ai y página LinkedIn Zolutions AI). Actualizado " + corte + ". Historial limitado a 30 días (plan de prueba de Windsor)."
json.dump({"_nota": fuente, "actualizado": corte, "actual": snap, "semanas": semanas, "top_posts": top}, open("dashboard/data/metrics.json", "w"), ensure_ascii=False, indent=1)
p = json.load(open("dashboard/data/posts.json")); keep = [x for x in p["posts"] if x["estado"] != "publicado"]
p["posts"] = sorted(keep + posts, key=lambda x: (x["fecha"], x["hora"])); json.dump(p, open("dashboard/data/posts.json", "w"), ensure_ascii=False, indent=1)
print(len(semanas), "semanas;", len(posts), "publicaciones")
