#!/usr/bin/env python3
"""Estudio viral diario: califica reels del nicho contra el promedio de su propio creador.

Uso:
  python3 scripts/estudio_viral.py estudio-viral/datos/AAAA-MM-DD.csv

Entrada: CSV con columnas shortcode,cuenta,vistas,likes,comentarios,fecha,duracion_s
         (fecha en ISO UTC). Opcional: columna "gancho" (primera línea del copy).
Salida:
  - estudio-viral/informes/AAAA-MM-DD.json  (ranking completo del día)
  - dashboard/data/viral.json                (lo que muestra el panel)

Reglas (ver estudio-viral/README.md):
  - Línea base de cada cuenta = mediana de vistas de sus reels en la muestra.
  - Multiplicador = vistas del reel / línea base de su cuenta.
  - Viral  >= 3x · Destacado >= 1.5x · Normal < 1.5x.
  - Solo se rankean reels de los últimos VENTANA_DIAS días y con >= 24 h publicados
    (antes de eso las vistas aún no se estabilizan); los de < 24 h van a "en observación".
"""
import csv
import json
import os
import statistics
import sys
from datetime import datetime, timezone

VENTANA_DIAS = 30
MIN_REELS_BASE = 5
UMBRAL_VIRAL = 3.0
UMBRAL_DESTACADO = 1.5
CUENTA_PROPIA = "zolutions.ai"
DURACION_MAX = 600  # descarta transmisiones largas (no son reels)
MIN_VISTAS = 1000  # bajo esto el multiplicador es ruido (cuentas muy chicas)

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leer(ruta):
    with open(ruta, newline="", encoding="utf-8") as f:
        filas = list(csv.DictReader(f))
    reels = []
    for r in filas:
        dur = float(r["duracion_s"] or 0)
        if dur > DURACION_MAX:
            continue
        reels.append({
            "shortcode": r["shortcode"],
            "cuenta": r["cuenta"],
            "vistas": int(r["vistas"] or 0),
            "likes": int(r["likes"] or 0),
            "comentarios": int(r["comentarios"] or 0),
            "fecha": r["fecha"],
            "duracion_s": round(dur, 1),
            "gancho": (r.get("gancho") or "").strip(),
            "url": f"https://www.instagram.com/reel/{r['shortcode']}/",
        })
    return reels


def main(ruta):
    dia = os.path.splitext(os.path.basename(ruta))[0]
    corte = datetime.fromisoformat(dia + "T23:59:59+00:00")
    reels = leer(ruta)

    por_cuenta = {}
    for r in reels:
        por_cuenta.setdefault(r["cuenta"], []).append(r)

    cuentas = []
    for cuenta, lista in por_cuenta.items():
        vistas = [x["vistas"] for x in lista]
        base = statistics.median(vistas) if len(vistas) >= MIN_REELS_BASE else None
        recientes = [x for x in lista if (corte - datetime.fromisoformat(x["fecha"].replace("Z", "+00:00"))).days < VENTANA_DIAS]
        cuentas.append({
            "cuenta": cuenta,
            "reels_muestra": len(lista),
            "reels_30d": len(recientes),
            "mediana_vistas": round(base) if base else None,
            "max_vistas": max(vistas),
            "duracion_mediana_s": round(statistics.median([x["duracion_s"] for x in lista]), 1),
            "propia": cuenta == CUENTA_PROPIA,
        })
        for x in lista:
            edad_h = (corte - datetime.fromisoformat(x["fecha"].replace("Z", "+00:00"))).total_seconds() / 3600
            x["edad_h"] = round(edad_h)
            x["multiplicador"] = round(x["vistas"] / base, 1) if base else None
            x["interaccion_pct"] = round(100 * (x["likes"] + x["comentarios"]) / x["vistas"], 1) if x["vistas"] else 0
            x["comentarios_por_mil"] = round(1000 * x["comentarios"] / x["vistas"], 1) if x["vistas"] else 0
            m = x["multiplicador"] or 0
            x["nivel"] = "viral" if m >= UMBRAL_VIRAL else "destacado" if m >= UMBRAL_DESTACADO else "normal"

    en_ventana = [r for r in reels if r["multiplicador"] is not None and r["edad_h"] < VENTANA_DIAS * 24]
    ranking = sorted([r for r in en_ventana if r["edad_h"] >= 24 and r["cuenta"] != CUENTA_PROPIA and r["vistas"] >= MIN_VISTAS],
                     key=lambda r: r["multiplicador"], reverse=True)
    observacion = sorted([r for r in en_ventana if r["edad_h"] < 24 and r["cuenta"] != CUENTA_PROPIA and r["vistas"] >= MIN_VISTAS],
                         key=lambda r: r["multiplicador"], reverse=True)
    propios = sorted([r for r in reels if r["cuenta"] == CUENTA_PROPIA and r["edad_h"] < VENTANA_DIAS * 24],
                     key=lambda r: r["fecha"], reverse=True)

    resumen = {
        "fecha": dia,
        "generado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "fuente": "Apify · apify/instagram-reel-scraper",
        "reglas": {"ventana_dias": VENTANA_DIAS, "min_vistas": MIN_VISTAS, "viral_x": UMBRAL_VIRAL, "destacado_x": UMBRAL_DESTACADO},
        "reels_analizados": len(reels),
        "cuentas": sorted(cuentas, key=lambda c: (c["mediana_vistas"] or 0), reverse=True),
        "virales": [r for r in ranking if r["nivel"] == "viral"],
        "destacados": [r for r in ranking if r["nivel"] == "destacado"][:15],
        "en_observacion": observacion[:10],
        "propios": propios,
    }

    os.makedirs(os.path.join(RAIZ, "estudio-viral", "informes"), exist_ok=True)
    with open(os.path.join(RAIZ, "estudio-viral", "informes", f"{dia}.json"), "w", encoding="utf-8") as f:
        json.dump(resumen, f, ensure_ascii=False, indent=1)

    # Para el panel: se conservan las fichas/ideas escritas a mano en el viral.json anterior
    panel_ruta = os.path.join(RAIZ, "dashboard", "data", "viral.json")
    previo = {}
    if os.path.exists(panel_ruta):
        with open(panel_ruta, encoding="utf-8") as f:
            previo = json.load(f)
    panel = dict(resumen)
    panel["analisis"] = previo.get("analisis", []) if previo.get("fecha") == dia else []
    panel["ideas"] = previo.get("ideas", []) if previo.get("fecha") == dia else []
    with open(panel_ruta, "w", encoding="utf-8") as f:
        json.dump(panel, f, ensure_ascii=False, indent=1)

    print(f"{dia}: {len(reels)} reels · {len(resumen['virales'])} virales · {len(resumen['destacados'])} destacados")
    for r in resumen["virales"][:10]:
        print(f"  {r['multiplicador']:>5}x  @{r['cuenta']:<20} {r['vistas']:>8} vistas  {r['url']}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
