#!/usr/bin/env python3
"""Arma la vista previa HTML de un lote (videos livianos + textos para copiar).

Uso: python3 fabrica/vista-previa.py lotes/lote-01 <carpeta-salida>
Escribe <salida>/<lote>.html y <salida>/media/<lote>/*.mp4|*.webp.
Las piezas existentes de la semana 1 se toman de <salida>/media (ya publicadas antes).
"""
import html, json, re, subprocess, sys
from pathlib import Path

lote_dir = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]).resolve()
root = lote_dir.parent.parent
name = lote_dir.name
data = json.loads((lote_dir / 'guiones.json').read_text())
lote, reels = data['lote'], data['reels']
media = out / 'media' / name
media.mkdir(parents=True, exist_ok=True)

def sh(*a):
    subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

for r in reels:
    d = lote_dir / f"{r['id']}-{r['slug']}"
    mp4, webp = media / f"{r['id']}.mp4", media / f"{r['id']}.webp"
    if not mp4.exists() or mp4.stat().st_mtime < (d / 'reel.mp4').stat().st_mtime:
        sh('ffmpeg', '-y', '-i', str(d / 'reel.mp4'), '-vf', 'scale=540:960', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30',
           '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', str(mp4))
    if not webp.exists() or webp.stat().st_mtime < (d / 'portada.png').stat().st_mtime:
        sh('ffmpeg', '-y', '-i', str(d / 'portada.png'), '-vf', 'scale=540:960', '-c:v', 'libwebp', '-quality', '80', str(webp))

# Textos de las piezas de la semana 1 (primer bloque de código tras "Texto de la publicación").
s1 = (root / 'semana-1' / 'textos.md').read_text()
s1_textos = re.findall(r'\*\*Texto de la publicación:\*\*\s*```\n(.*?)\n```', s1, re.S)

e = html.escape
RUBROS = {'inmobiliaria': 'Corredoras', 'dental': 'Clínicas dentales', 'salud': 'Centros médicos', 'automotriz': 'Automotriz',
          'retail': 'Tiendas online', 'restaurante': 'Restaurantes', 'educacion': 'Educación', 'gimnasio': 'Gimnasios',
          'estetica': 'Estética', 'servicios': 'Contadores y abogados', 'turismo': 'Hoteles', 'general': 'Todos los negocios'}
FORMATOS = {'chat': 'Chat', 'lista': 'Lista', 'antes-despues': 'Antes y después', 'cuenta': 'La cuenta'}

def card(kind, ident, titulo, meta, texto, video=None, poster=None, slides=None):
    badge = {'feed': ('Normal', 'b-feed'), 'prueba': ('Prueba', 'b-trial'), 'carrusel': ('Carrusel', 'b-feed')}[kind]
    if slides:
        vis = '<div class="slides" tabindex="0" aria-label="Láminas del carrusel">' + ''.join(
            f'<img src="{s}" alt="Lámina {i + 1} del carrusel" loading="lazy">' for i, s in enumerate(slides)) + '</div>'
    else:
        vis = f'<video src="{video}" poster="{poster}" controls muted playsinline preload="none"></video>'
    tid = f't-{ident}'
    return f'''<article class="card {kind}">
  <div class="vis">{vis}<span class="badge {badge[1]}">{badge[0]}</span></div>
  <div class="cbody">
    <div class="cid">{e(ident)} · {e(meta)}</div>
    <h3>{e(titulo)}</h3>
    <details><summary>Texto de la publicación</summary>
      <pre id="{tid}">{e(texto)}</pre>
      <button type="button" class="copy" data-target="{tid}">Copiar texto</button>
    </details>
  </div>
</article>'''

