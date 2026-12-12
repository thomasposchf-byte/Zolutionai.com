# Publicar el reel «oficina virtual» (lunes 14-dic-2026, 11:00 Chile)

Cambios para la rama del sitio (base: `claude/project-thread-2jfhjf`, que ya trae los 3 planes):

1. `oficina.mp4` y `oficina.jpg` -> `public/ig/guias/`
2. `../../guia-oficina/index.html` -> `public/guia-oficina/index.html` (guía pública en zolutionsai.com/guia-oficina/)
3. `git apply sitio.patch`: agrega el reel a `src/data/ig-calendario.json` (lote `guias`) y la palabra clave GUIA a Zoe (`src/lib/ig-agente.mjs`)

Después hay que publicar el sitio (proyecto Netlify `zolutionsai`) para que la función `ig-publicar` lo suba a la hora.
