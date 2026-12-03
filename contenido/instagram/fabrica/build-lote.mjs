// Renderiza un lote de reels a partir de lotes/<lote>/guiones.json.
// Uso:
//   node fabrica/build-lote.mjs lotes/lote-01                 todos los reels (MP4 + portada + hoja de revisión)
//   node fabrica/build-lote.mjs lotes/lote-01 --revision      solo las hojas de revisión (rápido, sin video)
//   node fabrica/build-lote.mjs lotes/lote-01 --solo 03,07    solo esos reels
//   node fabrica/build-lote.mjs lotes/lote-01 --workers 2     reels en paralelo (por defecto 2)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const loteDir = resolve(args.find((a) => !a.startsWith('--')) || '');
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const SOLO = opt('solo', '') ? opt('solo', '').split(',') : null;
const WORKERS = Number(opt('workers', 2));
const FPS = 30;

const data = JSON.parse(readFileSync(join(loteDir, 'guiones.json'), 'utf8'));
const reels = data.reels.filter((r) => !SOLO || SOLO.includes(r.id));
export const slugDir = (r) => `${r.id}-${r.slug}`;

function reelHtml(dir, spec) {
  const up = relative(dir, ROOT).split('\\').join('/') + '/';
  const json = JSON.stringify(spec).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><link rel="stylesheet" href="${up}fabrica/base.css"></head>
<body><svg id="stage" viewBox="0 0 1080 1920" width="1080" height="1920"></svg><div id="ov"></div>
<script>window.ROOT=${JSON.stringify(up)};window.SPEC=${json};</script>
<script src="${up}lib/ilustraciones.js"></script>
<script src="${up}fabrica/motor.js"></script>
<script src="${up}fabrica/plantillas/${spec.formato}.js"></script>
<script>FABRICA.run(window.SPEC);</script>
</body></html>`;
}

const run = (cmd, argv) => new Promise((res, rej) => { const p = spawn(cmd, argv, { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('close', (c) => (c ? rej(new Error(`${cmd} salió con ${c}`)) : res())); });

async function renderReel(browser, r) {
  const dir = join(loteDir, slugDir(r));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'reel.html'), reelHtml(dir, r));
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(pathToFileURL(join(dir, 'reel.html')).href);
  await page.waitForFunction(() => window.READY || window.FALLA, null, { timeout: 15000 });
  const falla = await page.evaluate(() => window.FALLA);
  if (falla || errs.length) throw new Error(`${r.id}: ${falla || errs.join(' | ')}`);
  const duration = await page.evaluate(() => window.DURATION);
  writeFileSync(join(dir, 'sonidos.json'), JSON.stringify(await page.evaluate(() => window.SONIDOS)));
  const cover = await page.evaluate(() => window.COVER_AT);
  const frames = Math.round(duration * FPS);

  // Hoja de revisión: portada + 5 momentos repartidos.
  const tmp = join(dir, '.rev'); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
  const times = [cover, ...[0, 1, 2, 3, 4].map((i) => 3.1 + (duration - 3.6) * (i / 4))];
  for (let i = 0; i < times.length; i++) {
    await page.evaluate((t) => window.render(t), times[i]);
    await page.screenshot({ path: join(tmp, `f${i + 1}.jpg`), type: 'jpeg', quality: 80 });
  }
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-start_number', '1', '-i', join(tmp, 'f%d.jpg'), '-vf', 'scale=240:427,tile=6x1', '-frames:v', '1', join(dir, 'revision.jpg')]);
  rmSync(tmp, { recursive: true, force: true });

  if (!flag('revision')) {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000', '-shortest',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
      join(dir, 'reel.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = 0; f < frames; f++) {
      await page.evaluate((t) => window.render(t), f / FPS);
      const buf = await page.screenshot({ type: 'jpeg', quality: 90 });
      if (!ff.stdin.write(buf)) await new Promise((res) => ff.stdin.once('drain', res));
    }
    ff.stdin.end();
    await new Promise((res) => ff.on('close', res));
    await page.evaluate((t) => window.render(t), cover);
    await page.screenshot({ path: join(dir, 'portada.png') });
  }
  await page.close();
  return { id: r.id, duration };
}

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const queue = [...reels];
const done = [];
const fails = [];
await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async () => {
  while (queue.length) {
    const r = queue.shift();
    try { const res = await renderReel(browser, r); done.push(res); console.log(`listo ${r.id} ${r.slug} (${res.duration} s)`); }
    catch (e) { fails.push(r.id); console.error(`FALLA ${r.id}: ${e.message}`); }
  }
}));
await browser.close();

// Hojas combinadas: 4 reels por imagen, para revisar el lote completo.
const ok = reels.filter((r) => done.some((d) => d.id === r.id));
for (let i = 0; i < ok.length; i += 4) {
  const group = ok.slice(i, i + 4).map((r) => join(loteDir, slugDir(r), 'revision.jpg'));
  const out = join(loteDir, `_revision-${String(i / 4 + 1).padStart(2, '0')}.jpg`);
  if (group.length === 1) { copyFileSync(group[0], out); continue; }
  const inputs = group.flatMap((g) => ['-i', g]);
  await run('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${group.map((_, k) => `[${k}:v]`).join('')}vstack=inputs=${group.length}`, '-frames:v', '1', out]).catch(() => {});
}
console.log(`\n${done.length} reels listos${fails.length ? `, fallaron: ${fails.join(', ')}` : ''}`);
if (fails.length) process.exitCode = 1;