ex = {x['dia']: [] for x in lote['existentes']}
for x in lote['existentes']: ex[x['dia']].append(x)
EXIST = {
    'Reel ARRIENDO': dict(kind='feed', ident='S1', titulo='Publicas un depto y en 2 horas tienes 63 mensajes', meta='Corredoras · semana 1',
                          texto=s1_textos[0] if s1_textos else '', video='media/arriendo.mp4', poster='media/arriendo-portada.webp'),
    'Carrusel DIVIDENDO': dict(kind='carrusel', ident='S1', titulo='«¿Cuánto me queda el dividendo?»', meta='Corredoras · 7 láminas',
                               texto=s1_textos[1] if len(s1_textos) > 1 else '', slides=[f'media/dividendo-0{i}.webp' for i in range(1, 8)]),
    'Reel VISITA': dict(kind='feed', ident='S1', titulo='Sábado 11:00. Visita agendada. No llegó nadie.', meta='Corredoras · semana 1',
                        texto=s1_textos[2] if len(s1_textos) > 2 else '', video='media/visita.mp4', poster='media/visita-portada.webp'),
}

days_html = []
for i, dia in enumerate(lote['dias'], start=1):
    cards = []
    for x in ex.get(i, []):
        if x['tipo'] != 'carrusel': cards.append(card(**EXIST[x['nombre']]))
    for r in [r for r in reels if r['dia'] == i and r['tipo'] == 'feed']:
        cards.append(card('feed', r['id'], r['gancho'].replace('*', ''), f"{RUBROS[r['rubro']]} · {FORMATOS[r['formato']]}", r['texto'],
                          f"media/{name}/{r['id']}.mp4", f"media/{name}/{r['id']}.webp"))
    for x in ex.get(i, []):
        if x['tipo'] == 'carrusel': cards.append(card(**EXIST[x['nombre']]))
    for r in [r for r in reels if r['dia'] == i and r['tipo'] == 'prueba']:
        cards.append(card('prueba', r['id'], r['gancho'].replace('*', ''), f"{RUBROS[r['rubro']]} · {FORMATOS[r['formato']]}", r['texto'],
                          f"media/{name}/{r['id']}.mp4", f"media/{name}/{r['id']}.webp"))
    n_feed = sum(1 for x in ex.get(i, []) if x['tipo'] == 'feed') + sum(1 for r in reels if r['dia'] == i and r['tipo'] == 'feed')
    n_trial = sum(1 for r in reels if r['dia'] == i and r['tipo'] == 'prueba')
    extra = ' + 1 carrusel' if any(x['tipo'] == 'carrusel' for x in ex.get(i, [])) else ''
    days_html.append(f'''<section class="day" id="dia-{i}">
  <header class="dhead"><h2>{e(dia)}</h2><span class="dcount">{n_feed} normal{extra} · {n_trial} de prueba</span></header>
  <div class="row">{''.join(cards)}</div>
</section>''')

n_feed = sum(1 for r in reels if r['tipo'] == 'feed') + sum(1 for x in lote['existentes'] if x['tipo'] == 'feed')
n_trial = sum(1 for r in reels if r['tipo'] == 'prueba')
dm1 = '''¡Hola! Gracias por comentar. Así funciona un agente de IA de Zolutions:

1. Lo entrenamos con la información de tu negocio: precios, horarios y políticas.
2. Responde al instante en WhatsApp, Instagram y tu web, también de noche.
3. Agenda, cotiza o toma pedidos, según lo que necesites.
4. Cuando hace falta una persona, te pasa la conversación con un resumen.

Queda funcionando en unos 7 días.'''
dm2 = '¿De qué rubro es tu negocio y cuántos mensajes reciben al día, más o menos?'

