// Renders the demo's title cards (SHOTLIST (a) shots 1, 3, 5) as 1920x1080 PNGs via Chrome, so
// Fredoka comes from Google Fonts exactly like the app, then turns each into a CFR 30 fps clip.
// Output: media/raw/card-{title,heavy,end}.png + .mp4
// Usage: node scripts/media/cards.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const RAW = path.join(ROOT, 'media', 'raw');
const ART = path.join(ROOT, 'docs', 'art');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const CREAM = '#FBF6EC';
const INK = '#2B2620';
const RED = '#B33024';
const MUTED = '#6B6258'; // muted ink for the "Dramatised demo" line
export const MUSIC_CREDIT = 'Music: generated with ElevenLabs Music';

const peggy = (pose, size) =>
  fs
    .readFileSync(path.join(ART, `peggy-${pose}.svg`), 'utf8')
    .replace(/<\?xml[^>]*>\s*/, '')
    .replace(/width="512" height="512"/, `width="${size}" height="${size}"`);

// A running stitch like the Stage's thread: dashed red line with a knot at each end.
const stitch = (width) => `
  <svg width="${width}" height="24" viewBox="0 0 ${width} 24" aria-hidden="true">
    <circle cx="8" cy="12" r="6" fill="${RED}"/>
    <line x1="22" y1="12" x2="${width - 22}" y2="12" stroke="${RED}" stroke-width="6"
          stroke-linecap="round" stroke-dasharray="22 16"/>
    <circle cx="${width - 8}" cy="12" r="6" fill="${RED}"/>
  </svg>`;

const page = (body) => `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  html, body { margin: 0; width: 1920px; height: 1080px; background: ${CREAM}; overflow: hidden; }
  body { font-family: 'Fredoka', sans-serif; color: ${INK}; display: flex; flex-direction: column;
         align-items: center; justify-content: center; text-align: center; }
  h1 { margin: 0; font-weight: 600; letter-spacing: -0.01em; line-height: 1.05; }
  .sub { margin-top: 14px; font-size: 28px; font-weight: 500; color: ${MUTED}; letter-spacing: 0.02em; }
  .credit { position: absolute; bottom: 56px; left: 0; right: 0; font-size: 28px; font-weight: 500; color: ${INK}; opacity: .72; }
</style></head><body>${body}</body></html>`;

const CARDS = [
  {
    name: 'title',
    seconds: 3,
    html: page(`
      ${peggy('idle', 380)}
      <h1 style="font-size:150px;margin-top:4px;font-weight:700">Care Label</h1>
      <div class="sub">Dramatised demo</div>
      <div style="margin-top:34px">${stitch(560)}</div>`),
  },
  {
    name: 'heavy',
    seconds: 3,
    html: page(`
      ${stitch(720)}
      <h1 style="font-size:124px;margin:56px 0">On a heavy day</h1>
      ${stitch(720)}`),
  },
  {
    name: 'end',
    seconds: 5,
    html: page(`
      ${peggy('nod', 320)}
      <h1 style="font-size:100px;margin-top:10px">A care label, not a diagnosis.</h1>
      <div style="margin-top:40px">${stitch(480)}</div>
      <div class="credit">${MUSIC_CREDIT}</div>`),
  },
];

async function main() {
  fs.mkdirSync(RAW, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  for (const card of CARDS) {
    await pg.setContent(card.html, { waitUntil: 'networkidle' });
    const ok = await pg.evaluate(async () => {
      const specs = ['500 28px Fredoka', '600 100px Fredoka', '700 150px Fredoka'];
      await Promise.all(specs.map((s) => document.fonts.load(s)));
      await document.fonts.ready;
      return specs.every((s) => document.fonts.check(s));
    });
    if (!ok) throw new Error(`Fredoka did not load for card ${card.name}`);
    const png = path.join(RAW, `card-${card.name}.png`);
    await pg.screenshot({ path: png, type: 'png' });
    const mp4 = path.join(RAW, `card-${card.name}.mp4`);
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-loop', '1', '-framerate', '30', '-i', png, '-t', String(card.seconds),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '10', '-pix_fmt', 'yuv420p', '-r', '30', mp4,
    ]);
    console.log(`cards: ${path.relative(ROOT, mp4)} (${card.seconds}s)`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
