// Plantillas de carrusel de Zolutions AI (1080x1350, formato 4:5 de Instagram).
// Cada lámina es un objeto { type: 'cover' | 'item' | 'list' | 'cta', ... }.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = (f) => pathToFileURL(join(ROOT, 'assets', f)).href;

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// *palabra* = destacado con degradado; [texto] = campo para completar (en los prompts).
const rich = (s = '') => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
const prompt = (s = '') => esc(s).replace(/\[(.+?)\]/g, '<b class="ph">[$1]</b>');

const SPARK = (size, id = 'g') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C17BE6"/><stop offset=".5" stop-color="#748DED"/><stop offset="1" stop-color="#3CC3F7"/></linearGradient></defs><path d="M12 1C12 7.1 16.9 12 23 12 16.9 12 12 16.9 12 23 12 16.9 7.1 12 1 12 7.1 12 12 7.1 12 1Z" fill="url(#${id})"/></svg>`;

const CSS = `
@font-face{font-family:J;src:url(${A('jakarta.woff2')}) format('woff2');font-weight:200 800}
@font-face{font-family:F;src:url(${A('figtree.woff2')}) format('woff2');font-weight:300 900}
@font-face{font-family:F;src:url(${A('figtree-italic.woff2')}) format('woff2');font-weight:300 900;font-style:italic}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:F,sans-serif;-webkit-font-smoothing:antialiased}
.s{position:relative;width:1080px;height:1350px;padding:104px 92px 0;display:flex;flex-direction:column}
.dark{background:#170A21;color:#F6F2F9;
  background-image:radial-gradient(900px 700px at 100% 0%,rgba(108,26,140,.75),transparent 60%),
  radial-gradient(800px 600px at 0% 100%,rgba(0,176,240,.22),transparent 60%)}
.light{background:#FFFFFF;color:#141019}
.light.soft{background:#F7F5FA}
em{font-style:normal;background:linear-gradient(120deg,#C17BE6 0%,#748DED 50%,#3CC3F7 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.logo{height:40px;width:auto;display:block;align-self:flex-start}
.mid{flex:1;display:flex;flex-direction:column;justify-content:center;padding-bottom:150px}
.deco{position:absolute;right:84px;top:88px;opacity:.95}
.kicker{font:700 28px/1 J;letter-spacing:.14em;text-transform:uppercase;color:#C9BFD6}
.cover h1{font:800 108px/1.02 J;letter-spacing:-.03em;margin-top:28px}
.cover .sub{font:400 38px/1.4 F;color:#C9BFD6;margin-top:40px;max-width:820px}
.swipe{position:absolute;left:92px;bottom:84px;font:600 28px/1 J;color:#C9BFD6;display:flex;gap:14px;align-items:center}
.swipe b{font-size:36px;color:#3CC3F7}
.count{position:absolute;right:92px;bottom:84px;font:600 26px/1 J;color:#8F84A0}
.tag{align-self:flex-start;font:700 26px/1 J;letter-spacing:.06em;text-transform:uppercase;color:#500868;background:#F4EBF8;padding:16px 24px;border-radius:999px}
.item h2,.list h2{font:800 84px/1.04 J;letter-spacing:-.03em;margin-top:44px;color:#141019}
.item .body{font:400 42px/1.4 F;color:#4F4A5C;margin-top:32px}
.box{margin-top:48px;background:#F7F5FA;border:2px solid #E7E2EE;border-radius:28px;padding:40px 44px 44px;position:relative;overflow:hidden}
.box::before{content:"";position:absolute;left:0;top:0;bottom:0;width:10px;background:linear-gradient(180deg,#C17BE6,#748DED,#3CC3F7)}
.box .lbl{font:800 22px/1 J;letter-spacing:.14em;text-transform:uppercase;color:#6C1A8C;margin-bottom:20px}
.box p{font:500 37px/1.45 F;color:#141019}
.ph{font-weight:700;color:#006E9E}
.note{display:flex;gap:16px;align-items:flex-start;margin-top:40px;font:500 34px/1.4 F;color:#625C72}
.note svg{flex:none;margin-top:6px}
.list ol{list-style:none;margin-top:52px;display:flex;flex-direction:column;gap:30px;counter-reset:n}
.list li{counter-increment:n;display:grid;grid-template-columns:76px 1fr;gap:24px;align-items:start}
.list li::before{content:counter(n);font:800 34px/76px J;text-align:center;width:76px;height:76px;border-radius:22px;background:#170A21;color:#fff}
.list li b{display:block;font:800 42px/1.2 J;color:#141019;letter-spacing:-.01em}
.list li span{display:block;font:400 35px/1.38 F;color:#4F4A5C;margin-top:6px}
.foot{position:absolute;left:92px;right:92px;bottom:64px;display:flex;align-items:center;justify-content:space-between}
.foot .logo{height:30px}
.foot .h{font:600 26px/1 J;color:#625C72}
.dots{display:flex;gap:10px}
.dots i{width:12px;height:12px;border-radius:50%;background:#D6CEE3}
.dots i.on{width:36px;border-radius:6px;background:linear-gradient(90deg,#C17BE6,#3CC3F7)}
.cta{justify-content:center;padding-top:0}
.cta .pre{font:700 50px/1.2 J;letter-spacing:-.02em;max-width:880px}
.cta .word{align-self:flex-start;margin-top:48px;font:800 120px/1 J;letter-spacing:-.02em;color:#170A21;background:linear-gradient(120deg,#C17BE6 0%,#748DED 50%,#3CC3F7 100%);padding:28px 48px 34px;border-radius:36px}
.cta .lead{font:700 34px/1 J;letter-spacing:.12em;text-transform:uppercase;color:#C9BFD6;margin-top:0}
.cta .post{font:400 40px/1.4 F;color:#F6F2F9;margin-top:44px;max-width:860px}
.cta .foot2{font:500 32px/1.4 F;color:#C9BFD6;margin-top:56px;display:flex;gap:16px;align-items:center}
.cta .brand{position:absolute;left:92px;bottom:84px;display:flex;align-items:center;gap:20px}
.cta .brand span{font:600 28px/1 J;color:#C9BFD6}
.cover h1.long{font-size:88px;line-height:1.04}
.item h2.long,.list h2.long,.chips-s h2,.metrics h2,.chat h2{font:800 68px/1.06 J;letter-spacing:-.03em;margin-top:40px;color:#141019}
.chips{display:flex;flex-wrap:wrap;gap:16px;margin-top:44px}
.chip{font:600 31px/1 J;padding:22px 30px;border-radius:999px;background:#F7F5FA;border:2px solid #E7E2EE;color:#141019}
.soft .chip{background:#FFFFFF}
.chip.on{background:#170A21;border-color:#170A21;color:#F6F2F9}
.list.compact ol{gap:24px;margin-top:44px}
.list.compact li{grid-template-columns:64px 1fr;gap:22px}
.list.compact li::before{width:64px;height:64px;font:800 30px/64px J;border-radius:18px}
.list.compact li b{font-size:36px}
.list.compact li span{font-size:30px;margin-top:4px}
.metrics .grid{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:44px}
.card{background:#F7F5FA;border:2px solid #E7E2EE;border-radius:28px;padding:40px 32px 34px;position:relative;overflow:hidden}
.card::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#C17BE6,#748DED,#3CC3F7)}
.card b{display:block;font:800 35px/1.18 J;color:#141019;letter-spacing:-.01em}
.card span{display:block;font:400 29px/1.38 F;color:#4F4A5C;margin-top:14px}
.thread{margin-top:36px;display:flex;flex-direction:column;gap:18px}
.msg{max-width:82%;padding:22px 28px 24px;border-radius:30px;font:500 31px/1.36 F}
.msg small{display:block;font:800 19px/1 J;letter-spacing:.12em;text-transform:uppercase;margin-bottom:10px;color:#6C1A8C}
.msg.c{align-self:flex-start;background:#F2ECF7;color:#141019;border-bottom-left-radius:8px}
.msg.a{align-self:flex-end;background:#170A21;color:#F6F2F9;border-bottom-right-radius:8px}
.msg.a small{color:#3CC3F7}
.fict{margin-top:26px;font:500 25px/1.2 F;color:#8F84A0;display:flex;gap:12px;align-items:center}
`;

