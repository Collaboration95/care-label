// Renders docs/art/banner/banner.html frame by frame into docs/art/banner.gif (+ banner-static.png).
// Usage: node docs/art/banner/render.mjs   (needs playwright-core + Chrome, and ffmpeg on PATH)
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..');
const FPS = 15, T = 9.6, N = Math.round(FPS * T);
const tmp = mkdtempSync(join(tmpdir(), 'cl-banner-'));

const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 260 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(here, 'banner.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const stage = await page.$('#stage');
for (let i = 0; i < N; i++) {
  await page.evaluate((t) => window.render(t), i / FPS);
  await stage.screenshot({ path: join(tmp, `f${String(i).padStart(4, '0')}.png`), omitBackground: true });
}
await page.evaluate(() => window.render(4.7));
await stage.screenshot({ path: join(out, 'banner-static.png'), omitBackground: true });
await browser.close();

execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(tmp, 'f%04d.png'),
  '-vf', 'split[a][b];[a]palettegen=reserve_transparent=1:max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:alpha_threshold=128',
  '-loop', '0', join(out, 'banner.gif')]);
rmSync(tmp, { recursive: true, force: true });
console.log('wrote docs/art/banner.gif + docs/art/banner-static.png');
