// Motion check: paused frames of the animated poses (uses src/art/Peggy.css).
// Usage: node docs/art/frames.mjs <out.png>
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const root = resolve(import.meta.dirname, '../..');
const outFile = resolve(process.argv[2] ?? 'peggy-frames.png');
const req = createRequire(resolve(root, 'package.json'));
const { createElement } = req('react');
const { renderToStaticMarkup } = req('react-dom/server');
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const { Peggy } = await vite.ssrLoadModule('/src/art/Peggy.tsx');
await vite.close();
const css = readFileSync(resolve(root, 'src/art/Peggy.css'), 'utf8');
const poses = ['idle', 'stitch', 'nod'];
const times = { idle: [0, 600, 1200, 1800, 5800, 6050], stitch: [0, 150, 290, 400, 500, 600], nod: [0, 400, 820, 1100, 1400, 1700] };
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const page = await browser.newPage({ viewport: { width: 6 * 170, height: 3 * 170 } });
let html = `<style>${css} body{margin:0;background:#FFFDF7} .g{display:grid;grid-template-columns:repeat(6,170px)} .g>div{width:170px;height:170px;display:grid;place-items:center;outline:1px solid #eee}</style><div class="g">`;
for (const p of poses) for (const t of times[p]) html += `<div data-t="${t}">${renderToStaticMarkup(createElement(Peggy, { pose: p, size: 150 }))}</div>`;
await page.setContent(html + '</div>');
await page.evaluate(() => {
  for (const cell of document.querySelectorAll('[data-t]')) {
    const t = +cell.dataset.t;
    for (const a of cell.getAnimations({ subtree: true })) { a.pause(); a.currentTime = t; }
  }
});
await page.screenshot({ path: outFile });
await browser.close();
