# Instrucciones de la tarea diaria (las sigue Claude cada madrugada)

Repo: thomasposchf-byte/Zolutionai.com. Idioma: español. Solo datos reales: si algo falla, se informa; nunca se inventan cifras ni cuentas.
Nota técnica: desde la nube `api.apify.com` está bloqueado para scripts; todo lo de Apify se hace con las herramientas MCP de Apify (call-actor, get-actor-run, get-dataset-items).

1. Leer `estudio-viral/cuentas.json` (vigiladas + propia).
2. Apify `apify/instagram-reel-scraper` con `username` = todas las cuentas, `resultsLimit` = valor de `reels_por_cuenta` en cuentas.json (20 si no está), `skipPinnedPosts: true`, `callOptions.maxTotalChargeUsd: 0.7`. Esperar con get-actor-run.
3. get-dataset-items (fields: shortCode,ownerUsername,videoPlayCount,likesCount,commentsCount,timestamp,videoDuration,caption; páginas de 90). Escribir `estudio-viral/datos/AAAA-MM-DD.csv` (fecha UTC del día) con columnas
   `shortcode,cuenta,vistas,likes,comentarios,fecha,duracion_s,gancho` (gancho = primera línea del caption, sin comas ni saltos; entre comillas si hace falta).
4. `python3 scripts/estudio_viral.py estudio-viral/datos/AAAA-MM-DD.csv`.
5. Tomar los virales (de `estudio-viral/informes/AAAA-MM-DD.json`) que NO aparezcan en informes `.md` anteriores; máximo 5. Transcribirlos con `tubetext/instagram-reels-transcript` (`urls`, `includeOnScreenText: true`, `maxTotalChargeUsd: 0.1`).
6. Para cada uno, ficha: gancho exacto, tipo de gancho, estructura, CTA, formato y duración, por qué funcionó (con su multiplicador y comentarios por mil). Proponer 3 ideas para Zolutions AI (pymes chilenas, agentes de IA, WhatsApp, agenda) usando las plantillas de la fábrica: chat, lista, cuenta, antes-despues, quiz. Cada idea: titulo, basado_en, plantilla, gancho, cta, nota.
7. Escribir `estudio-viral/informes/AAAA-MM-DD.md` (mismo formato que 2026-12-11.md) y agregar a `dashboard/data/viral.json` las claves `analisis`, `ideas` y `hallazgos` (3–4 frases con datos del día, incluida la comparación con @zolutions.ai).
8. Lunes: agregar al informe una sección "Cuentas sugeridas" (máx. 5, sacadas de menciones/colaboraciones en los virales, con sus vistas reales). No se agregan a cuentas.json sin OK de Thom.
9. Commit y push según la regla de publicación vigente (ver README del estudio). Resumen final de 3 líneas: virales del día, la mejor idea y el gasto de Apify del día.