page = f'''<title>Lote 1 Instagram</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap">
<style>
/* Layout: encabezado con reglas y respuestas, luego un bloque por día con sus reels en fila (dos columnas en celular). */
:root {{
  --bg: #F5F3F8; --surface: #FFFFFF; --ink: #16111C; --muted: #5E5869; --line: #E4DFEB;
  --accent: #6C1A8C; --accent-2: #0A7FB0; --chip: #F1EAF7; --trial: #0A6E96; --trial-bg: #DDF1F9; --feed-bg: #F0E2F7;
  --code: #F7F4FA;
  --shadow: 0 1px 2px rgba(22,17,28,.05), 0 18px 40px -24px rgba(80,8,104,.3);
  --f-display: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
  --f-body: "Figtree", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --bg: #0F0B13; --surface: #19131F; --ink: #F3EFF7; --muted: #A9A1B5; --line: #2E2538;
    --accent: #C99BEF; --accent-2: #5BCDF8; --chip: #2A1F34; --trial: #7FD6F7; --trial-bg: #123241; --feed-bg: #3A2350;
    --code: #140F19; --shadow: 0 1px 2px rgba(0,0,0,.3), 0 18px 40px -24px rgba(0,0,0,.6);
    color-scheme: dark;
  }}
}}
:root[data-theme="dark"] {{
  --bg: #0F0B13; --surface: #19131F; --ink: #F3EFF7; --muted: #A9A1B5; --line: #2E2538;
  --accent: #C99BEF; --accent-2: #5BCDF8; --chip: #2A1F34; --trial: #7FD6F7; --trial-bg: #123241; --feed-bg: #3A2350;
  --code: #140F19; --shadow: 0 1px 2px rgba(0,0,0,.3), 0 18px 40px -24px rgba(0,0,0,.6);
  color-scheme: dark;
}}
* {{ box-sizing: border-box; }}
body {{ background: var(--bg); color: var(--ink); font: 400 15px/1.5 var(--f-body); -webkit-font-smoothing: antialiased; }}
.wrap {{ max-width: 1320px; margin: 0 auto; padding-block: 36px 72px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: flex; flex-direction: column; gap: 40px; }}
.eyebrow {{ font: 700 12px/1 var(--f-display); letter-spacing: .14em; text-transform: uppercase; color: var(--accent); }}
h1 {{ font: 800 clamp(32px, 5vw, 52px)/1.02 var(--f-display); letter-spacing: -.03em; margin: 12px 0; text-wrap: balance; }}
.lede {{ color: var(--muted); max-width: 62ch; margin: 0; font-size: 16px; }}
.stats {{ display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }}
.stat {{ font: 600 13px/1 var(--f-body); padding: 9px 13px; border-radius: 999px; background: var(--chip); }}
.stat b {{ font-family: var(--f-display); font-variant-numeric: tabular-nums; }}
.top {{ display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 28px; align-items: start; }}
.panel {{ background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 20px; box-shadow: var(--shadow); display: flex; flex-direction: column; gap: 12px; min-width: 0; }}
.panel h2 {{ font: 800 18px/1.2 var(--f-display); margin: 0; letter-spacing: -.01em; }}
.rules {{ margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 14.5px; }}
.rules b {{ font-weight: 700; }}
.kw {{ font: 800 12px/1 var(--f-display); letter-spacing: .08em; padding: 6px 9px; border-radius: 7px; background: var(--accent); color: var(--surface); }}
.dm {{ display: flex; flex-direction: column; gap: 8px; }}
.dm .lbl {{ font: 700 12px/1 var(--f-display); letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }}
pre {{ margin: 0; white-space: pre-wrap; word-break: break-word; font: 400 13.5px/1.5 var(--f-body); background: var(--code); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; }}
.copy {{ align-self: flex-start; font: 700 13px/1 var(--f-body); padding: 9px 13px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); cursor: pointer; }}
.copy:hover {{ border-color: var(--accent); }}
.copy:focus-visible, summary:focus-visible, .slides:focus-visible {{ outline: 3px solid var(--accent-2); outline-offset: 2px; }}
.day {{ display: flex; flex-direction: column; gap: 16px; scroll-margin-top: 16px; }}
.dhead {{ display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; border-bottom: 1px solid var(--line); padding-bottom: 10px; }}
.dhead h2 {{ font: 800 22px/1.2 var(--f-display); letter-spacing: -.02em; margin: 0; }}
.dcount {{ color: var(--muted); font-size: 14px; }}
.row {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 18px; align-items: start; }}
.card {{ background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; min-width: 0; }}
.card.feed, .card.carrusel {{ box-shadow: var(--shadow); }}
.vis {{ position: relative; background: #170A21; aspect-ratio: 9 / 16; max-width: 100%; }}
.vis video {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.slides {{ display: flex; overflow-x: auto; scroll-snap-type: x mandatory; height: 100%; scrollbar-width: thin; }}
.slides img {{ flex: none; width: 100%; height: 100%; object-fit: contain; scroll-snap-align: start; background: #EAF2FB; }}
.badge {{ position: absolute; top: 10px; right: 10px; font: 800 11px/1 var(--f-display); letter-spacing: .08em; text-transform: uppercase; padding: 6px 8px; border-radius: 7px; pointer-events: none; }}
.b-feed {{ background: var(--feed-bg); color: var(--accent); }}
.b-trial {{ background: var(--trial-bg); color: var(--trial); }}
.cbody {{ padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }}
.cid {{ font: 600 12px/1.3 var(--f-body); color: var(--muted); }}
.card h3 {{ font: 700 15px/1.3 var(--f-display); margin: 0; letter-spacing: -.01em; text-wrap: balance; }}
details {{ display: flex; flex-direction: column; gap: 8px; }}
details[open] {{ padding-top: 4px; }}
summary {{ cursor: pointer; font: 600 13px/1.4 var(--f-body); color: var(--accent); }}
details pre {{ margin: 8px 0; }}
@media (max-width: 860px) {{ .top {{ grid-template-columns: minmax(0, 1fr); }} }}
@media (max-width: 520px) {{ .row {{ grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }} .card h3 {{ font-size: 13.5px; }} }}
@media (prefers-reduced-motion: reduce) {{ * {{ scroll-behavior: auto !important; }} }}
</style>

<div class="wrap">
  <div class="top">
    <div>
      <div class="eyebrow">Instagram · @zolutions.ai</div>
      <h1>Lote 1 · 1 al 7 de diciembre</h1>
      <p class="lede">Primera semana de la estrategia de volumen: un reel normal al día para tus seguidores y dos o tres de prueba para gente que aún no te sigue. Abre cada tarjeta para ver el video y copiar su texto.</p>
      <div class="stats">
        <span class="stat"><b>{n_feed + n_trial}</b> reels</span>
        <span class="stat"><b>{n_feed}</b> normales</span>
        <span class="stat"><b>{n_trial}</b> de prueba</span>
        <span class="stat"><b>1</b> carrusel</span>
        <span class="stat"><b>12</b> rubros</span>
      </div>
    </div>
    <div class="panel">
      <h2>Cómo publicar</h2>
      <ul class="rules">
        <li><b>Normal:</b> súbelo como siempre o prográmalo en Meta Business Suite.</li>
        <li><b>Prueba:</b> en la app de Instagram, antes de compartir, activa <b>Reel de prueba</b> (Trial). Deja 1 o 2 horas entre uno y otro.</li>
        <li><b>Audio:</b> uno en tendencia, con volumen bajo. Sin hashtags.</li>
        <li><b>Si uno de prueba destaca</b>, compártelo con tus seguidores y avísame: es candidato a anuncio.</li>
      </ul>
    </div>
  </div>

  <div class="panel">
    <h2>Cuando comenten <span class="kw">AGENTE</span></h2>
    <div class="top">
      <div class="dm"><div class="lbl">Respuesta pública</div><pre id="dm0">Te escribimos por mensaje.</pre><button type="button" class="copy" data-target="dm0">Copiar</button>
        <div class="lbl">Mensaje directo 2 de 2</div><pre id="dm2">{e(dm2)}</pre><button type="button" class="copy" data-target="dm2">Copiar</button></div>
      <div class="dm"><div class="lbl">Mensaje directo 1 de 2</div><pre id="dm1">{e(dm1)}</pre><button type="button" class="copy" data-target="dm1">Copiar</button></div>
    </div>
  </div>

  {''.join(days_html)}
</div>

<script>
document.addEventListener('click', (ev) => {{
  const b = ev.target.closest('.copy'); if (!b) return;
  const el = document.getElementById(b.dataset.target); const text = el.textContent;
  const done = () => {{ const o = b.textContent; b.textContent = 'Copiado'; setTimeout(() => {{ b.textContent = o; }}, 1500); }};
  const select = () => {{ const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Texto seleccionado'; }};
  try {{ navigator.clipboard.writeText(text).then(done, select); }} catch (e) {{ select(); }}
}});
// Un video a la vez.
document.addEventListener('play', (ev) => {{ document.querySelectorAll('video').forEach((v) => {{ if (v !== ev.target) v.pause(); }}); }}, true);
</script>
'''
(out / f'{name}.html').write_text(page)
print(f'{out / (name + ".html")} listo')
