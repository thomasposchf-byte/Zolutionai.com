# Contenido de Instagram · @zolutions.ai

Fábrica de reels: guiones en JSON → videos 1080×1920 listos para subir.

## Cómo producir y programar un lote

```bash
npm i playwright            # una vez; también necesita ffmpeg y python3 con numpy
node fabrica/build-lote.mjs lotes/lote-01 --revision   # hojas de revisión rápidas
node fabrica/build-lote.mjs lotes/lote-01              # videos, portadas, sonidos.json y hojas
python3 fabrica/audio.py lotes/lote-01                 # música y efectos originales -> final.mp4
node fabrica/textos.mjs lotes/lote-01                  # textos.md (calendario y textos) y metricas.csv
python3 fabrica/programar.py lotes/lote-01 <carpeta-del-sitio> --inicio 2026-12-01
                                                       # calendario + medios en public/ig; luego publicar el sitio
python3 fabrica/vista-previa.py lotes/lote-01 <salida> # página de vista previa
```

`programar.py` escribe `src/data/ig-calendario.json` y `public/ig/<lote>/` en el sitio. La función
`netlify/functions/ig-publicar.mjs` (cada 10 minutos) publica lo que toca con la API de Meta; ver `src/lib/instagram.mjs`.

## Partes

- `fabrica/motor.js`: paletas por rubro, fondo animado, textos que se ajustan solos, personaje y cierre con palabra clave.
- `fabrica/plantillas/`: `chat`, `lista`, `antes-despues` y `cuenta`. Cada una documenta su guion al inicio del archivo.
- `fabrica/ideas.json`: banco de 100 ideas (rubro × problema × formato).
- `lotes/lote-NN/guiones.json`: los guiones de un lote, con día, tipo (feed o prueba) y texto de la publicación.
- `fabrica/audio.py`: música sintetizada por tipo de contenido (suave, alegre, tenso, brillante, pulso, cierre) y efectos sincronizados con la animación; mezcla a -16 LUFS.
- `fabrica/programar.py`: horas de publicación, textos y medios en JPEG/MP4 listos para Meta.
- `lib/ilustraciones.js`: personajes y objetos animados (SVG).
- `semana-1/`: las primeras piezas, hechas a mano (`build-reel.mjs` y `build-laminas.mjs`). `build-carruseles.mjs` es de una versión anterior y ya no se usa.

Reglas de contenido: IA aplicada a negocios, un problema cotidiano por reel, poco texto, datos de ejemplo marcados como ficticios o ilustrativos, sin hashtags.
