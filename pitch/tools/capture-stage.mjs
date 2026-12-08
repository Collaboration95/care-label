// Stage view timeline: frames every 1.5 s of the scripted two-phone demo (?stage=1).
// Usage: node pitch/tools/capture-stage.mjs [baseUrl] [outDir]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright-core';
const BASE = (process.argv[2] || 'https://care-label.54-251-104-130.sslip.io').replace(/\/$/, '');
const OUT = path.resolve(process.argv[3] || 'pitch/shared/stage'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await p.goto(`${BASE}/?stage=1&demo=1&clean=1`, { waitUntil: 'networkidle' });
for (let i = 0; i <= 20; i++) { await p.screenshot({ path: path.join(OUT, `t${String(i * 15).padStart(3, '0')}.png`) }); await p.waitForTimeout(1500); }
await b.close(); console.log('done');
