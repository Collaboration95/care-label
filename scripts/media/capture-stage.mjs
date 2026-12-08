// Captures the projector Stage (/?stage=1) as two CFR 30 fps clips for the demo video:
//   media/raw/stage-story.mp4  (Replay take, ends 2.5 s after "See you at lunch.")
//   media/raw/stage-safety.mp4 (Safety gate take, ends after the still screen has held SAFETY_HOLD_MS)
// Method: CDP Page.startScreencast (PNG, every frame) with per-frame timestamps, then an ffmpeg
// concat list with per-frame durations -> fps=30. Fallback (--record-video): Playwright recordVideo.
// Usage: node scripts/media/capture-stage.mjs [--url http://localhost:8787] [--record-video]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const RAW = path.join(ROOT, 'media', 'raw');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const argv = process.argv.slice(2);
const argVal = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const BASE = argVal('--url', process.env.STAGE_URL || 'http://localhost:8787');
const USE_RECORD_VIDEO = argv.includes('--record-video');

const W = 1920;
const H = 1080;
const PRE_ROLL_MS = 300; // idle Stage before the Replay click (no blank first frame)
const PAYOFF_TEXT = 'See you at lunch.';
const PAYOFF_HOLD_MS = 4500; // payoff DOM holds both captions from the ask beat; "See you at lunch." lands ~1.2 s later
const STORY_TIMEOUT_MS = 40000;
const SAFETY_HOLD_MS = Number(argVal('--safety-hold', 8000)); // SHOTLIST: hold the still screen ~8 s
const SAFETY_TIMEOUT_MS = 25000;
const SAFETY_TAIL_MS = 250; // a few frames after the hold so the cut never lands on a transition

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('capture:', ...a);

function ff(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

/** PSNR (dB) between two frames; Infinity when identical. */
function psnr(a, b) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', a, '-i', b, '-lavfi', 'psnr', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const m = /average:(inf|[\d.]+)/.exec(r.stderr || '');
  if (!m) return Infinity;
  return m[1] === 'inf' ? Infinity : Number(m[1]);
}

async function waitFor(fn, timeoutMs, label, pollMs = 50) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await fn()) return Date.now();
    await sleep(pollMs);
  }
  throw new Error(`timed out waiting for ${label}`);
}

async function leftFrame(page) {
  const handle = await page.$('[data-testid="stage-left-iframe"]');
  return handle ? handle.contentFrame() : null;
}

async function iframeHas(page, selector) {
  try {
    const fr = await leftFrame(page);
    return fr ? Boolean(await fr.$(selector)) : false;
  } catch {
    return false;
  }
}

async function waitReady(page) {
  await page.waitForSelector('[data-testid="stage-replay-btn"]', { timeout: 20000, state: 'attached' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await waitFor(() => iframeHas(page, '[data-testid="ramble-input"]'), 20000, 'iframe Basket');
  const fr = await leftFrame(page);
  await fr.evaluate(() => document.fonts.ready.then(() => true));
  const fontsOk = await page.evaluate(() => document.fonts.check('600 24px Fredoka'));
  const iframeFontsOk = await fr.evaluate(() => document.fonts.check('600 16px Fredoka'));
  if (!fontsOk || !iframeFontsOk) throw new Error(`Fredoka not loaded (page ${fontsOk}, iframe ${iframeFontsOk})`);
  // Let first paint after fonts settle (Peggy idle anim etc.).
  await sleep(800);
}

// Click via DOM so the (invisible, headless) mouse never moves onto the button: no hover state.
async function domClick(page, testId) {
  const ok = await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return false;
    el.click();
    return true;
  }, testId);
  if (!ok) throw new Error(`button ${testId} not found`);
}

async function payoffShown(page) {
  return page.evaluate(
    (t) => (document.querySelector('[data-testid="stage-payoff"]')?.textContent || '').includes(t),
    PAYOFF_TEXT,
  );
}

