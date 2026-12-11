#!/usr/bin/env python3
"""Arma el calendario de publicación de un lote y prepara los medios para Instagram.

Uso: python3 fabrica/programar.py lotes/lote-01 <carpeta-del-sitio> [--inicio 2026-12-01] [--hora-feed 19:30]
Escribe:
  <sitio>/src/data/ig-calendario.json   calendario (lo lee la función ig-publicar)
  <sitio>/public/ig/<lote>/...           videos con audio (final.mp4), portadas y láminas en JPEG

Horas (Chile): reel normal 13:00, carrusel 19:00 y reels de prueba 09:00, 17:30 y 21:00.
Los reels de prueba se muestran solo a quienes no te siguen; las horas no importan tanto, pero se separan.
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

SLOT_FEED, SLOT_CARRUSEL, SLOTS_PRUEBA = '13:00', '19:00', ['09:00', '17:30', '21:00']
ZONA = 'America/Santiago'


def sh(*a):
    subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def jpg(src, dst):
    sh('ffmpeg', '-y', '-i', str(src), '-q:v', '3', '-pix_fmt', 'yuvj420p', str(dst))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    inicio = sys.argv[sys.argv.index('--inicio') + 1] if '--inicio' in sys.argv else '2026-12-01'
    hora_feed = sys.argv[sys.argv.index('--hora-feed') + 1] if '--hora-feed' in sys.argv else SLOT_FEED
    args = [a for a in args if a not in (inicio, hora_feed)]
    lote_dir, sitio = Path(args[0]).resolve(), Path(args[1]).resolve()
    raiz = lote_dir.parent.parent
    lote = lote_dir.name
    data = json.loads((lote_dir / 'guiones.json').read_text())
    salida = sitio / 'public' / 'ig' / lote
    if salida.exists(): shutil.rmtree(salida)
    salida.mkdir(parents=True)

    # Textos de las piezas de la semana 1.
    s1 = (raiz / 'semana-1' / 'textos.md').read_text()
    s1_textos = re.findall(r'\*\*Texto de la publicación:\*\*\s*```\n(.*?)\n```', s1, re.S)
    EXIST = {
        'Reel ARRIENDO': dict(formato='reel', carpeta='semana-1/01-arriendo', clave='s1-arriendo', titulo='Reel ARRIENDO', texto=0),
        'Carrusel DIVIDENDO': dict(formato='carrusel', carpeta='semana-1/02-dividendo', clave='s1-dividendo', titulo='Carrusel DIVIDENDO', texto=1),
        'Reel VISITA': dict(formato='reel', carpeta='semana-1/03-visita', clave='s1-visita', titulo='Reel VISITA', texto=2),
    }

    items = []
    ruta = lambda n: f'ig/{lote}/{n}'

    for x in data['lote']['existentes']:
        e = EXIST[x['nombre']]
        base = {'id': f"{lote}/{e['clave']}", 'lote': lote, 'dia': x['dia'], 'tipo': 'feed', 'titulo': e['titulo'], 'caption': s1_textos[e['texto']]}
        if e['formato'] == 'reel':
            d = raiz / e['carpeta']
            shutil.copy(d / 'final.mp4', salida / f"{e['clave']}.mp4")
            jpg(d / 'portada.png', salida / f"{e['clave']}.jpg")
            items.append({**base, 'formato': 'reel', 'hora': SLOT_FEED, 'video': ruta(f"{e['clave']}.mp4"), 'portada': ruta(f"{e['clave']}.jpg")})
        else:
            d = raiz / e['carpeta']; imgs = []
            for i in range(1, 8):
                jpg(d / f'0{i}.png', salida / f"{e['clave']}-{i}.jpg"); imgs.append(ruta(f"{e['clave']}-{i}.jpg"))
            items.append({**base, 'formato': 'carrusel', 'hora': SLOT_CARRUSEL, 'imagenes': imgs})

    por_dia = {}
    for r in data['reels']:
        d = lote_dir / f"{r['id']}-{r['slug']}"
        shutil.copy(d / 'final.mp4', salida / f"{r['id']}.mp4")
        jpg(d / 'portada.png', salida / f"{r['id']}.jpg")
        if r['tipo'] == 'feed': hora = hora_feed
        else:
            k = por_dia.get(r['dia'], 0); por_dia[r['dia']] = k + 1
            if k >= len(SLOTS_PRUEBA): raise SystemExit(f"El día {r['dia']} tiene más de {len(SLOTS_PRUEBA)} reels de prueba")
            hora = SLOTS_PRUEBA[k]
        items.append({'id': f"{lote}/{r['id']}", 'lote': lote, 'dia': r['dia'], 'hora': hora, 'tipo': r['tipo'], 'formato': 'reel',
                      'titulo': r['gancho'].replace('*', ''), 'caption': r['texto'],
                      'video': ruta(f"{r['id']}.mp4"), 'portada': ruta(f"{r['id']}.jpg")})

    items.sort(key=lambda i: (i['dia'], i['hora']))
    for i in items:
        for f in ([i['video'], i['portada']] if i['formato'] == 'reel' else i['imagenes']):
            if not (sitio / 'public' / f).exists(): raise SystemExit(f'Falta el medio {f}')
        if len(i['caption']) > 2200: raise SystemExit(f"El texto de {i['id']} supera los 2.200 caracteres de Instagram")

    ruta_cal = sitio / 'src' / 'data' / 'ig-calendario.json'
    cal = json.loads(ruta_cal.read_text()) if ruta_cal.exists() else {'zona': ZONA, 'graduacion': 'SS_PERFORMANCE', 'lotes': {}, 'items': []}
    cal['items'] = [i for i in cal['items'] if i['lote'] != lote] + items
    cal['lotes'][lote] = {'inicio': inicio}
    ruta_cal.write_text(json.dumps(cal, ensure_ascii=False, indent=1) + '\n')

    mb = sum(f.stat().st_size for f in salida.iterdir()) / 1e6
    print(f'{len(items)} publicaciones programadas ({lote}, desde {inicio}); medios: {len(list(salida.iterdir()))} archivos, {mb:.0f} MB')
    for i in items:
        print(f"  día {i['dia']} {i['hora']}  {i['tipo']:7} {i['formato']:8} {i['titulo'][:58]}")


main()