function dots(i, n) {
  return `<div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>`;
}
const foot = (i, n) => `<div class="foot"><img class="logo" src="${A('logo.png')}" alt="">${dots(i, n)}<span class="h">@zolutions.ai</span></div>`;

function slideHTML(s, i, n) {
  if (s.type === 'cover') {
    return `<div class="s dark cover"><img class="logo" src="${A('logo-white.png')}" alt="">
      <div class="deco">${SPARK(150, 'c')}</div>
      <div class="mid">${s.kicker ? `<div class="kicker">${esc(s.kicker)}</div>` : ''}
      <h1 class="${s.title.length > 60 ? 'long' : ''}">${rich(s.title)}</h1>
      ${s.sub ? `<p class="sub">${rich(s.sub)}</p>` : ''}</div>
      <div class="swipe">Desliza <b>→</b></div><div class="count">1/${n}</div></div>`;
  }
  if (s.type === 'item') {
    return `<div class="s light item"><div class="mid"><span class="tag">${esc(s.tag)}</span>
      <h2 class="${s.title.length > 48 ? 'long' : ''}">${rich(s.title)}</h2>
      ${s.body ? `<p class="body">${rich(s.body)}</p>` : ''}
      ${s.chips ? `<div class="chips">${s.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
      ${s.box ? `<div class="box"><div class="lbl">${esc(s.boxLabel || 'Copia este prompt')}</div><p>${prompt(s.box)}</p></div>` : ''}
      ${s.note ? `<p class="note">${SPARK(32, 'n' + i)}<span>${rich(s.note)}</span></p>` : ''}</div>
      ${foot(i, n)}</div>`;
  }
  if (s.type === 'list') {
    const compact = s.items.length > 3;
    return `<div class="s light soft list${compact ? ' compact' : ''}"><div class="mid"><span class="tag">${esc(s.tag)}</span>
      <h2 class="${compact || s.title.length > 48 ? 'long' : ''}">${rich(s.title)}</h2>
      <ol>${s.items.map(([b, t]) => `<li><div><b>${rich(b)}</b>${t ? `<span>${rich(t)}</span>` : ''}</div></li>`).join('')}</ol></div>
      ${foot(i, n)}</div>`;
  }
  if (s.type === 'chips') {
    return `<div class="s light soft chips-s"><div class="mid"><span class="tag">${esc(s.tag)}</span>
      <h2>${rich(s.title)}</h2>
      <div class="chips">${s.chips.map((c) => `<span class="chip${c.startsWith('!') ? ' on' : ''}">${esc(c.replace(/^!/, ''))}</span>`).join('')}</div>
      ${s.note ? `<p class="note">${SPARK(32, 'n' + i)}<span>${rich(s.note)}</span></p>` : ''}</div>
      ${foot(i, n)}</div>`;
  }
  if (s.type === 'metrics') {
    return `<div class="s light metrics"><div class="mid"><span class="tag">${esc(s.tag)}</span>
      <h2>${rich(s.title)}</h2>
      <div class="grid">${s.cards.map(([b, t]) => `<div class="card"><b>${rich(b)}</b><span>${rich(t)}</span></div>`).join('')}</div></div>
      ${foot(i, n)}</div>`;
  }
  if (s.type === 'chat') {
    const who = { c: s.who?.c || 'Cliente', a: s.who?.a || 'Agente IA' };
    return `<div class="s light chat"><div class="mid"><span class="tag">${esc(s.tag)}</span>
      ${s.title ? `<h2>${rich(s.title)}</h2>` : ''}
      <div class="thread">${s.msgs.map(([r, t]) => `<div class="msg ${r}"><small>${esc(who[r])}</small>${rich(t)}</div>`).join('')}</div>
      <p class="fict">${SPARK(24, 'k' + i)}<span>${esc(s.label || 'Ejemplo con datos ficticios')}</span></p></div>
      ${foot(i, n)}</div>`;
  }
  if (s.type === 'cta') {
    return `<div class="s dark cta"><div class="deco">${SPARK(120, 'x')}</div>
      <p class="pre">${rich(s.pre)}</p>
      <div class="word">${esc(s.word)}</div>
      <p class="post">${rich(s.post)}</p>
      ${s.foot ? `<p class="foot2">${SPARK(34, 'f')}<span>${rich(s.foot)}</span></p>` : ''}
      <div class="brand"><img class="logo" src="${A('logo-white.png')}" alt=""><span>@zolutions.ai</span></div></div>`;
  }
  throw new Error(`Tipo de lámina desconocido: ${s.type}`);
}

// Renderiza las láminas a PNG en outDir (01.png, 02.png, ...). Devuelve las rutas.
export async function renderCarousel(slides, outDir, browser) {
  mkdirSync(outDir, { recursive: true });
  const own = !browser;
  browser ||= await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const files = [];
  for (let i = 0; i < slides.length; i++) {
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${slideHTML(slides[i], i, slides.length)}</body></html>`;
    const tmp = join(outDir, `.slide-${i}.html`);
    writeFileSync(tmp, html);
    await page.goto(pathToFileURL(tmp).href);
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => {
      const foot = document.querySelector('.foot, .brand, .swipe');
      const last = document.querySelector('.mid > :last-child') || [...document.querySelector('.s').children].filter((c) => !c.matches('.foot,.brand,.deco,.swipe,.count')).pop();
      if (!last || !foot) return 0;
      return Math.round(last.getBoundingClientRect().bottom - (foot.getBoundingClientRect().top - 24));
    });
    if (overflow > 0) console.warn(`  ⚠ lámina ${i + 1}: el contenido invade el pie por ${overflow}px`);
    const file = join(outDir, `${String(i + 1).padStart(2, '0')}.png`);
    await page.screenshot({ path: file });
    files.push(file);
  }
  await page.close();
  if (own) await browser.close();
  return files;
}
