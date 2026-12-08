// Stage view (?stage=1): drive the owner's phone (left iframe) through ramble → stitch → send,
// then capture the friend's chat (right) as it plays. Frames every 0.5 s into outDir.
// Usage: node pitch/tools/capture-stage.mjs [baseUrl] [outDir]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright-core';
const BASE = (process.argv[2] || 'https://care-label.54-251-104-130.sslip.io').replace(/\/$/, '');
const OUT = path.resolve(process.argv[3] || 'pitch/shared/stage'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 })).newPage();
await p.goto(`${BASE}/?stage=1&demo=1&clean=1`, { waitUntil: 'networkidle' });
const f = p.frameLocator('[data-testid="stage-left-iframe"]');
let n = 0; const snap = async (tag) => { await p.screenshot({ path: path.join(OUT, `${String(n++).padStart(2, '0')}-${tag}.png`) }); };
await snap('start');
await f.locator('[data-testid="voice-btn"]').click();
await p.waitForTimeout(2500); await snap('rambling');
await p.waitForTimeout(6000); await snap('rambled');
await f.locator('[data-testid="stitch-btn"]').click();
for (let i = 0; i < 6; i++) { await p.waitForTimeout(500); await snap('stitch'); }
await f.locator('[data-testid="stitch-controls"]').waitFor({ timeout: 15000 }); await p.waitForTimeout(400); await snap('stitched');
await f.locator('[data-testid="looks-right-btn"]').click(); await p.waitForTimeout(600); await snap('swap');
await f.locator('[data-testid="send-sticker-btn"]').click();
for (let i = 0; i < 14; i++) { await p.waitForTimeout(500); await snap('chat'); }
await b.close(); console.log('done', n);
