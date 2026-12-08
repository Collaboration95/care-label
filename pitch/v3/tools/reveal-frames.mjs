// Capture the intro reveal at a few times: node pitch/v3/tools/reveal-frames.mjs [outdir]
import { chromium } from 'playwright-core'
import { resolve } from 'path'
const out = process.argv[2] || 'pitch/v3/out/motion'
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
await p.goto('file://' + resolve('pitch/v3/index.html') + '#0')
await p.waitForTimeout(800)
await p.keyboard.press('ArrowRight')
const t0 = Date.now()
for (const t of [0.15, 0.7, 1.25, 1.55, 1.85, 2.6]) {
  const w = t * 1000 - (Date.now() - t0); if (w > 0) await p.waitForTimeout(w)
  await p.screenshot({ path: `${out}/00-r${String(t).replace('.', '_')}.png` })
}
await b.close()
