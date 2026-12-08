/* Stitch field (carry) · the cloth is the world. 1,000 cross-stitches on one aida grid (20 px holes, 96 × 54 cells)
   re-form into every slide's figure: the wordmark, a 941-of-1,000 block, a tag outline, three hoops, a 4-week strip,
   the QR. window.SF.

   SF.slide(id, { cells() → [{c, r, k, a, half, d}], d: 'wave-x' | 'wave-y' | 'center' | fn, calm, style, under, over, tail })
     c, r   aida cell (0…95, 0…53); k = thread key (SF.T) or a colour; a = alpha; half = only the first leg (a "/" half
            stitch: unfinished, unpicked, missing); d = own delay (s).
     calm   the safety slide: a slow, even settle, no sweep, no sunbird, the loose tail hangs limp.
   Helpers: SF.text(str, box, opt) · SF.digits(str, c, r, opt) · SF.rect · SF.frame · SF.ring · SF.line · SF.chart
   Motion (taste §11 carry exception): content cuts; on a forward step every stitch travels from where it is to its new
   hole on a bowed path, flying as a single slanted leg; the crossing leg lands with it. Stitches a figure doesn't need
   thin out evenly (they fade where they are). ≤ 1.2 s. Back, jumps, print, reduced motion: the final state at once.
   Ambient on Deck.clock: a sheen band that crosses the threads every 11 s, a sunbird's shadow every 37 s, and the
   loose thread tail on the last stitch, which sways. */
