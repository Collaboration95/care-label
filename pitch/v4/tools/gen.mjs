// Generates the stitch data the deck draws from (run: node pitch/v4/tools/gen.mjs):
//   · Peggy as a cross-stitch chart, sampled from the shared art (peggy-idle.png, peggy-still.png) onto the aida grid,
//     quantised to the thread colours of the world bible (olive, sunbird yellow, peg wood, ink, thread red)
//   · the QR to the live app as a module matrix, stitched on the close
// Output: src/lib/00-stitchdata.json → window.DATA['00-stitchdata'], plus src/assets/qr.svg (the same QR as a vector).
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const here = dirname(fileURLToPath(import.meta.url))
const req = createRequire(join(here, 'package.json'))
const { PNG } = req('pngjs')
const QR = req('qrcode')
const ART = join(here, '../../shared/art')
const URL = 'https://care-label.54-251-104-130.sslip.io'

// thread colours (DMC-ish names in comments): index = colour in the deck's THREAD table (src/lib/10-stitch-field.js)
const THREADS = {
  ink: [43, 38, 32], olive: [126, 143, 58], oliveD: [95, 110, 40], yellow: [242, 201, 76], yellowD: [224, 174, 46],
  wood: [208, 169, 120], woodD: [185, 142, 92], red: [179, 48, 36], cotton: [255, 253, 247], cheek: [240, 150, 90],
  grey: [200, 196, 188], greyD: [150, 145, 136], greyL: [226, 223, 216],
}
function chart(file, cols, keys) {
  const png = PNG.sync.read(readFileSync(join(ART, file)))
  const { width: W, height: H, data } = png
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  // drop the soft ground shadow (light grey, low alpha) by trimming rows that are mostly translucent at the bottom
  const cell = (x1 - x0 + 1) / cols, rows = Math.ceil((y1 - y0 + 1) / cell)
  const out = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let n = 0, sr = 0, sg = 0, sb = 0, tot = 0
    const votes = {}
    for (let y = Math.floor(y0 + r * cell); y < Math.min(H, y0 + (r + 1) * cell); y++) for (let x = Math.floor(x0 + c * cell); x < Math.min(W, x0 + (c + 1) * cell); x++) {
      tot++
      const i = (y * W + x) * 4
      if (data[i + 3] < 200) continue
      n++
      const px = [data[i], data[i + 1], data[i + 2]]
      let best = null, bd = 1e9
      for (const k of keys) { const t = THREADS[k], d = (t[0] - px[0]) ** 2 * .3 + (t[1] - px[1]) ** 2 * .59 + (t[2] - px[2]) ** 2 * .11; if (d < bd) { bd = d; best = k } }
      votes[best] = (votes[best] || 0) + 1
    }
    if (n / tot < .42) continue
    // outlines win ties: a cell with a good share of ink reads as outline (cross-stitch backstitch habit)
    let k = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0]
    if (k !== 'ink' && (votes.ink || 0) > n * .5) k = 'ink'
    out.push([c, r, k])
  }
  // skip the ground-shadow row(s): cells that are only the light shadow colour at the very bottom
  return { cols, rows, cells: out }
}
const idle = chart('peggy-idle.png', 30, ['ink', 'olive', 'oliveD', 'yellow', 'yellowD', 'wood', 'woodD', 'red', 'cotton', 'cheek', 'greyL'])
const still = chart('peggy-still.png', 30, ['ink', 'grey', 'greyD', 'greyL', 'cotton'])
const nod = chart('peggy-nod.png', 30, ['ink', 'olive', 'oliveD', 'yellow', 'yellowD', 'wood', 'woodD', 'red', 'cotton', 'cheek', 'greyL'])
for (const p of [idle, still, nod]) p.cells = p.cells.filter(([, , k]) => k !== 'greyL' || p === still)   // ground shadow out

const q = QR.create(URL, { errorCorrectionLevel: 'M' })
const n = q.modules.size, bits = []
for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) s += q.modules.get(r, c) ? '1' : '0'; bits.push(s) }
writeFileSync(join(here, '../src/lib/00-stitchdata.json'), JSON.stringify({ threads: THREADS, peggy: idle, peggyStill: still, peggyNod: nod, qr: { url: URL, size: n, bits } }))
writeFileSync(join(here, '../src/assets/qr.svg'), await QR.toString(URL, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#2B2620', light: '#0000' } }))
const show = p => { const g = Array.from({ length: p.rows }, () => Array(p.cols).fill(' ')); const ch = { ink: '#', olive: 'o', oliveD: 'O', yellow: 'y', yellowD: 'Y', wood: 'w', woodD: 'W', red: 'r', cotton: '.', cheek: 'c', grey: 'g', greyD: 'G', greyL: '-' }; for (const [c, r, k] of p.cells) g[r][c] = ch[k]; return g.map(r => r.join('')).join('\n') }
console.log(show(idle)); console.log(idle.cells.length, 'stitches'); console.log(show(still)); console.log('qr', n, 'x', n, bits.join('').split('1').length - 1, 'dark')
