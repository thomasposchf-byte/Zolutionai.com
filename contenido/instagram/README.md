# Contenido de Instagram · @zolutions.ai

Fábrica de reels: guiones en JSON → videos 1080×1920 listos para subir.

## Cómo producir un lote

```bash
npm i playwright            # una vez; también necesita ffmpeg
node fabrica/build-lote.mjs lotes/lote-01 --revision   # hojas de revisión rápidas
node fabrica/build-lote.mjs lotes/lote-01              # videos, portadas y hojas
node fabrica/textos.mjs lotes/lote-01                  # textos.md (calendario y textos) y metricas.csv
python3 fabrica/vista-previa.py lotes/lote-01 <salida> # página de vista previa
```

## Partes

- `fabrica/motor.js`: paletas por rubro, fondo animado, textos que se ajustan solos, personaje y cierre con palabra clave.
- `fabrica/plantillas/`: `chat`, `lista`, `antes-despues` y `cuenta`. Cada una documenta su guion al inicio del archivo.
- `fabrica/ideas.json`: banco de 100 ideas (rubro × problema × formato).
- `lotes/lote-NN/guiones.json`: los guiones de un lote, con día, tipo (feed o prueba) y texto de la publicación.
- `lib/ilustraciones.js`: personajes y objetos animados (SVG).
- `semana-1/`: las primeras piezas, hechas a mano (`build-reel.mjs` y `build-laminas.mjs`). `build-carruseles.mjs` es de una versión anterior y ya no se usa.

Reglas de contenido: IA aplicada a negocios, un problema cotidiano por reel, poco texto, datos de ejemplo marcados como ficticios o ilustrativos, sin hashtags.
