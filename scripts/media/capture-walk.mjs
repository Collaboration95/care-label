// Capture the phone walkthrough (shot list (b)) as timestamped PNG frames.
//
//   node scripts/media/capture-walk.mjs [--base http://localhost:8787] [--out media/raw/walk]
//   node scripts/media/capture-walk.mjs cards [--out media/raw/walk-cards]
//
// `cards` renders scripts/media/frame.html once per beat (1920x1080 PNG with a
// transparent screen hole) for build-walkthrough.sh to lay over the phone.
//
// Drives `/?demo=1&clean=1` in a 390x844 @2x mobile viewport, paced to the
// locked beat times in media/SHOTLIST.md. Frames come from CDP
// Page.startScreencast (PNG, every frame) with their own timestamps; beat
// marks are written next to them so the compose step switches callouts at the
// moment each beat actually started. Beat 10 (soft fail) runs in a second,
// fresh browser context and is joined with a hard cut.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const MODE = args[0] === 'cards' ? 'cards' : 'capture';
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const BASE = arg('base', process.env.WALK_BASE || 'http://localhost:8787').replace(/\/$/, '');
const OUT = path.resolve(arg('out', MODE === 'cards' ? 'media/raw/walk-cards' : 'media/raw/walk'));
const FRAME_HTML = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'frame.html');
// Headless screencast ignores the emulated DPR; forcing it gives 780x1688 frames.
const LAUNCH = {
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--force-device-scale-factor=2', '--hide-scrollbars'],
};
const DEMO_URL = `${BASE}/?demo=1&clean=1`;
const FAIL_URL = `${BASE}/?demo=1&clean=1&fail=1`;

// Beat start times (s) from the shot list; END is the last frame.
const BEATS = [0, 5, 11, 19, 26, 33, 40, 46, 53, 59];
const END = 66;
// Delay between a callout appearing and the tap it describes.
const LEAD = 0.8;
// Frame cards: beats 1-9, then two for the safety coda (10 = while the fail
// example stitches, 11 = once the soft-fail screen is up).
const CARDS = 11;
// Real soft-fail frames recorded after the screen appears (the edit holds ~5 s).
const SOFT_HOLD = 6;

const CTX_OPTS = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'no-preference',
};

const now = () => Date.now() / 1000;

// Capture-only CSS (never shipped): no mobile tap-highlight boxes or focus
// rings, and no screen entrance fade (screenIn starts at opacity 0, which
// flashed a blank phone for one frame on every screen change).
const CAPTURE_CSS = `
  * { -webkit-tap-highlight-color: transparent !important; }
  *:focus, *:focus-visible { outline: none !important; }
  .screen-stage { animation: none !important; }
`;

// Tap a control, then drop focus so nothing stays highlighted.
async function tap(page, locator) {
  await locator.tap();
  await page.evaluate(() => document.activeElement?.blur());
}

class Recorder {
  constructor(page, dir, tag) {
    this.page = page;
    this.dir = dir;
    this.tag = tag;
    this.frames = [];
    this.n = 0;
    this.active = false;
  }
  async start() {
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
      try {
        await this.cdp.send('Page.screencastFrameAck', { sessionId });
      } catch {}
      if (!this.active) return;
      const file = `${this.tag}-${String(this.n++).padStart(5, '0')}.png`;
      fs.writeFileSync(path.join(this.dir, file), Buffer.from(data, 'base64'));
      this.frames.push({ file, ts: metadata.timestamp ?? now(), recv: now() });
    });
    this.active = true;
    await this.cdp.send('Page.startScreencast', {
      format: 'png',
      everyNthFrame: 1,
      maxWidth: 780,
      maxHeight: 1688,
    });
  }
  async stop() {
    this.active = false;
    try {
      await this.cdp.send('Page.stopScreencast');
    } catch {}
  }
}

async function prepPage(context, url) {
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  // Clean origin storage first so the clothesline starts empty.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: CAPTURE_CSS });
  await page.waitForSelector('[data-testid="screen-basket"]');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await page.waitForTimeout(400);
  return page;
}

