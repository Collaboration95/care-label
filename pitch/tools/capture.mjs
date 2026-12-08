// Deck capture: the app's golden flow against a URL (default: live) at 390x844 @2x, plus the Stage view.
// Usage (from the repo root): node pitch/tools/capture.mjs [baseUrl] [outDir]
// Every step is tolerant: a step whose selector changed is skipped and reported, the rest still run.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = (process.argv[2] || 'https://care-label.54-251-104-130.sslip.io').replace(/\/$/, '');
const OUT = path.resolve(process.argv[3] || 'pitch/shared/screens');
const DEMO = `${BASE}/?demo=1&clean=1`;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HEAVY = "I'm so done, I can't do this anymore";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const skipped = [];
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
const step = async (name, fn) => { try { await fn(); } catch (e) { skipped.push(`${name}: ${e.message.split('\n')[0]}`); } };

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(DEMO, { waitUntil: 'networkidle' });
  await step('01-basket', async () => { await page.waitForSelector('[data-testid="screen-basket"]'); await page.waitForTimeout(300); await shot(page, '01-basket'); });
  await step('02-ramble', async () => {
    await page.click('[data-testid="voice-btn"]');
    await page.waitForFunction(() => {
      const b = document.querySelector('[data-testid="voice-btn"]'); const t = document.querySelector('[data-testid="ramble-input"]');
      return b?.getAttribute('data-typing') === 'false' && (t?.value?.length ?? 0) > 20;
    }, { timeout: 20000 });
    await page.waitForTimeout(200); await shot(page, '02-ramble');
  });
  await step('03-stitching', async () => {
    await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="screen-stitch"]', { timeout: 10000 });
    await page.waitForTimeout(700); await shot(page, '03a-stitching');
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 15000 });
    await page.waitForTimeout(400); await shot(page, '03-stitched');
  });
  await step('04-swap', async () => { await page.click('[data-testid="looks-right-btn"]'); await page.waitForSelector('[data-testid="screen-swap"]', { timeout: 10000 }); await page.waitForTimeout(300); await shot(page, '04-swap'); });
  await step('05-clothesline', async () => { await page.click('[data-testid="save-clothesline-btn"]'); await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 10000 }); await page.waitForTimeout(300); await shot(page, '05-clothesline'); });
  await step('06-move', async () => { await page.locator('[data-testid^="clothesline-tag-"]').first().click(); await page.waitForSelector('[data-testid="screen-move"]', { timeout: 10000 }); await page.waitForTimeout(300); await shot(page, '06-move'); });
  await step('07-did-it', async () => { await page.click('[data-testid="did-it-btn"]'); await page.waitForSelector('[data-testid="done-stamp"]', { timeout: 5000 }); await page.waitForTimeout(400); await shot(page, '07-did-it'); });
  await step('08-heavy', async () => { await page.click('[data-testid="heavy-btn"]'); await page.waitForSelector('[data-testid="heavy-sheet"]', { timeout: 5000 }); await page.waitForTimeout(250); await shot(page, '08-heavy'); });
  await step('09-help', async () => { await page.click('[data-testid="heavy-to-safety"]'); await page.waitForSelector('[data-testid="safety-sheet"]', { timeout: 5000 }); await page.waitForTimeout(250); await shot(page, '09-help'); });
  await step('10-vibes', async () => {
    await page.click('[data-testid="safety-close"]'); await page.click('[data-testid="dot-basket"]');
    await page.waitForSelector('[data-testid="screen-basket"]'); await page.click('[data-testid="vibes-btn"]');
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 10000 }); await page.waitForTimeout(300); await shot(page, '10-vibes');
  });
  await step('11-still', async () => {
    await page.click('[data-testid="dot-basket"]'); await page.waitForSelector('[data-testid="screen-basket"]');
    await page.fill('[data-testid="ramble-input"]', HEAVY); await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="still-screen"]', { timeout: 10000 }); await page.waitForTimeout(250); await shot(page, '11-still');
  });
  await ctx.close();

  // Stage view: two phones on one 16:9 screen (owner left, friend right)
  const sctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const sp = await sctx.newPage();
  await step('20-stage', async () => {
    await sp.goto(`${BASE}/?stage=1&demo=1&clean=1`, { waitUntil: 'networkidle' });
    await sp.waitForTimeout(1200); await shot(sp, '20-stage');
  });
  await sctx.close();
} finally {
  await browser.close();
}
if (skipped.length) { console.log('SKIPPED:'); skipped.forEach((s) => console.log('  -', s)); }
