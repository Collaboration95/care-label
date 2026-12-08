// prints each slide's stitch count (and optional cell-geometry probes): node pitch/v4/tools/count.mjs
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
p.on('pageerror', e => console.log('ERR', e.message))
await p.goto('file://' + resolve('pitch/v4/index.html') + '?print=1')
await p.waitForTimeout(800)
console.log(await p.evaluate(() => Object.keys(window.__SFL || {}).join(',') + ' ' + typeof SF)); const r = await p.evaluate(() => [...document.querySelectorAll('section.slide')].map(s => {
  const L = window.__SFL?.[s.id]; return [s.id, L ? L.cells().length : '-']
}))
console.log(r.map(x => x.join(':')).join('  '))
await b.close()