async function playExample(page) {
  await tap(page, page.locator('[data-testid="voice-btn"]'));
  await page.waitForFunction(
    () => {
      const btn = document.querySelector('[data-testid="voice-btn"]');
      const ta = document.querySelector('[data-testid="ramble-input"]');
      return btn?.getAttribute('data-typing') === 'false' && (ta?.value?.length ?? 0) > 20;
    },
    null,
    { timeout: 20000 },
  );
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  const framesDir = path.join(OUT, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  try {
    const res = await fetch(BASE);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    throw new Error(`App not reachable at ${BASE}: ${e.message}`);
  }

  const browser = await chromium.launch(LAUNCH);
  const marks = {};
  let t0 = 0;
  const at = async (page, sec) => {
    const wait = (t0 + sec - now()) * 1000;
    if (wait > 0) await page.waitForTimeout(wait);
  };
  const mark = (beat) => {
    marks[beat] = now() - t0;
    console.log(`beat ${String(beat).padStart(2)} @ ${marks[beat].toFixed(2)}s`);
  };

  try {
    const ctxA = await browser.newContext(CTX_OPTS);
    const ctxB = await browser.newContext(CTX_OPTS);
    // Fail page is prepared up front, off camera: the ramble is typed before
    // the cut, so on camera beat 10 is Stitch → Preview my tag.
    const b = await prepPage(ctxB, FAIL_URL);
    await playExample(b);
    const a = await prepPage(ctxA, DEMO_URL);
    await a.bringToFront();

    const recA = new Recorder(a, framesDir, 'a');
    t0 = now();
    await recA.start();

    // 1 · Basket
    mark(1);

    // 2 · Play example
    await at(a, BEATS[1]);
    mark(2);
    await at(a, BEATS[1] + LEAD);
    await playExample(a);
    console.log(`   typing done @ ${(now() - t0).toFixed(2)}s`);

    // 3 · Stitch
    await at(a, BEATS[2]);
    mark(3);
    await at(a, BEATS[2] + LEAD);
    await tap(a, a.getByRole('button', { name: 'Stitch', exact: true }));
    await a.waitForSelector('[data-testid="looks-right-btn"]:not([disabled])', { timeout: 20000 });
    await a.evaluate(() => document.activeElement?.blur());
    console.log(`   stitched @ ${(now() - t0).toFixed(2)}s`);

    // 4 · Edit → Done
    await at(a, BEATS[3]);
    mark(4);
    await at(a, BEATS[3] + LEAD);
    await tap(a, a.locator('[data-testid="edit-toggle"]'));
    await a.waitForSelector('[data-testid="edit-panel"]', { timeout: 5000 });
    await a.evaluate(() => document.activeElement?.blur());
    // Rewrite the PLEASE DON'T line on camera: tap in, select all, type.
    await at(a, BEATS[3] + LEAD + 1.0);
    const dont = a.locator('[data-testid="edit-dont"]');
    await dont.tap();
    await dont.selectText();
    await a.waitForTimeout(350);
    await a.keyboard.type('Lecture me or ask why.', { delay: 60 });
    await a.waitForTimeout(250);
    await a.evaluate(() => document.activeElement?.blur());
    // Scroll the sheet to its end so the loop-in pills sit fully above Done.
    await a.evaluate(() => {
      const body = document.querySelector('.edit-sheet-body');
      body?.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
    });
    await a.waitForTimeout(1600); // scroll settles, then ~1 s hold
    console.log(`   edit typed @ ${(now() - t0).toFixed(2)}s`);
    await tap(a, a.locator('[data-testid="edit-done"]'));

    // 5 · Preview my tag
    await at(a, BEATS[4]);
    mark(5);
    await at(a, BEATS[4] + LEAD);
    await tap(a, a.locator('[data-testid="looks-right-btn"]'));
    await a.waitForSelector('[data-testid="screen-swap"]', { timeout: 15000 });
    await a.evaluate(() => document.activeElement?.blur());
    console.log(`   swap @ ${(now() - t0).toFixed(2)}s`);

    // 6 · View as Jie Wen
    await at(a, BEATS[5]);
    mark(6);
    await at(a, BEATS[5] + LEAD);
    await tap(a, a.locator('[data-testid="view-as-friend-btn"]'));
    await a.waitForSelector('[data-testid="screen-friend-chat"]', { timeout: 5000 });
    await a.evaluate(() => document.activeElement?.blur());

    // 7 · Save Kai's tag → Clothesline
    await at(a, BEATS[6]);
    mark(7);
    await at(a, BEATS[6] + LEAD);
    await tap(a, a.locator('[data-testid="save-clothesline-btn"]'));
    await a.waitForSelector('[data-testid="screen-clothesline"]', { timeout: 10000 });
    await a.evaluate(() => document.activeElement?.blur());

    // 8 · Open Kai → Move card
    await at(a, BEATS[7]);
    mark(8);
    await at(a, BEATS[7] + LEAD);
    await tap(a, a.locator('[data-testid^="clothesline-tag-saved-"]').first());
    await a.waitForSelector('[data-testid="screen-move"]', { timeout: 10000 });
    await a.evaluate(() => document.activeElement?.blur());

    // 9 · I checked in
    await at(a, BEATS[8]);
    mark(9);
    await at(a, BEATS[8] + LEAD);
    await tap(a, a.locator('[data-testid="checkin-btn"]'));
    await a.waitForSelector('[data-testid="checkin-stamp"]', { timeout: 5000 });
    await a.evaluate(() => document.activeElement?.blur());

    // 10 · Soft fail (hard cut to the fresh &fail=1 page)
    await at(a, BEATS[9]);
    await recA.stop();
    await b.bringToFront();
    await b.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const recB = new Recorder(b, framesDir, 'b');
    await recB.start();
    mark(10);
    await at(b, BEATS[9] + LEAD);
    // Coda marks let build-walkthrough.sh cut the stitching wait
    // (failStitchTap -> failStitched) and switch callouts at softFail.
    const coda = {};
    coda.failStitchTap = now() - t0;
    await tap(b, b.getByRole('button', { name: 'Stitch', exact: true }));
    await b.waitForSelector('[data-testid="looks-right-btn"]:not([disabled])', { timeout: 20000 });
    await b.evaluate(() => document.activeElement?.blur());
    coda.failStitched = now() - t0;
    console.log(`   fail stitched @ ${coda.failStitched.toFixed(2)}s`);
    await b.waitForTimeout(700);
    coda.failPreviewTap = now() - t0;
    await tap(b, b.locator('[data-testid="looks-right-btn"]'));
    await b.waitForSelector('[data-testid="soft-fail-screen"]', { timeout: 15000 });
    await b.evaluate(() => document.activeElement?.blur());
    const softAt = now() - t0;
    coda.softFail = softAt;
    console.log(`   soft-fail screen @ ${softAt.toFixed(2)}s`);
    // Record SOFT_HOLD s of the still soft-fail screen.
    const end = Math.max(END, softAt + SOFT_HOLD);
    await at(b, end);
    await recB.stop();

    const toRel = (f) => ({ file: f.file, t: f.ts - t0 });
    const framesA = recA.frames.map(toRel).filter((f) => f.t < marks[10]);
    const framesB = recB.frames.map(toRel);
    if (!framesA.length || !framesB.length) throw new Error('No frames captured');
    // First frame anchors at 0; first B frame anchors at the cut.
    framesA[0].t = 0;
    framesB[0].t = Math.min(framesB[0].t, marks[10]);
    const frames = [...framesA, ...framesB.filter((f, i) => i === 0 || f.t > marks[10])];
    for (let i = 1; i < frames.length; i++) {
      if (frames[i].t < frames[i - 1].t) frames[i].t = frames[i - 1].t;
    }

    const meta = {
      base: BASE,
      capturedAt: new Date().toISOString(),
      end: end,
      marks,
      coda,
      softFailAt: softAt,
      frames,
    };
    fs.writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify(meta, null, 2));
    console.log(`frames: ${framesA.length} + ${framesB.length}, end ${end.toFixed(2)}s → ${OUT}`);
    await ctxA.close();
    await ctxB.close();
  } finally {
    await browser.close();
  }
}

async function cards() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ ...LAUNCH, args: ['--hide-scrollbars'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    for (let beat = 1; beat <= CARDS; beat++) {
      await page.goto(`file://${FRAME_HTML}?beat=${beat}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const ok = await page.evaluate(() => document.fonts.check('600 80px Fredoka'));
      if (!ok) throw new Error('Fredoka did not load for frame.html (network?)');
      await page.screenshot({ path: path.join(OUT, `beat-${String(beat).padStart(2, '0')}.png`), omitBackground: true });
    }
    console.log(`cards: ${CARDS} → ${OUT}`);
  } finally {
    await browser.close();
  }
}

(MODE === 'cards' ? cards() : main()).catch((err) => {
  console.error(err);
  process.exit(1);
});
