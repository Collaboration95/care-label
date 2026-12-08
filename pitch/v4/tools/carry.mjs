// captures the carry mid-flight on forward steps: node pitch/v4/tools/carry.mjs → out/carry/A-B-ms.png
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
const out = resolve('pitch/v4/out/carry'); mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
p.on('pageerror', e => console.log('ERR', e.message))
const steps = (process.argv[2] || '0,2,5,10').split(',').map(Number)
for (const a of steps) {
  await p.goto('file://' + resolve('pitch/v4/index.html') + '#' + a); await p.waitForTimeout(900)
  if (a === 0) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2600) }
  if (a === 0) { await p.keyboard.press('ArrowRight') } else await p.keyboard.press('ArrowRight')
  for (const ms of [250, 600]) { await p.waitForTimeout(ms === 250 ? 250 : 350); await p.screenshot({ path: `${out}/${a}-${a + 1}-${ms}.png` }) }
}
// the reveal itself
await p.goto('file://' + resolve('pitch/v4/index.html') + '#0'); await p.waitForTimeout(800); await p.keyboard.press('ArrowRight')
for (const ms of [500, 1200, 1900]) { await p.waitForTimeout(ms === 500 ? 500 : 700); await p.screenshot({ path: `${out}/reveal-${ms}.png` }) }
await b.close()