;(() => {
  const G = 20, VW = 1920, VH = 1080, N = 1000, END = 1.2, TAU = Math.PI * 2
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
  const hash = i => { let x = Math.imul(i ^ 0x9E3779B9, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16; return (x >>> 0) / 4294967296 }
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
  const easeCalm = p => -(Math.cos(Math.PI * p) - 1) / 2
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

  /* ---------- threads (stranded cotton, named for the world bible) ---------- */
  const T = {
    cream: '#F4E7C9', cotton: '#FFF8EA', linen: '#E6D2A6', gold: '#F2C94C', goldD: '#E0AE2E', ochre: '#C98A2E',
    red: '#C4362A', madder: '#B33024', rose: '#E9A39A', ink: '#2B2620', indigo: '#24346A', denim: '#4A5E9A',
    olive: '#7E8F3A', oliveD: '#5F6E28', sage: '#B9C48A', wood: '#D0A978', woodD: '#B98E5C', cheek: '#F0965A',
    grey: '#C8C4BC', greyD: '#8F8A80', greyL: '#E2DFD8', yellow: '#F2C94C', yellowD: '#E0AE2E', white: '#FFFDF7',
  }
  const cx0 = document.createElement('canvas').getContext('2d')
  const rgb = s => { cx0.fillStyle = '#010203'; cx0.fillStyle = s; const v = cx0.fillStyle; if (v[0] === '#') return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)); const m = v.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0] }
  const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  const shades = {}
  function shade(k) {   /* [shadow, under leg, top leg, highlight] for a thread */
    if (shades[k]) return shades[k]
    const c = rgb(T[k] || k)
    return (shades[k] = [hex(mix(c, [10, 8, 20], .55)), hex(mix(c, [20, 14, 10], .26)), hex(c), hex(mix(c, [255, 255, 250], .5))])
  }
  const colOf = k => T[k] || k

  /* ---------- the stitches: one identity each, positions in stage px ---------- */
  const X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N), K = new Array(N).fill('cream'), H = new Uint8Array(N)
  const SX = new Float32Array(N), SY = new Float32Array(N), SA = new Float32Array(N), SK = new Array(N), SH = new Uint8Array(N)
  function scatter() {   /* the loose skein: every stitch somewhere off the cloth's edge, faint */
    for (let i = 0; i < N; i++) {
      const a = hash(i + 7) * TAU, rr = 1150 + 260 * hash(i + 77)
      X[i] = VW / 2 + Math.cos(a) * rr; Y[i] = VH / 2 + Math.sin(a) * rr * .62; A[i] = 0; K[i] = 'cream'; H[i] = 0
    }
  }
  scatter()

  /* ---------- per-slide layouts ---------- */
  const layouts = (window.__SFL = {}), cache = {}, canvases = {}
  let version = 0
  function hilbert(x, y) { let d = 0; for (let s = 64; s > 0; s >>= 1) { const rx = (x & s) > 0 ? 1 : 0, ry = (y & s) > 0 ? 1 : 0; d += s * s * ((3 * rx) ^ ry); if (ry === 0) { if (rx === 1) { x = 127 - x; y = 127 - y } const t = x; x = y; y = t } } return d }
  function targets(id) {
    const c = cache[id]
    if (c && c.ver === version) return c
    const L = layouts[id]
    let cells = (L.cells?.() || []).filter(q => q && q.c >= -2 && q.c < 98 && q.r >= -2 && q.r < 56)
    if (cells.length > N) { console.warn(`stitch-field: ${id} wants ${cells.length} stitches, has ${N}`); cells = cells.slice(0, N) }
    cells = cells.map((q, j) => ({ ...q, j, h: hilbert(q.c + 8 & 127, q.r + 8 & 127) })).sort((a, b) => a.h - b.h)
    const n = cells.length
    const t = { ver: version, n, x: new Float32Array(N), y: new Float32Array(N), a: new Float32Array(N), k: new Array(N), half: new Uint8Array(N), full: new Uint8Array(N), d: new Float32Array(N), u: new Float32Array(N), used: new Uint8Array(N), bow: new Float32Array(N), last: -1 }
    const dmode = L.d || 'wave-x'
    let maxD = -1
    for (let j = 0; j < n; j++) {
      const q = cells[j], s = Math.floor(j * N / n)   /* spread over the identities: an old figure thins out evenly */
      const x = q.c * G + G / 2, y = q.r * G + G / 2
      t.x[s] = x; t.y[s] = y; t.a[s] = q.a ?? 1; t.k[s] = q.k || 'cream'; t.half[s] = q.half ? 1 : 0; t.full[s] = q.full ? 1 : 0; t.used[s] = 1
      let d = q.d ?? (typeof dmode === 'function' ? dmode(q, x, y) : dmode === 'wave-y' ? y / VH * .26 : dmode === 'center' ? Math.hypot(x - 960, y - 540) / 1100 * .26 : x / VW * .26)
      d = clamp(d * .8 + (hash(s + 3) - .5) * .05, 0, .3)
      t.d[s] = d; t.u[s] = Math.min((L.calm ? .8 : .62) + hash(s + 5) * .12, END - d)
      t.bow[s] = (hash(s + 11) - .5) * (L.calm ? .1 : .34)
      if (!q.noTail && d + t.u[s] > maxD) { maxD = d + t.u[s]; t.last = s }
      if (q.tail) { maxD = 99; t.last = s }
    }
    for (let s = 0; s < N; s++) if (!t.used[s]) { t.a[s] = 0; t.d[s] = hash(s + 13) * .15; t.u[s] = .45 }
    return (cache[id] = t)
  }

  /* ---------- paint ---------- */
  const PX = new Float32Array(N), PY = new Float32Array(N), PA = new Float32Array(N), PL2 = new Float32Array(N), PK = new Array(N), PF = new Uint8Array(N)
  function strokeX(g, x, y, s, leg) {   /* leg 1: "/" bottom-left → top-right; leg 2: "\" crossing it */
    const h = s / 2
    if (leg === 1) { g.moveTo(x - h, y + h); g.lineTo(x + h, y - h) } else { g.moveTo(x - h, y - h); g.lineTo(x + h, y + h) }
  }
  function paint(id, s, t, still, mode) {
    const cv = canvases[id], L = layouts[id]
    if (!cv || !L) return
    if (cv.width !== VW) { cv.width = VW; cv.height = VH }
    const g = cv.getContext('2d'), Tg = targets(id)
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, VW, VH)
    const rest = s === Infinity, P = rest ? 1 : clamp(s / (mode === 'reveal' ? REV : END))
    L.under?.(g, P, t)
    const full = L.style === 'full'
    for (let i = 0; i < N; i++) {
      let x, y, a, l2, k, f
      if (rest) { x = Tg.x[i]; y = Tg.y[i]; a = Tg.a[i]; k = Tg.k[i]; l2 = Tg.half[i] ? 0 : 1; f = 1 }
      else {
        const d = mode === 'reveal' ? RD[i] : Tg.d[i], u = mode === 'reveal' ? RU[i] : Tg.u[i]
        const q = clamp((s - d) / u), e = L.calm ? easeCalm(q) : ease(q)
        if (!Tg.used[i]) {   /* not needed here: fades where it is */
          x = SX[i]; y = SY[i] + 6 * e; a = SA[i] * (1 - e); k = SK[i]; l2 = SH[i] ? 0 : 1; f = 1
        } else {
          const dx = Tg.x[i] - SX[i], dy = Tg.y[i] - SY[i], bow = Tg.bow[i] * Math.sin(Math.PI * e)
          x = SX[i] + dx * e - dy * bow; y = SY[i] + dy * e + dx * bow
          a = SA[i] + (Tg.a[i] - SA[i]) * Math.min(1, e * 2.4)
          k = e < .5 ? SK[i] : Tg.k[i]
          l2 = Tg.half[i] ? 0 : sstep(.72, 1, e)   /* flies as one leg; the cross lands with it */
          f = q >= 1 ? 1 : 0
        }
      }
      X[i] = x; Y[i] = y; A[i] = a; K[i] = k; H[i] = l2 < .5 ? 1 : 0
      PX[i] = x; PY[i] = y; PA[i] = a; PL2[i] = l2; PK[i] = k; PF[i] = f
    }
    /* batch by thread and alpha */
    const groups = new Map()
    for (let i = 0; i < N; i++) {
      if (PA[i] < .02 || PX[i] < -30 || PX[i] > VW + 30 || PY[i] < -30 || PY[i] > VH + 30) continue
      const key = PK[i] + '|' + Math.round(PA[i] * 10) + '|' + (Tg.full[i] && PF[i] ? 1 : 0)
      let b = groups.get(key); if (!b) groups.set(key, b = []); b.push(i)
    }
    const S = G * .78, lw = G * .3
    g.lineCap = 'round'
    groups.forEach((b, key) => {
      const [k, al, fu] = key.split('|'), sh = shade(k), alpha = +al / 10
      if (full || fu === '1') {   /* the close's QR: dense modules so a phone can read them */
        g.globalAlpha = alpha; g.fillStyle = sh[1]
        for (const i of b) g.fillRect(PX[i] - G / 2 + .5, PY[i] - G / 2 + .5, G - 1, G - 1)
      }
      /* the thread's shadow on the cloth */
      g.globalAlpha = alpha * .32; g.strokeStyle = '#120C08'; g.lineWidth = lw * 1.1; g.beginPath()
      for (const i of b) { strokeX(g, PX[i] + 1.2, PY[i] + 2, S, 1); if (PL2[i] > .02) strokeX(g, PX[i] + 1.2, PY[i] + 2, S * PL2[i], 2) }
      g.stroke()
      g.globalAlpha = alpha; g.strokeStyle = sh[1]; g.lineWidth = lw; g.beginPath()
      for (const i of b) strokeX(g, PX[i], PY[i], S, 1)
      g.stroke()
      g.strokeStyle = sh[2]; g.beginPath()
      for (const i of b) if (PL2[i] > .02) strokeX(g, PX[i], PY[i], S * PL2[i], 2)
      g.stroke()
      /* the twist of the strands: a thin light line along the top leg */
      if (full || fu === '1') return   /* QR modules keep a solid face: no strand highlight */
      g.globalAlpha = alpha * .55; g.strokeStyle = sh[3]; g.lineWidth = lw * .28; g.beginPath()
      for (const i of b) if (PL2[i] > .6) { const h = S * PL2[i] / 2 - 2; g.moveTo(PX[i] - h, PY[i] - h - 1.2); g.lineTo(PX[i] + h * .2, PY[i] + h * .2 - 1.2) }
      g.stroke()
    })
    g.globalAlpha = 1
    /* ambient: the sheen band (light catching the threads) */
    if (!still && !L.calm && L.sweep !== false) {
      const every = 11, dur = 2.2, tau = ((t + 3) % every + every) % every
      if (tau < dur) {
        const pos = -300 + (VW + 600) * easeCalm(tau / dur), wd = 170
        g.strokeStyle = '#FFFBEF'; g.lineWidth = lw * .5
        for (let lv = 1; lv <= 4; lv++) {
          g.globalAlpha = lv * .07; g.beginPath()
          for (let i = 0; i < N; i++) {
            if (PA[i] < .3) continue
            const z = Math.abs(PX[i] + PY[i] * .35 - pos) / wd
            if (z > 1.6 || Math.round((1.6 - z) / .4) !== lv) continue
            strokeX(g, PX[i], PY[i] - 1, S * .8, 2)
          }
          g.stroke()
        }
        g.globalAlpha = 1
      }
    }
    /* the loose tail on the last stitch: a short red end that sways (limp on the calm slide) */
    const li = Tg.last
    if (li >= 0 && L.tail !== false && (rest || PF[li])) {
      const x0 = PX[li] + S / 2, y0 = PY[li] + S / 2, sway = still || L.calm ? 0 : Math.sin(t * 1.3) * 7 + Math.sin(t * 2.9) * 2
      const len = L.calm ? 46 : 58
      g.globalAlpha = PA[li]; g.strokeStyle = L.calm ? '#8F8A80' : shade(L.tailK || 'red')[2]; g.lineWidth = 3.4; g.beginPath()
      g.moveTo(x0, y0)
      if (L.calm) g.bezierCurveTo(x0 + 3, y0 + 14, x0 + 1, y0 + 30, x0 + 2, y0 + len)
      else g.bezierCurveTo(x0 + 18, y0 + 10, x0 + 8 + sway, y0 + 30, x0 + 22 + sway, y0 + len)
      g.stroke(); g.globalAlpha = 1
    }
    /* a sunbird's shadow passes over the cloth once every 37 s */
    if (!still && !L.calm && L.bird !== false) {
      const per = 37, tau = ((t + 21) % per + per) % per
      if (tau < 2.6) {
        const p = tau / 2.6, bx = -200 + (VW + 400) * p, by = 980 - 760 * p + Math.sin(p * 14) * 18
        g.save(); g.translate(bx, by); g.rotate(-.42); g.globalAlpha = .1; g.fillStyle = '#0A0806'; g.filter = 'blur(6px)'
        const flap = Math.sin(t * 38) * .5 + .5
        g.beginPath(); g.ellipse(0, 0, 46, 22, 0, 0, TAU); g.fill()
        g.beginPath(); g.ellipse(-6, -20 - 18 * flap, 34, 12, -.5, 0, TAU); g.fill()
        g.beginPath(); g.moveTo(40, -4); g.lineTo(78, 2); g.lineTo(40, 6); g.fill()
        g.restore()
      }
    }
    L.over?.(g, P, t)
  }

  /* ---------- navigation ---------- */
  let curId = null, T0 = -1, mode = 'step', REV = 2.2
  const RD = new Float32Array(N), RU = new Float32Array(N)
  const list = () => [...document.querySelectorAll('section.slide')]
  const isStep = (el, ctx) => { if (ctx.from == null) return false; const l = list(), prev = document.getElementById('s' + ctx.from); return l.indexOf(el) === l.indexOf(prev) + 1 }
  const now = () => performance.now() / 1000
  const release = id => { const cv = canvases[id]; if (cv && !Deck.PRINT) { cv.width = 0; cv.height = 0 } }
  const snap = () => { SX.set(X); SY.set(Y); SA.set(A); for (let i = 0; i < N; i++) { SK[i] = K[i]; SH[i] = H[i] } }
  const settle = id => { const t = targets(id); X.set(t.x); Y.set(t.y); A.set(t.a); for (let i = 0; i < N; i++) { K[i] = t.k[i] || K[i]; H[i] = t.half[i] } }
  function enter(el, ctx) {
    const id = el.id, L = layouts[id]
    if (curId && curId !== id) release(curId)
    curId = id
    if (L.reveal) {   /* the intro: empty until the first press (SF.reveal) unless coming back */
      if (ctx.from === 1) { settle(id); T0 = -1; L.shown = true; paint(id, Infinity, now(), !ctx.animate) }
      else { L.shown = false; scatter(); T0 = -1; blank(id) }
      return
    }
    const step = isStep(el, ctx), fromField = step && !!layouts['s' + ctx.from]
    if (ctx.play && (step || ctx.from == null)) {
      if (!fromField) condense(id)
      snap(); mode = 'step'; T0 = now(); paint(id, 0, T0, false, mode)
    } else { settle(id); T0 = -1; paint(id, Infinity, now(), !ctx.animate) }
  }
  function condense(id) {   /* a first arrival: each stitch starts a short, faint hop from its own hole */
    const t = targets(id)
    for (let i = 0; i < N; i++) { X[i] = t.x[i] + (hash(i + 91) - .5) * 240; Y[i] = t.y[i] + (hash(i + 93) - .5) * 150; A[i] = 0; K[i] = t.k[i] || 'cream'; H[i] = 1 }
  }
  function blank(id) { const cv = canvases[id]; if (cv.width !== VW) { cv.width = VW; cv.height = VH } cv.getContext('2d').clearRect(0, 0, VW, VH) }
  function reveal(id, animate) {   /* 1,000 stitches fly in from the skein and stitch the lockup, left to right */
    const L = layouts[id]; L.shown = true
    if (!animate) { settle(id); T0 = -1; paint(id, Infinity, now(), true); return }
    scatter(); snap()
    const t = targets(id)
    for (let i = 0; i < N; i++) { RD[i] = t.used[i] ? clamp(t.x[i] / VW * 1.05 + (t.y[i] / VH) * .18 + hash(i + 41) * .12, 0, 1.3) : 0; RU[i] = .7 + hash(i + 43) * .2 }
    REV = 2.25; mode = 'reveal'; T0 = now(); paint(id, 0, T0, false, mode)
  }
  function tick(id, t, still) {
    if (still) { if (Deck.PRINT || Deck.current()?.id === id) paint(id, Infinity, t, true); return }
    if (curId !== id) return
    const L = layouts[id]
    if (L.reveal && !L.shown) return
    if (T0 >= 0) {
      const s = Math.max(0, t - T0), lim = mode === 'reveal' ? REV : END
      if (s >= lim + .02) { T0 = -1; settle(id); paint(id, Infinity, t, false); return }
      paint(id, s, t, false, mode); return
    }
    paint(id, Infinity, t, false)
  }
  function slide(id, L) {
    const el = document.getElementById(id)
    if (!el) return console.warn(`stitch-field: no #${id}`)
    let cv = el.querySelector(':scope>canvas.sf')
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'sf'; cv.setAttribute('aria-hidden', 'true'); el.prepend(cv) }
    cv.width = 0; cv.height = 0
    canvases[id] = cv; layouts[id] = L
    Deck.on(id, {
      ...(L.hooks || {}),
      enter: (e, ctx) => { enter(e, ctx); L.hooks?.enter?.(e, ctx) },
      leave: e => { if (curId === id) T0 = -1; release(id); L.hooks?.leave?.(e) },
      final: e => { L.shown = true; paint(id, Infinity, 12, true); L.hooks?.final?.(e) },
    })
    Deck.clock(cv, (t, _, still) => tick(id, t, still), { printT: 12 })
  }
  function refresh() {
    version++
    if (Deck.PRINT) { for (const id in layouts) paint(id, Infinity, 12, true); return }
    if (curId && T0 < 0 && (!layouts[curId].reveal || layouts[curId].shown)) { settle(curId); paint(curId, Infinity, now(), false) }
  }
  document.fonts?.ready.then(refresh)

  /* ---------- figures (cell lists) ---------- */
  const raster = document.createElement('canvas'), rg = raster.getContext('2d', { willReadFrequently: true })
  /* text in any face, fitted into a box of cells; a cell is stitched when the glyph covers ≥ `cover` of it */
  function text(str, box, o = {}) {
    const SS = 8, W = box.cols * SS, Hh = box.rows * SS
    raster.width = W; raster.height = Hh
    const font = s => `${o.weight || 400} ${s}px ${o.font || '"Titan One"'}`
    let size = Hh * .95
    rg.font = font(size); rg.letterSpacing = o.spacing ? (o.spacing * size) + 'px' : '0px'
    let m = rg.measureText(str)
    const fitH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    size *= Math.min(Hh / fitH, W / m.width) * .99
    rg.font = font(size); if (o.spacing) { rg.letterSpacing = (o.spacing * size) + 'px' } m = rg.measureText(str)
    rg.clearRect(0, 0, W, Hh); rg.fillStyle = '#000'; rg.textBaseline = 'alphabetic'
    const tx = o.align === 'left' ? 0 : (W - m.width) / 2
    rg.fillText(str, tx, (Hh + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
    const data = rg.getImageData(0, 0, W, Hh).data, out = []
    for (let r = 0; r < box.rows; r++) for (let c = 0; c < box.cols; c++) {
      let on = 0
      for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) if (data[((r * SS + y) * W + c * SS + x) * 4 + 3] > 127) on++
      if (on / (SS * SS) >= (o.cover ?? .45)) out.push({ c: box.c + c, r: box.r + r, k: o.k || 'cream' })
    }
    return out
  }
  /* a 5 × 7 sampler alphabet for numerals (cross-stitched numbers, the way samplers carry dates) */
  const F = {
    0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.', 2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
    3: '####.|....#|....#|.###.|....#|....#|####.', 4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
    6: '.###.|#....|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
    9: '.###.|#...#|#...#|.####|....#|....#|.###.', '.': '.|.|.|.|.|.|#', '%': '##..#|##..#|...#.|..#..|.#...|#..##|#..##', ' ': '..|..|..|..|..|..|..',
    '·': '.|.|.|#|.|.|.', 'S': '.####|#....|#....|.###.|....#|....#|####.', '$': '..#..|.####|#.#..|.###.|..#.#|####.|..#..',
  }
  function digits(str, c0, r0, o = {}) {
    const out = [], sc = o.scale || 1
    let c = c0
    for (const ch of str) {
      const rows = (F[ch] || F[' ']).split('|')
      rows.forEach((row, r) => [...row].forEach((v, x) => {
        if (v !== '#') return
        for (let dy = 0; dy < sc; dy++) for (let dx = 0; dx < sc; dx++) out.push({ c: c + x * sc + dx, r: r0 + r * sc + dy, k: o.k || 'cream' })
      }))
      c += (rows[0].length + 1) * sc
    }
    return out
  }
  digits.width = (str, sc = 1) => [...str].reduce((w, ch) => w + ((F[ch] || F[' ']).split('|')[0].length + 1) * sc, 0) - sc
  const rect = (c, r, w, h, k = 'cream', o = {}) => { const out = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push({ c: c + x, r: r + y, k, ...o }); return out }
  const frame = (c, r, w, h, k = 'cream', o = {}) => { const out = []; for (let x = 0; x < w; x++) { out.push({ c: c + x, r, k, ...o }); out.push({ c: c + x, r: r + h - 1, k, ...o }) } for (let y = 1; y < h - 1; y++) { out.push({ c, r: r + y, k, ...o }); out.push({ c: c + w - 1, r: r + y, k, ...o }) } return out }
  const line = (c0, r0, c1, r1, k = 'cream', o = {}) => { const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0)), out = [], seen = new Set(); for (let i = 0; i <= n; i++) { const c = Math.round(c0 + (c1 - c0) * i / (n || 1)), r = Math.round(r0 + (r1 - r0) * i / (n || 1)), key = c + ',' + r; if (!seen.has(key)) { seen.add(key); out.push({ c, r, k, ...o }) } } return out }
  const ring = (cc, rc, rad, k = 'cream', o = {}) => { const out = [], seen = new Set(); for (let r = Math.floor(rc - rad - 1); r <= rc + rad + 1; r++) for (let c = Math.floor(cc - rad - 1); c <= cc + rad + 1; c++) { const d = Math.hypot(c - cc, r - rc); if (Math.abs(d - rad) < (o.w ?? .55)) { const key = c + ',' + r; if (!seen.has(key)) { seen.add(key); out.push({ c, r, k, ...o }) } } } return out }
  const disc = (cc, rc, rad, k = 'cream', o = {}) => { const out = []; for (let r = Math.floor(rc - rad); r <= rc + rad; r++) for (let c = Math.floor(cc - rad); c <= cc + rad; c++) if (Math.hypot(c - cc, r - rc) <= rad) out.push({ c, r, k, ...o }); return out }
  /* a chart from tools/gen.mjs (Peggy), placed at c, r */
  const chart = (ch, c0, r0, o = {}) => ch.cells.map(([c, r, k]) => ({ c: c0 + (o.flip ? ch.cols - 1 - c : c), r: r0 + r, k: o.map?.[k] || k }))
  /* a pattern string chart ('#' = k, letters map through o.keys) */
  const pattern = (rows, c0, r0, keys) => { const out = []; rows.forEach((row, r) => [...row].forEach((v, c) => { const k = keys[v]; if (k) out.push({ c: c0 + c, r: r0 + r, k }) })); return out }

  window.SF = { G, N, T, slide, reveal, refresh, text, digits, rect, frame, line, ring, disc, chart, pattern, shade, colOf, data: () => window.DATA?.['00-stitchdata'] }
})()
