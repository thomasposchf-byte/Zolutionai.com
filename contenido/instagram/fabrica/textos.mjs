// Genera lotes/<lote>/textos.md (calendario y textos de cada publicación) y metricas.csv (planilla de revisión semanal).
// Uso: node fabrica/textos.mjs lotes/lote-01
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] || '');
const { lote, reels } = JSON.parse(readFileSync(join(dir, 'guiones.json'), 'utf8'));
const carpeta = (r) => `${r.id}-${r.slug}`;
const tipoTxt = (t) => (t === 'feed' ? 'Reel normal' : t === 'prueba' ? 'Reel de prueba' : 'Carrusel');
const L = [];
const p = (s = '') => L.push(s);

p(`# ${lote.titulo || lote.nombre}`);
p();
const feed = reels.filter((r) => r.tipo === 'feed').length + lote.existentes.filter((e) => e.tipo === 'feed').length;
const prueba = reels.filter((r) => r.tipo === 'prueba').length;
p(`${feed + prueba} reels en ${lote.dias.length} días: **${feed} normales** (1 al día, los ven tus seguidores) y **${prueba} de prueba** (2 o 3 al día, Instagram los muestra solo a quienes no te siguen). Más ${lote.existentes.filter((e) => e.tipo === 'carrusel').length} carrusel.`);
p();
p('## Reglas');
p();
p('- **Reel normal:** súbelo como siempre. Puedes programarlo en Meta Business Suite.');
p('- **Reel de prueba:** en la app de Instagram, antes de compartir, activa **"Reel de prueba"** (en inglés, *Trial*). Sube los del día con 1 o 2 horas de diferencia.');
p('- **Audio:** agrega un audio en tendencia desde Instagram, con volumen bajo. Los reels se entienden sin sonido.');
p('- **Sin hashtags.** Responde todos los comentarios el mismo día.');
p('- **Si un reel de prueba destaca** (muchas más vistas, compartidos o seguidores que el resto), compártelo también con tus seguidores y avísame: es candidato a anuncio.');
p();
p('## Palabra clave: AGENTE');
p();
p('Todos los reels nuevos piden comentar **AGENTE**. Cuando alguien comente:');
p();
p('**Respuesta pública:** `Te escribimos por mensaje.`');
p();
p('**Mensaje directo 1 de 2:**');
p();
p('```');
p('¡Hola! Gracias por comentar. Así funciona un agente de IA de Zolutions:');
p('');
p('1. Lo entrenamos con la información de tu negocio: precios, horarios y políticas.');
p('2. Responde al instante en WhatsApp, Instagram y tu web, también de noche.');
p('3. Agenda, cotiza o toma pedidos, según lo que necesites.');
p('4. Cuando hace falta una persona, te pasa la conversación con un resumen.');
p('');
p('Queda funcionando en unos 7 días.');
p('```');
p();
p('**Mensaje directo 2 de 2:**');
p();
p('```');
p('¿De qué rubro es tu negocio y cuántos mensajes reciben al día, más o menos?');
p('```');
p();
p('## Calendario');
p();
p('| Día | Reel normal | Reels de prueba |');
p('|---|---|---|');
lote.dias.forEach((d, i) => {
  const dia = i + 1;
  const ex = lote.existentes.filter((e) => e.dia === dia);
  const f = [...ex.filter((e) => e.tipo === 'feed').map((e) => e.nombre), ...reels.filter((r) => r.dia === dia && r.tipo === 'feed').map((r) => `${r.id} ${r.slug}`)];
  const c = ex.filter((e) => e.tipo === 'carrusel').map((e) => ` + ${e.nombre}`).join('');
  const t = reels.filter((r) => r.dia === dia && r.tipo === 'prueba').map((r) => `${r.id} ${r.slug}`);
  p(`| ${d} | ${f.join(', ')}${c} | ${t.join(', ')} |`);
});
p();
lote.dias.forEach((d, i) => {
  const dia = i + 1;
  p(`---`);
  p();
  p(`## ${d}`);
  p();
  for (const e of lote.existentes.filter((x) => x.dia === dia)) {
    p(`### ${e.nombre} · ${tipoTxt(e.tipo)}`);
    p();
    p(`**Archivo:** \`${e.archivo}\`. **Textos:** ${e.textos}.`);
    p();
  }
  for (const r of reels.filter((x) => x.dia === dia)) {
    p(`### ${r.id} · ${r.gancho.replace(/\*/g, '')} · ${tipoTxt(r.tipo)}`);
    p();
    p(`**Archivos:** \`${carpeta(r)}/reel.mp4\` y \`${carpeta(r)}/portada.png\`.`);
    p();
    p('```');
    p(r.texto);
    p('```');
    p();
  }
});
writeFileSync(join(dir, 'textos.md'), L.join('\n'));

const csv = ['id,reel,tipo,fecha,vistas,tiempo medio (s),compartidos,guardados,comentarios AGENTE,seguidores nuevos'];
for (const r of reels) csv.push([r.id, r.slug, tipoTxt(r.tipo), lote.dias[r.dia - 1], '', '', '', '', '', ''].join(','));
writeFileSync(join(dir, 'metricas.csv'), csv.join('\n') + '\n');
console.log(`textos.md y metricas.csv listos (${reels.length} reels)`);
