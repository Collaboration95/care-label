import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DEFAULT_PORT = Number(process.env.SHOTS_PORT || 5184);
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS_DIR = path.resolve(process.cwd(), 'shots');
const HEAVY_TEXT = "I'm so done, I can't do this anymore";

async function findFreePort(preferred) {
  if (!(await isListening(`http://localhost:${preferred}`))) {
    const canBind = await new Promise((resolve) => {
      const srv = net.createServer();
      srv.unref();
      srv.on('error', () => resolve(false));
      srv.listen(preferred, () => srv.close(() => resolve(true)));
    });
    if (canBind) return preferred;
  }
  return new Promise((resolve, reject) => {
    const fallback = net.createServer();
    fallback.unref();
    fallback.on('error', reject);
    fallback.listen(0, () => {
      const addr = fallback.address();
      const port = typeof addr === 'object' && addr ? addr.port : 5194;
      fallback.close(() => resolve(port));
    });
  });
}

async function isListening(baseUrl) {
  try {
    const res = await fetch(baseUrl);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForServer(baseUrl, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isListening(baseUrl)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Vite on ${baseUrl}`);
}

function assert(cond, message) {
  if (!cond) throw new Error(`Assertion failed: ${message}`);
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });

  // Clean old round-1 screenshots so shots/ reflects current flow.
  for (const file of fs.readdirSync(SHOTS_DIR)) {
    if (file.endsWith('.png')) {
      fs.unlinkSync(path.join(SHOTS_DIR, file));
    }
  }

  const port = await findFreePort(DEFAULT_PORT);
  const BASE_URL = `http://localhost:${port}`;
  const DEMO_URL = `${BASE_URL}/?demo=1&clean=1`;
  const FAIL_URL = `${BASE_URL}/?demo=1&clean=1&fail=1`;

  const serverProc = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  serverProc.stderr?.on('data', (chunk) => {
    const text = chunk.toString();
    if (text.trim()) process.stderr.write(`[vite] ${text}`);
  });
  await waitForServer(BASE_URL);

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

    // 01: Basket (empty)
    await page.goto(DEMO_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="screen-basket"]');
    await page.waitForTimeout(250);
    await shot(page, '01-basket');

    // 02: Play example ramble + Save draft
    await page.click('[data-testid="voice-btn"]');
    await page.waitForFunction(() => {
      const btn = document.querySelector('[data-testid="voice-btn"]');
      const ta = document.querySelector('[data-testid="ramble-input"]');
      return btn?.getAttribute('data-typing') === 'false' && (ta?.value?.length ?? 0) > 20;
    }, { timeout: 15000 });
    await page.click('[data-testid="pass-btn"]');
    await page.waitForSelector('[data-testid="pass-note"]');
    await page.waitForTimeout(150);
    await shot(page, '02-voice-ramble');

    // 03: Stitch (wait for gate + stitch animation)
    await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="screen-stitch"]', { timeout: 10000 });
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '03-stitch');

    // 04: Edit panel + loop-in consent
    await page.click('[data-testid="edit-toggle"]');
    await page.waitForSelector('[data-testid="edit-panel"]', { timeout: 5000 });
    // Checkbox must not exist before choosing a loop-in option
    assert(
      (await page.locator('[data-testid="share-loopin-checkbox"]').count()) === 0,
      'shareLoopIn checkbox should be hidden before a loop-in choice',
    );
    await page.click('[data-testid="loop-counsellor"]');
    await page.waitForSelector('[data-testid="share-loopin-checkbox"]', { timeout: 3000 });
    // Checkbox must start unchecked
    assert(
      !(await page.locator('[data-testid="share-loopin-checkbox"]').isChecked()),
      'shareLoopIn checkbox must start unchecked',
    );
    await page.click('[data-testid="share-loopin-checkbox"]');
    assert(
      await page.locator('[data-testid="share-loopin-checkbox"]').isChecked(),
      'shareLoopIn checkbox should be checked after tap',
    );
    // Scroll edit sheet body to bottom so loop-in consent is clearly visible in shot
    await page.evaluate(() => {
      const body = document.querySelector('.edit-sheet-body');
      if (body) body.scrollTop = body.scrollHeight;
    });
    await page.waitForTimeout(200);
    await shot(page, '04-edit-panel');
    await page.click('[data-testid="edit-done"]');
    await page.waitForTimeout(150);

    // 05: Swap (owner preview)
    await page.click('[data-testid="looks-right-btn"]');
    await page.waitForSelector('[data-testid="screen-swap"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '05-swap');

    // 06: Friend chat ("View as Jie Wen ->")
    await page.click('[data-testid="view-as-friend-btn"]');
    await page.waitForSelector('[data-testid="screen-friend-chat"]', { timeout: 5000 });
    await page.waitForTimeout(250);
    await shot(page, '06-friend-chat');

    // 07: Clothesline (Kai first, demo friends after)
    await page.click('[data-testid="save-clothesline-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 10000 });
    const firstTagId = await page
      .locator('[data-testid^="clothesline-tag-"]')
      .first()
      .getAttribute('data-testid');
    assert(firstTagId === 'clothesline-tag-saved-kai', `Expected Kai first, got ${firstTagId}`);
    await page.waitForTimeout(250);
    await shot(page, '07-clothesline');

    // 08: Move card (Kai)
    await page.locator('[data-testid^="clothesline-tag-"]').first().click();
    await page.waitForSelector('[data-testid="screen-move"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '08-move');

    // 09: Add a calendar reminder ("Open the calendar file to add your reminder.")
    await page.click('[data-testid="remind-btn"]');
    await page.waitForSelector('[data-testid="move-confirmation"]', { timeout: 5000 });
    const confirmText = (await page.locator('[data-testid="move-voice"]').textContent())?.trim();
    assert(
      confirmText === 'Open the calendar file to add your reminder.',
      `Expected 'Open the calendar file to add your reminder.', got '${confirmText}'`,
    );
    await page.waitForTimeout(250);
    await shot(page, '09-did-it');

    // 10: This feels heavy sheet (shared loopIn)
    await page.click('[data-testid="heavy-btn"]');
    await page.waitForSelector('[data-testid="heavy-sheet"]', { timeout: 5000 });
    const inertDuringHeavy = await page.evaluate(
      () => document.querySelector('.phone-content')?.inert === true,
    );
    assert(inertDuringHeavy, 'Background .phone-content must be inert while HeavySheet is open');
    await page.waitForTimeout(200);
    await shot(page, '10-heavy-sheet');

    // 11: Safety sheet ("Talk to someone now")
    await page.click('[data-testid="heavy-to-safety"]');
    await page.waitForSelector('[data-testid="safety-sheet"]', { timeout: 5000 });
    await page.waitForTimeout(200);
    const help995Box = await page.locator('[data-testid="help-995"]').boundingBox();
    assert(help995Box && help995Box.y < 200, `help-995 must start within top 200px, got y=${help995Box?.y}`);
    assert(help995Box && help995Box.height >= 52, `help-995 must be >=52px tall, got ${help995Box?.height}`);
    const inertDuringSafety = await page.evaluate(
      () => document.querySelector('.phone-content')?.inert === true,
    );
    assert(inertDuringSafety, 'Background .phone-content must be inert while SafetySheet is open');
    await shot(page, '11-safety-sheet');

    // Test Tab trap + Escape closes SafetySheet and restores focus
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const insideDialog = await page.evaluate(() => {
        const dialog = document.querySelector('[data-testid="safety-sheet"]');
        return Boolean(dialog && dialog.contains(document.activeElement));
      });
      assert(insideDialog, `Tab #${i + 1} escaped SafetySheet`);
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="safety-sheet"]', { state: 'detached', timeout: 3000 });
    const focusAfterSafety = await page.evaluate(
      () => document.activeElement?.getAttribute('data-testid'),
    );
    assert(
      focusAfterSafety === 'heavy-to-safety',
      `Expected focus on heavy-to-safety after SafetySheet Escape, got ${focusAfterSafety}`,
    );
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="heavy-sheet"]', { state: 'detached', timeout: 3000 });
    const focusAfterHeavy = await page.evaluate(
      () => document.activeElement?.getAttribute('data-testid'),
    );
    assert(
      focusAfterHeavy === 'heavy-btn',
      `Expected focus on heavy-btn after HeavySheet Escape, got ${focusAfterHeavy}`,
    );

    // Verify per-tag Remove works on MoveScreen
    await page.click('[data-testid="remove-tag-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 5000 });
    const afterRemoveCount = await page.locator('[data-testid="clothesline-tag-saved-kai"]').count();
    assert(afterRemoveCount === 0, 'Kai tag should be removed after tapping Remove');

    // Verify Priya's demo friend has shared counsellor loopIn & Haziq has unshared contact
    await page.click('[data-testid="clothesline-tag-demo-priya"]');
    await page.waitForSelector('[data-testid="screen-move"]', { timeout: 5000 });
    await page.click('[data-testid="heavy-btn"]');
    await page.waitForSelector('[data-testid="heavy-loopin"]', { timeout: 5000 });
    const priyaHeavyText = await page.locator('[data-testid="heavy-loopin"]').textContent();
    assert(
      priyaHeavyText?.includes('Priya chose: School counsellor') &&
        priyaHeavyText?.includes('Ask Priya to reach out together.'),
      `Unexpected Priya heavy text: ${priyaHeavyText}`,
    );
    await page.click('[data-testid="heavy-close"]');
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 5000 });

    await page.click('[data-testid="clothesline-tag-demo-haziq"]');
    await page.waitForSelector('[data-testid="screen-move"]', { timeout: 5000 });
    await page.click('[data-testid="heavy-btn"]');
    await page.waitForSelector('[data-testid="heavy-loopin-empty"]', { timeout: 5000 });
    const haziqHeavyText = await page.locator('[data-testid="heavy-loopin-empty"]').textContent();
    assert(
      haziqHeavyText?.includes('You can ask someone you trust for help.'),
      `Unexpected Haziq heavy text: ${haziqHeavyText}`,
    );
    await page.click('[data-testid="heavy-close"]');
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 5000 });

    // Navigate back to Basket via Back buttons -> Just vibes
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-friend-chat"]', { timeout: 5000 });
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-swap"]', { timeout: 5000 });
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-stitch"]', { timeout: 5000 });
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-basket"]', { timeout: 5000 });

    // 12: Just vibes path
    await page.click('[data-testid="vibes-btn"]');
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 10000 });
    await page.waitForTimeout(250);
    await shot(page, '12-just-vibes');

    // 13: Heavy ramble -> StillScreen ("Talk to someone now" gate)
    await page.click('[data-testid="back-btn"]');
    await page.waitForSelector('[data-testid="screen-basket"]', { timeout: 5000 });
    await page.fill('[data-testid="ramble-input"]', HEAVY_TEXT);
    await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="still-screen"]', { timeout: 10000 });
    await page.waitForTimeout(200);
    await shot(page, '13-still-screen');

    // Back to draft from StillScreen
    await page.click('[data-testid="still-back"]');
    await page.waitForSelector('[data-testid="screen-basket"]', { timeout: 5000 });

    // 14: Soft "Couldn't check that one." screen via ?demo=1&clean=1&fail=1
    await page.goto(FAIL_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="screen-basket"]');
    await page.click('[data-testid="voice-btn"]');
    await page.waitForFunction(() => {
      const btn = document.querySelector('[data-testid="voice-btn"]');
      const ta = document.querySelector('[data-testid="ramble-input"]');
      return btn?.getAttribute('data-typing') === 'false' && (ta?.value?.length ?? 0) > 20;
    }, { timeout: 15000 });
    await page.click('[data-testid="stitch-btn"]');
    await page.waitForSelector('[data-testid="stitch-controls"]', { timeout: 10000 });
    await page.click('[data-testid="looks-right-btn"]');
    await page.waitForSelector('[data-testid="soft-fail-screen"]', { timeout: 10000 });
    await page.waitForTimeout(200);
    await shot(page, '14-soft-fail');

    // Verify URL #l=... fragment import path
    const samplePayload = Buffer.from(
      JSON.stringify({
        owner: 'Mei',
        mine: ['listen'],
        move: 'Sit with me at the canteen.',
        jio: "Still invite me even if I'm quiet.",
        dont: "Don't ask if I'm okay ten times.",
        ask: 'Want me to come sit with you?',
        loopIn: { kind: 'none' },
        shareLoopIn: false,
        source: 'ramble',
      }),
    ).toString('base64url');
    await page.goto(`${DEMO_URL}#l=${samplePayload}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="shared-tag-view"]', { timeout: 5000 });
    await page.click('[data-testid="shared-save-btn"]');
    await page.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 5000 });

    await context.close();

    // 15: Desktop 1440x900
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
    await shot(desktopPage, '15-desktop');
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
