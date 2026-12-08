// Renders Peggy from src/art/Peggy.tsx into static SVGs + transparent PNGs.
// Usage: node docs/art/render.mjs [outDir]   (default: docs/art)
// Needs `npm install` (vite, react-dom, playwright-core) and Google Chrome.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = resolve(import.meta.dirname, '../..');
const out = resolve(process.argv[2] ?? resolve(root, 'docs/art'));
const preview = process.argv.includes('--preview');
mkdirSync(out, { recursive: true });

const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const { Peggy } = await vite.ssrLoadModule('/src/art/Peggy.tsx');
await vite.close();

const POSES = ['idle', 'stitch', 'clip', 'nod', 'still'];
const svg = (pose, size = 512) =>
  renderToStaticMarkup(createElement(Peggy, { pose, size }))
    .replace(/ class="[^"]*"/g, '');
const svgs = Object.fromEntries(POSES.map((p) => [p, svg(p)]));

// Standalone static SVGs for README / slides
if (!preview) {
  for (const p of ['idle', 'still', 'nod']) {
    writeFileSync(resolve(out, `peggy-${p}.svg`), `<?xml version="1.0" encoding="UTF-8"?>\n${svgs[p]}\n`);
  }
}

const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const page = await browser.newPage({ deviceScaleFactor: 1 });
const shot = async (html, file, w, h, transparent = true) => {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}body>div:first-child{overflow:hidden}</style></head><body>${html}</body></html>`);
  await page.screenshot({ path: resolve(out, file), omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
};

for (const p of POSES) {
  await shot(`<div style="width:512px;height:512px">${svgs[p]}</div>`, `peggy-${p}.png`, 512, 512);
}

// Contact sheet: every pose at 160 / 64 / 40 on cream, plus a 512 hero row scaled.
const cell = (p, s) => svg(p, s);
const row = (s) => POSES.map((p) => `<div class="c">${cell(p, s)}${s === 160 ? `<b>${p}</b>` : ''}</div>`).join('');
const sheet = `
<style>
  .sheet{width:1000px;padding:28px 20px;background:#FFFDF7;font:600 18px/1.2 ui-rounded,system-ui;color:#2B2620}
  .r{display:grid;grid-template-columns:repeat(5,1fr);align-items:end;justify-items:center;margin:10px 0}
  .c{display:grid;justify-items:center;gap:6px}
  .dark{background:#2B2620;border-radius:16px;padding:12px 0}
  h1{font-size:22px;margin:0 0 8px 12px}
</style>
<div class="sheet">
  <h1>Peggy · idle · stitch · clip · nod · still</h1>
  <div class="r">${row(160)}</div>
  <div class="r">${row(64)}</div>
  <div class="r">${row(40)}</div>
</div>`;
await shot(sheet, 'peggy-contact-sheet.png', 1040, 420, false);

await browser.close();
console.log('rendered to', out);