/** Build a CFR 30 fps H.264 (near-lossless intermediate) from timestamped frames in [t0, t1]. */
function framesToClip(frames, t0, t1, outPath, listPath) {
  // Last frame at or before t0 becomes the first frame (screencast only emits on change).
  let startIdx = 0;
  for (let i = 0; i < frames.length; i++) if (frames[i].ts <= t0) startIdx = i;
  const sel = [];
  for (let i = startIdx; i < frames.length && frames[i].ts < t1; i++) sel.push(frames[i]);
  if (!sel.length) throw new Error(`no frames for ${path.basename(outPath)}`);
  const lines = ['ffconcat version 1.0'];
  for (let i = 0; i < sel.length; i++) {
    const start = Math.max(sel[i].ts, t0);
    const end = i + 1 < sel.length ? sel[i + 1].ts : t1;
    const dur = Math.max(0.001, end - start);
    lines.push(`file '${sel[i].file}'`, `duration ${dur.toFixed(6)}`);
  }
  lines.push(`file '${sel[sel.length - 1].file}'`); // concat demuxer needs the last entry repeated
  fs.writeFileSync(listPath, lines.join('\n') + '\n');
  const total = t1 - t0;
  ff([
    '-f', 'concat', '-safe', '0', '-i', listPath,
    // tpad clones the last frame so the clip is exactly `total` long (no scaling of any kind).
    '-vf', 'fps=30,tpad=stop_mode=clone:stop_duration=2', '-t', total.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '10', '-pix_fmt', 'yuv420p', '-r', '30',
    outPath,
  ]);
  const gaps = [];
  for (let i = 1; i < sel.length; i++) gaps.push(sel[i].ts - sel[i - 1].ts);
  gaps.sort((a, b) => a - b);
  const pct = (p) => (gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(p * gaps.length))] : 0);
  log(
    `${path.basename(outPath)}: ${total.toFixed(2)}s from ${sel.length} frames; ` +
      `gap p50 ${(pct(0.5) * 1000).toFixed(0)}ms p95 ${(pct(0.95) * 1000).toFixed(0)}ms max ${(pct(1) * 1000).toFixed(0)}ms`,
  );
  return { total, frames: sel.length, p95: pct(0.95) };
}

async function runTakes(page, nowTs) {
  // Story
  const tStoryStart = nowTs() - PRE_ROLL_MS / 1000;
  await sleep(PRE_ROLL_MS);
  const tReplay = nowTs();
  await domClick(page, 'stage-replay-btn');
  log('Replay clicked');
  await sleep(1500); // the old payoff (if any) clears on replay
  await waitFor(() => payoffShown(page), STORY_TIMEOUT_MS, 'payoff text');
  const tPayoff = nowTs();
  log(`payoff at +${(tPayoff - tReplay).toFixed(2)}s`);
  await sleep(PAYOFF_HOLD_MS);
  const tStoryEnd = nowTs();

  // Safety
  await domClick(page, 'stage-safety-gate-btn');
  const tSafety = nowTs();
  log('Safety gate clicked');
  await sleep(400);
  await waitFor(() => iframeHas(page, '[data-testid="still-screen"]'), SAFETY_TIMEOUT_MS, 'still screen');
  const tStill = nowTs();
  log(`still screen at +${(tStill - tSafety).toFixed(2)}s`);
  await sleep(SAFETY_HOLD_MS + SAFETY_TAIL_MS);
  const tSafetyEnd = nowTs() - SAFETY_TAIL_MS / 1000;
  return { tStoryStart, tStoryEnd, tSafety, tSafetyEnd };
}

