// decodes the stitched QR from the rendered close (out/11.png), whole frame and the hoop crop: node pitch/v4/tools/qrcheck.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), req = createRequire(join(here, 'package.json'))
const { PNG } = req('pngjs'), jsQR = req('jsqr')
const png = PNG.sync.read(readFileSync(join(here, '../out/11.png')))
const crop = (x0, y0, w, h, sc = 1) => { const W = Math.floor(w / sc), H = Math.floor(h / sc), d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y0 + y * sc) * png.width + x0 + x * sc) * 4, t = (y * W + x) * 4; d[t] = png.data[s]; d[t + 1] = png.data[s + 1]; d[t + 2] = png.data[s + 2]; d[t + 3] = 255 } return [d, W, H] }
for (const [name, args] of [['full', [0, 0, 1920, 1080]], ['hoop', [1040, 180, 740, 740]], ['hoop/2', [1040, 180, 740, 740, 2]], ['hoop/4', [1040, 180, 740, 740, 4]]]) {
  const [d, W, H] = crop(...args), r = jsQR(d, W, H, { inversionAttempts: 'attemptBoth' })
  console.log(name, r ? 'decoded: ' + r.data : 'NOT decoded')
}
