// Renderiza cada <section class="slide"> de un HTML a PNG (01.png, 02.png, ...).
// Uso: node build-laminas.mjs semana-1/02-dividendo/carrusel.html
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const file = resolve(process.argv[2]);
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(pathToFileURL(file).href);
await page.evaluate(() => document.fonts.ready);
const slides = page.locator('section.slide');
const n = await slides.count();
for (let i = 0; i < n; i++) await slides.nth(i).screenshot({ path: join(dirname(file), `${String(i + 1).padStart(2, '0')}.png`) });
await browser.close();
console.log(`${n} láminas`, errs.length ? errs : '');
