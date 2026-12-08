import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 5184;
const BASE_URL = `http://localhost:${PORT}`;
const DEMO_URL = `${BASE_URL}/?demo=1&clean=1`;
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS_DIR = path.resolve(process.cwd(), 'shots');
const HEAVY_TEXT = "I'm so done, I can't do this anymore";

async function isListening() {
  try {
    const res = await fetch(BASE_URL);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isListening()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Vite on ${BASE_URL}`);
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });

  let serverProc = null;
  if (!(await isListening())) {
    serverProc = spawn('npx', ['vite', '--port', String(PORT)], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });
    serverProc.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      if (text.trim()) process.stderr.write(`[vite] ${text}`);
    });
    await waitForServer();
  }

  const errors = [];
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  async function shot(page, name) {
    const file = path.join(SHOTS_DIR, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(`saved shots/${name}.png`);
  }

  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    // 01: Basket
    await page.goto(DEMO_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="screen-basket"]');
    await page.waitForTimeout(250);
    await shot(page, '01-basket');

    // 02: Voice-typed ramble
    await page.click('[data-testid="voice-btn"]');
    await page.waitForFunction(() => {
      const btn = document.querySelector('[data-testid="voice-btn"]');
      const ta = document.querySelector('[data-testid="ramble-input"]');
      return btn?.getAttribute('data-typing') === 'false' && (ta?.value?.length ?? 0) > 20;
    }, { timeout: 15000 });
    await page.waitForTimeout(150);
    await shot(page, '02-voice-ramble');

    // 03: Stitch (wait for gate + stitch animation)
    await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="screen-stitch"]', { timeout: 10000 });
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '03-stitch');

    // 04: Swap
    await page.click('[data-testid="looks-right-btn"]');
    await page.waitForSelector('[data-testid="screen-swap"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '04-swap');

    // 05: Clothesline
    await page.click('[data-testid="save-clothesline-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '05-clothesline');

    // 06: Move
    await page.locator('[data-testid^="clothesline-tag-"]').first().click();
    await page.waitForSelector('[data-testid="screen-move"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '06-move');

    // 07: Did it
    await page.click('[data-testid="did-it-btn"]');
    await page.waitForSelector('[data-testid="done-stamp"]', { timeout: 5000 });
    await page.waitForTimeout(250);
    await shot(page, '07-did-it');

    // 08: This feels heavy
    await page.click('[data-testid="heavy-btn"]');
    await page.waitForSelector('[data-testid="heavy-sheet"]', { timeout: 5000 });
    await page.waitForTimeout(200);
    await shot(page, '08-heavy-sheet');

    // 09: Safety sheet
    await page.click('[data-testid="heavy-to-safety"]');
    await page.waitForSelector('[data-testid="safety-sheet"]', { timeout: 5000 });
    await page.waitForTimeout(200);
    await shot(page, '09-safety-sheet');

    // 10: Just vibes path
    await page.click('[data-testid="safety-close"]');
    await page.click('[data-testid="dot-basket"]');
    await page.waitForSelector('[data-testid="screen-basket"]');
    await page.click('[data-testid="vibes-btn"]');
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '10-just-vibes');

    // 11: Heavy ramble -> StillScreen
    await page.click('[data-testid="dot-basket"]');
    await page.waitForSelector('[data-testid="screen-basket"]');
    await page.fill('[data-testid="ramble-input"]', HEAVY_TEXT);
    await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="still-screen"]', { timeout: 10000 });
    await page.waitForTimeout(200);
    await shot(page, '11-still-screen');

    // Back from StillScreen + verify URL #l=... fragment import path
    await page.click('[data-testid="still-back"]');
    await page.waitForSelector('[data-testid="screen-basket"]', { timeout: 5000 });
    const samplePayload = Buffer.from(
      JSON.stringify({
        owner: 'Mei',
        mine: ['listen'],
        move: 'Sit with me at the canteen.',
        jio: "Still invite me even if I'm quiet.",
        dont: "Don't ask if I'm okay ten times.",
        loopIn: { kind: 'none' },
        source: 'ramble',
      }),
    ).toString('base64url');
    await page.goto(`${DEMO_URL}#l=${samplePayload}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="shared-tag-view"]', { timeout: 5000 });
    await page.click('[data-testid="shared-save-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 5000 });

    await context.close();

    // 12: Desktop 1440x900
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const desktopPage = await desktopCtx.newPage();
    desktopPage.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`desktop console.error: ${msg.text()}`);
      }
    });
    desktopPage.on('pageerror', (err) => {
      errors.push(`desktop pageerror: ${err.message}`);
    });
    await desktopPage.goto(DEMO_URL, { waitUntil: 'networkidle' });
    await desktopPage.waitForSelector('[data-testid="screen-basket"]');
    await desktopPage.waitForTimeout(250);
    await shot(desktopPage, '12-desktop');
    await desktopCtx.close();
  } finally {
    await browser.close();
    if (serverProc) {
      serverProc.kill('SIGTERM');
    }
  }

  if (errors.length > 0) {
    console.error('Console/page errors detected:');
    for (const err of errors) console.error('  -', err);
    process.exit(1);
  }

  console.log('All shots captured with zero console/page errors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