async function captureScreencast() {
  const framesDir = path.join(RAW, 'stage-frames');
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] });
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${BASE}/?stage=1&record=1`, { waitUntil: 'networkidle' });
  await waitReady(page);
  await page.mouse.move(W - 1, 0); // parked; headless draws no cursor anyway

  const cdp = await context.newCDPSession(page);
  const frames = [];
  const writes = [];
  let lastTs = 0;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const ts = metadata.timestamp; // seconds (wall clock)
    lastTs = ts;
    const file = path.join(framesDir, `f${String(frames.length).padStart(5, '0')}.png`);
    frames.push({ ts, file });
    writes.push(fs.promises.writeFile(file, Buffer.from(data, 'base64')));
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: W, maxHeight: H });
  await waitFor(() => frames.length > 0, 5000, 'first screencast frame');
  // Map wall clock to the screencast clock using the first frame's offset.
  const offset = frames[0].ts - Date.now() / 1000;
  const nowTs = () => Date.now() / 1000 + offset;
  log(`screencast clock offset ${(offset * 1000).toFixed(0)}ms`);

  const marks = await runTakes(page, nowTs);
  await sleep(300);
  await cdp.send('Page.stopScreencast');
  await Promise.all(writes);
  await browser.close();
  log(`${frames.length} frames captured (last ts ${lastTs.toFixed(2)})`);

  const story = framesToClip(frames, marks.tStoryStart, marks.tStoryEnd, path.join(RAW, 'stage-story.mp4'), path.join(RAW, 'stage-story.ffconcat'));
  // Start the safety clip on the Stage's own cut: the first frame after the click that differs
  // from what was on screen at the click (otherwise ~4 frames of the old payoff lead in).
  // "Differs" = PSNR vs the click frame below 30 dB (a button state change scores far higher).
  let tSafetyCut = marks.tSafety + 0.15;
  const atClick = frames.filter((f) => f.ts <= marks.tSafety).pop();
  if (atClick) {
    const cands = frames.filter((f) => f.ts > marks.tSafety && f.ts < marks.tSafety + 1.0);
    const cut = cands.find((f) => psnr(atClick.file, f.file) < 30);
    if (cut) tSafetyCut = cut.ts;
  }
  log(`safety cut at +${((tSafetyCut - marks.tSafety) * 1000).toFixed(0)}ms after click`);
  const safety = framesToClip(frames, tSafetyCut, marks.tSafetyEnd, path.join(RAW, 'stage-safety.mp4'), path.join(RAW, 'stage-safety.ffconcat'));
  return { story, safety };
}

async function captureRecordVideo() {
  const vidDir = path.join(RAW, 'stage-video');
  fs.rmSync(vidDir, { recursive: true, force: true });
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] });
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
    recordVideo: { dir: vidDir, size: { width: W, height: H } },
  });
  const page = await context.newPage();
  const t0 = Date.now() / 1000;
  await page.goto(`${BASE}/?stage=1&record=1`, { waitUntil: 'networkidle' });
  await waitReady(page);
  await page.mouse.move(W - 1, 0);
  const marks = await runTakes(page, () => Date.now() / 1000 - t0);
  await sleep(300);
  await context.close();
  await browser.close();
  const webm = fs.readdirSync(vidDir).find((f) => f.endsWith('.webm'));
  const src = path.join(vidDir, webm);
  const cut = (a, b, out) =>
    ff(['-ss', a.toFixed(3), '-i', src, '-t', (b - a).toFixed(3), '-vf', 'fps=30', '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv420p', out]);
  cut(marks.tStoryStart, marks.tStoryEnd, path.join(RAW, 'stage-story.mp4'));
  cut(marks.tSafety, marks.tSafetyEnd, path.join(RAW, 'stage-safety.mp4'));
  log('recordVideo fallback used');
}

async function main() {
  fs.mkdirSync(RAW, { recursive: true });
  const res = await fetch(`${BASE}/?stage=1`).catch(() => null);
  if (!res || !res.ok) throw new Error(`Stage not reachable at ${BASE} (is the build server up?)`);
  if (USE_RECORD_VIDEO) return captureRecordVideo();
  const { story, safety } = await captureScreencast();
  if (story.p95 > 0.1 || safety.p95 > 0.1) {
    log('WARNING: uneven screencast frames (p95 gap > 100ms); consider --record-video');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
