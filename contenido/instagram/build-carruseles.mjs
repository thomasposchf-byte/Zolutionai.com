// Genera los PNG de los carruseles de la semana 1.
// Uso: node build-carruseles.mjs
import { createRequire } from 'node:module';
import { renderCarousel } from './lib/carrusel.mjs';
import { visita, copiloto } from './semana-1/contenido.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const [dir, slides] of [['semana-1/01-visita', visita], ['semana-1/03-copiloto', copiloto]]) {
  const files = await renderCarousel(slides, new URL(dir, import.meta.url).pathname, browser);
  console.log(`${dir}: ${files.length} láminas`);
}
await browser.close();
