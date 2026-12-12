// Renderiza reel.html a salida/reel.mp4 (1080x1920, 30 fps) y deja sonidos.json para la música.
// Uso: node build.mjs [--revision "1,6,9,..."]   (--revision: solo capturas en esos segundos)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url)), OUT = join(DIR, 'salida'), FPS = 30;
mkdirSync(OUT, { recursive: true });
const i = process.argv.indexOf('--revision');
const rev = i >= 0 ? process.argv[i + 1].split(',').map(Number) : null;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(pathToFileURL(join(DIR, 'reel.html')).href);
await page.waitForFunction(() => window.READY || window.FALLA, null, { timeout: 30000 });
const falla = await page.evaluate(() => window.FALLA);
if (falla || errs.length) { console.error(falla || errs.join('\n')); process.exit(1); }
const dur = await page.evaluate(() => window.DURATION);
writeFileSync(join(OUT, 'sonidos.json'), JSON.stringify(await page.evaluate(() => window.SONIDOS)));

if (rev) {
  for (const t of rev) { await page.evaluate((x) => window.render(x), t); await page.screenshot({ path: join(OUT, `rev-${String(t).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 82 }); }
} else {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(OUT, 'reel.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(dur * FPS), cover = await page.evaluate(() => window.COVER_AT);
  for (let f = 0; f < n; f++) {
    await page.evaluate((x) => window.render(x), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (Math.abs(f / FPS - cover) < 0.5 / FPS) writeFileSync(join(OUT, 'portada.jpg'), buf);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
}
await browser.close();
console.log(`listo: ${dur.toFixed(2)} s`);
