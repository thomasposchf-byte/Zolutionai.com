# Estudio viral diario · Zolutions AI

Cada madrugada (hora Chile) una tarea programada de Claude mira los reels del nicho
"IA para empresas" en español, detecta los que reventaron **por encima de lo normal de su
propio creador**, los desarma (gancho, estructura, CTA) y propone ideas aplicables a
nuestras plantillas de la fábrica de contenido.

Referencia: reel de @paralisisaldormir (18-nov-2026) que muestra el flujo
"ver reels del nicho → quedarse con los que reventaron vs. su creador → transcribir y
desmontar → guion nuevo con método propio → publicar tras aprobar". Aquí se implementa
la parte de **estudio e ideas**; la producción y publicación siguen en la fábrica
(`contenido/instagram/fabrica`, rama de contenido) y siempre con aprobación de Thom.

## 1. Qué se mide

| Señal | Cómo | Para qué |
|---|---|---|
| Vistas, likes, comentarios, duración | Apify `apify/instagram-reel-scraper`, últimos 20 reels por cuenta | Datos base |
| **Multiplicador** | vistas del reel ÷ mediana de vistas de su cuenta | Lo viral es relativo al creador, no absoluto |
| Interacción % | (likes + comentarios) ÷ vistas | Calidad de la reacción |
| Comentarios por mil vistas | comentarios ÷ vistas × 1000 | Detecta CTA "Comenta PALABRA" (lead magnet) |
| Transcripción + gancho | Apify `tubetext/instagram-reels-transcript` (solo virales) | Desarmar el guion |

### Niveles
- **Viral**: ≥ 3× la mediana de su cuenta.
- **Destacado**: ≥ 1,5×.
- Solo cuentan reels de los últimos 30 días, con ≥ 24 h publicados y ≥ 1.000 vistas
  (antes de eso el número no es estable o es ruido). Los de < 24 h quedan "en observación".

## 2. Qué se guarda y dónde

```
estudio-viral/
  cuentas.json              ← lista de cuentas vigiladas (editable)
  datos/AAAA-MM-DD.csv      ← datos crudos del día (reales, de Apify)
  informes/AAAA-MM-DD.json  ← ranking calculado por el script
  informes/AAAA-MM-DD.md    ← informe legible: virales, desarme, ideas
scripts/estudio_viral.py    ← cálculo (sin red, reproducible)
dashboard/data/viral.json   ← lo que muestra el panel (sección "Estudio viral")
```

## 3. Ficha de desarme (por cada viral)

1. **Gancho** (primeros 3 s): texto exacto + tipo (promesa, polémica, "no estás loco",
   número, pregunta, demostración visual).
2. **Estructura**: problema → demostración → paso a paso → CTA (marcar tiempos).
3. **CTA**: "Comenta PALABRA" / seguir / guardar / link.
4. **Formato**: cara a cámara, pantalla grabada, animación, duración.
5. **Por qué funcionó** (1 línea, basada en los datos: multiplicador, comentarios/mil).
6. **Cómo lo usamos**: plantilla de la fábrica que encaja (chat, lista, cuenta,
   antes-después, quiz) + tema de negocio (pyme chilena, WhatsApp, agenda, etc.).

## 4. Rutina diaria (la ejecuta la tarea programada)

1. Correr el scraper con `cuentas.json` (20 reels por cuenta).
2. Guardar `datos/AAAA-MM-DD.csv` con la primera línea del copy en la columna `gancho`.
3. `python3 scripts/estudio_viral.py estudio-viral/datos/AAAA-MM-DD.csv`.
4. Transcribir los virales nuevos (máx. 5 por día, los que no estén en informes previos).
5. Escribir `informes/AAAA-MM-DD.md` con fichas + 3 ideas para Zolutions, y copiar
   fichas/ideas a `dashboard/data/viral.json` (`analisis`, `ideas`).
6. Una vez por semana (lunes): proponer cuentas nuevas a vigilar (desde hashtags y
   menciones de los virales) — se agregan solo con OK de Thom.

Reglas: solo datos reales; si una cuenta falla o no hay datos, se informa, no se rellena.

## 5. Publicación de resultados

Mientras Thom no autorice subir directo a `main`, la tarea diaria sube sus resultados a la
rama `estudio-viral-diario` y mantiene abierto un PR hacia `main` (al aprobarlo, el panel se
actualiza). Si Thom autoriza, la tarea sube directo a `main` solo estos archivos:
`estudio-viral/datos/`, `estudio-viral/informes/` y `dashboard/data/viral.json`.

## 6. Costo (Apify, plan gratis = US$5/mes)

- Scraper: US$0,0026 por reel → 10 cuentas × 20 reels ≈ US$0,47 por corrida.
- Transcripción: ≈ US$0,012 por reel → 5 virales ≈ US$0,06.
- Diario ≈ US$16/mes (requiere plan Starter, US$19/mes). 3 veces por semana con 12 reels
  por cuenta ≈ US$4,4/mes (cabe en el plan gratis).
