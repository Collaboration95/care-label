/* Laundry day, block 2xx · one long painted HDB laundry façade for Pack.pan (lib/10-pan.js).
   The camera walks along the kitchen side of three blocks while the day moves on:
     Saturday morning blue (s0–s2) → noon cyan (s3–s5) → grey-violet rain, washing pulled in (s6, still) →
     after-rain gold (s7–s9) → sunset (s10) → dusk teal with lit kitchens (s11–s12).
   Every layer takes its colour from the hour at the x the camera centres on, so a block's paint warms, greys and
   darkens with the sky behind it. Slides join with BLK.stop('sN') (stop k = k × STOP px at depth 1).
   Planes, back to front:
     .00 sky       the sun's arc, a still drizzle on the rain stop, a few swifts
     .10 clouds    puffs by day, a heavy bank at the rain stop, gold-lit at the end
     .30 far       point blocks of the next estate, seen only through the gaps between blocks
     .55 viaduct   the MRT viaduct, rain trees and the ground; a train glides through the gaps every 29 s
     1.0 façade    blocks 214 · 215 · 216: kitchen windows, aircon ledges, bamboo poles, the day's washing; sunbirds,
                   a peg that slips, a cat on the parapet, an uncle with his kopi, kitchens that light at dusk */
;(() => {
  const VW = 1920, STOP = 1000, NS = 13
  const W = STOP * (NS - 1) + VW, TRAVEL = W - VW
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const f1 = v => (+v).toFixed(1)
  const hx = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
  const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)) }

  /* the hour, keyed by journey progress p (stop k at p = k / 12)
       p     sky top    sky mid    horizon    light on walls, k (how much)   */
  const J = [
    [0.00, '#4E9FDF', '#8DCBF1', '#DDF1F2', '#FFF0D2', .10],
    [0.17, '#3C9BE0', '#7CC7F0', '#D3EEF4', '#FFF8E6', .06],
    [0.30, '#1C9DD0', '#5BC8E4', '#C4EFEC', '#FFFFFF', .05],
    [0.42, '#1FA3D4', '#62CDE6', '#C9F1EC', '#FFFFFF', .05],
    [0.465, '#5D7EA4', '#8F9DB6', '#B8BAC6', '#8F8CA8', .30],
    [0.50, '#5B5880', '#7E7A9D', '#A49EB4', '#77738F', .42],
    [0.535, '#6A6690', '#988BA6', '#C2ABA8', '#A496AE', .28],
    [0.58, '#6E80BC', '#D9A786', '#F3CB92', '#FFD49A', .18],
    [0.70, '#6A82BE', '#E3AC78', '#F8D596', '#FFCB86', .22],
    [0.80, '#5F6CAE', '#DE9478', '#F6BC84', '#FFB078', .28],
    [0.87, '#3B5E8E', '#B98384', '#F2A57C', '#B98E98', .34],
    [0.92, '#1C586A', '#357F84', '#D9967A', '#2C4C5C', .50],
    [1.00, '#123F50', '#1E5C66', '#4E8582', '#1D3B4A', .60],
  ]
  const hour = p => {
    let i = 0
    while (i < J.length - 2 && p > J[i + 1][0]) i++
    const a = J[i], b = J[i + 1], t = clamp((p - a[0]) / (b[0] - a[0]))
    return { top: mix(a[1], b[1], t), mid: mix(a[2], b[2], t), hor: mix(a[3], b[3], t), light: mix(a[4], b[4], t), k: a[5] + (b[5] - a[5]) * t }
  }
  const pAt = (x, d) => clamp((x - VW / 2) / (d * TRAVEL))
  const rainAt = p => sstep(.44, .49, p) * (1 - sstep(.51, .56, p))
  const duskAt = p => sstep(.84, .93, p)
  /* the washing comes in a little before the rain and goes out again after it, so the whole rain stop has bare poles */
  const inAt = p => sstep(.39, .45, p) * (1 - sstep(.55, .61, p))
  /* paint under the hour: lit by the day, greyed by rain, dimmed at dusk */
  const lit = (base, x, d = 1, extra = 0) => { const h = hour(pAt(x, d)); return mix(base, h.light, clamp(h.k + extra)) }

  /* ---------- the blocks ---------- */
  const ROOF = 318, FL0 = 352, FH = 176, BAY = 236
  const BLOCKS = [
    { num: '214', x0: -520, x1: 4660, wall: '#EBC25E', band: '#77893A', trim: '#FBF3DD', deep: '#B98F2E' },   /* sunbird yellow, olive bands */
    { num: '215', x0: 5160, x1: 9360, wall: '#7FC1B3', band: '#2F7468', trim: '#F2FAF6', deep: '#4E9384' },   /* mint, deep teal */
    { num: '216', x0: 9860, x1: W + 520, wall: '#E99B76', band: '#A9493A', trim: '#FFF1E6', deep: '#C46E50' },  /* terracotta */
  ]
  const GAPS = BLOCKS.slice(1).map((b, i) => [BLOCKS[i].x1, b.x0])
  const LAUNDRY = ['#FFFFFF', '#F4F1E8', '#E2574A', '#3A6DB5', '#F2C94C', '#5FAE8A', '#F29BB0', '#7E62B8', '#2B3654', '#FF9940', '#B33024', '#9BD3F0']

  /* one deterministic list of bays shared by draw and live */
  const bays = []
  for (const b of BLOCKS) {
    const R = rng(+b.num * 31)
    for (let x = b.x0 + 70, i = 0; x + BAY <= b.x1 - 50; x += BAY, i++) for (let f = 0; f < 6; f++) bays.push({ b, x, f, i, y: FL0 + f * FH, s: R() })
  }

  /* clothes, drawn hanging from a pole at (x, y); s = seed in 0..1 */
  const peg = (x, y) => `<rect x="${f1(x - 2.4)}" y="${f1(y - 6)}" width="4.8" height="13" rx="1.6" fill="#C9A06A" stroke="#8A6A3E" stroke-width=".8"/>`
  function cloth(kind, x, y, col, R) {
    const dk = mix(col, '#1E2430', .22), sh = `fill="#0B1420" opacity=".13"`
    if (kind === 0) { /* T-shirt, the pole through its sleeves */
      const d = `M${x - 30} ${y}L${x - 46} ${y + 4}L${x - 44} ${y + 20}L${x - 29} ${y + 18}L${x - 28} ${y + 64}Q${x} ${y + 68} ${x + 28} ${y + 64}L${x + 29} ${y + 18}L${x + 44} ${y + 20}L${x + 46} ${y + 4}L${x + 30} ${y}Q${x} ${y + 12} ${x - 30} ${y}Z`
      return `<path d="${d}" transform="translate(5 6)" ${sh}/><path d="${d}" fill="${col}"/><path d="M${x - 9} ${y + 3}Q${x} ${y + 12} ${x + 9} ${y + 3}" fill="none" stroke="${dk}" stroke-width="2"/>`
    }
    if (kind === 1) { /* towel folded over, a woven hem */
      const w = 50 + R() * 22, h = 62 + R() * 26
      return `<rect x="${f1(x - w / 2 + 5)}" y="${f1(y + 6)}" width="${f1(w)}" height="${f1(h)}" ${sh}/><rect x="${f1(x - w / 2)}" y="${y}" width="${f1(w)}" height="${f1(h)}" rx="2" fill="${col}"/><rect x="${f1(x - w / 2)}" y="${f1(y + h - 14)}" width="${f1(w)}" height="4" fill="${dk}"/><rect x="${f1(x - w / 2)}" y="${f1(y + h - 8)}" width="${f1(w)}" height="2" fill="${dk}"/>${peg(x - w / 2 + 6, y)}${peg(x + w / 2 - 6, y)}`
    }
    if (kind === 2) { /* shorts */
      const d = `M${x - 24} ${y}H${x + 24}L${x + 28} ${y + 46}H${x + 4}L${x} ${y + 20}L${x - 4} ${y + 46}H${x - 28}Z`
      return `<path d="${d}" transform="translate(5 6)" ${sh}/><path d="${d}" fill="${col}"/><rect x="${x - 24}" y="${y}" width="48" height="6" fill="${dk}"/>${peg(x - 18, y)}${peg(x + 18, y)}`
    }
    if (kind === 3) { /* a pair of socks */
      const s = (sx, c) => `<path d="M${sx - 5} ${y}h10v30q0 6 6 7l8 1q4 1 4 6v2h-18q-10 0-10-10Z" fill="${c}"/>${peg(sx, y)}`
      return s(x - 16, col) + s(x + 10, col)
    }
    if (kind === 4) { /* a batik sarong, long, with dots */
      const w = 62, h = 118, dots = []
      for (let k = 0; k < 9; k++) dots.push(`<circle cx="${f1(x - w / 2 + 10 + (k % 3) * 21)}" cy="${f1(y + 18 + Math.floor(k / 3) * 34)}" r="6" fill="none" stroke="${mix(col, '#FFFFFF', .55)}" stroke-width="2"/>`)
      return `<rect x="${x - w / 2 + 5}" y="${y + 6}" width="${w}" height="${h}" ${sh}/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" fill="${col}"/>${dots.join('')}<rect x="${x - w / 2}" y="${y + h - 10}" width="${w}" height="10" fill="${dk}"/>${peg(x - w / 2 + 6, y)}${peg(x + w / 2 - 6, y)}`
    }
    /* 5: a school shirt, white with a pocket and a badge */
    const d = `M${x - 30} ${y}L${x - 44} ${y + 4}L${x - 42} ${y + 24}L${x - 28} ${y + 20}L${x - 28} ${y + 78}H${x + 28}L${x + 28} ${y + 20}L${x + 42} ${y + 24}L${x + 44} ${y + 4}L${x + 30} ${y}L${x + 6} ${y + 14}H${x - 6}Z`
    return `<path d="${d}" transform="translate(5 6)" ${sh}/><path d="${d}" fill="#FBFBF7"/><path d="M${x} ${y + 14}V${y + 78}" stroke="#D9DCE4" stroke-width="2"/><rect x="${x + 9}" y="${y + 30}" width="12" height="12" fill="none" stroke="#C9CDD8" stroke-width="1.6"/><circle cx="${x + 15}" cy="${y + 26}" r="3.5" fill="${col}"/>`
  }

  /* ---------- sky ---------- */
  const sky = p => { const h = hour(p); return `linear-gradient(180deg,${h.top} 0%,${h.mid} 52%,${h.hor} 86%,${h.hor} 100%)` }

  const planes = [
    { /* the sun's arc, a still drizzle at the rain stop, a few swifts */
      depth: 0,
      live: c => {
        const R = rng(5), rain = []
        for (let i = 0; i < 160; i++) { const x = R() * 1960 - 20, y = R() * 1000, l = 18 + R() * 26; rain.push(`M${f1(x)} ${f1(y)}l${f1(-l * .18)} ${f1(l)}`) }
        return `<defs><radialGradient id="${c.uid}s"><stop offset="0" stop-color="#FFF8E2" stop-opacity=".95"/><stop offset=".14" stop-color="#FFE9B0" stop-opacity=".55"/><stop offset=".5" stop-color="#FFE2A0" stop-opacity=".12"/><stop offset="1" stop-color="#FFE2A0" stop-opacity="0"/></radialGradient></defs>
          <g class="sun"><circle r="360" fill="url(#${c.uid}s)"/><circle class="disc" r="46" fill="#FFF6DC"/></g>
          <path class="rain" d="${rain.join('')}" stroke="#E8E6F4" stroke-width="1.6" stroke-linecap="round" opacity="0"/>
          <g class="swifts" fill="none" stroke="#1E2A3A" stroke-width="2.4" stroke-linecap="round">${[0, 1, 2].map(k => `<path data-k="${k}" d="M-9 0q5-4 9 0q4-4 9 0"/>`).join('')}</g>`
      },
      tick(node, t, still, cam, p, v) {
        const S = node.__s || (node.__s = { sun: node.querySelector('.sun'), disc: node.querySelector('.disc'), rain: node.querySelector('.rain'), sw: [...node.querySelectorAll('.swifts path')], p: -1 })
        if (S.p !== p) {
          S.p = p
          /* morning high right, noon overhead and out of frame, then down the right side toward the roofline */
          const a = clamp(p / .86), sx = 1560 + 200 * Math.sin(a * Math.PI * .5), sy = p < .42 ? 150 - 90 * sstep(0, .35, p) : 60 + 300 * sstep(.55, .86, p)
          S.sun.setAttribute('transform', `translate(${f1(sx)} ${f1(sy)})`)
          S.sun.setAttribute('opacity', ((1 - rainAt(p) * .95) * (1 - sstep(.86, .92, p))).toFixed(3))
          S.disc.setAttribute('fill', mix('#FFF6DC', '#FFC27A', sstep(.6, .86, p)))
          S.rain.setAttribute('opacity', (rainAt(p) * .38).toFixed(3))
        }
        const quiet = v?.el?.id === 's6' || p > .9
        for (const s of S.sw) {   /* three swifts wheel high, once every 31 s, never on the rain stop */
          const k = +s.dataset.k, u = still || quiet ? -1 : ((t + k * .5) % 31) / 9
          if (u < 0 || u > 1) { s.setAttribute('opacity', 0); continue }
          s.setAttribute('opacity', (Math.sin(Math.PI * u) * .7).toFixed(2))
          s.setAttribute('transform', `translate(${f1(2000 - 2300 * u + k * 40)} ${f1(250 - 120 * u + 30 * Math.sin(u * 9 + k))}) scale(${(1 + .25 * Math.sin(t * 18 + k)).toFixed(2)} 1)`)
        }
      },
    },
    { /* clouds: puffs by day, a heavy bank at the rain stop, gold-lit late */
      depth: .1,
      live: c => {
        const R = rng(17), cl = [], bank = []
        for (let i = 0; i < 14; i++) {
          const x = -c.m + R() * (c.w + 2 * c.m), y = 150 + R() * 150, s = .6 + R() * .8, puffs = []
          for (let j = 0; j < 5; j++) puffs.push(`<ellipse cx="${f1((j - 2) * 54 * s)}" cy="${f1(-Math.sin(j / 4 * Math.PI) * 30 * s + R() * 8)}" rx="${f1((58 + R() * 40) * s)}" ry="${f1((28 + R() * 14) * s)}"/>`)
          cl.push(`<g data-x="${f1(x)}" data-y="${f1(y)}" data-v="${(3 + R() * 4).toFixed(2)}" opacity="${(.5 + R() * .3).toFixed(2)}">${puffs.join('')}</g>`)
        }
        for (let x = -c.m; x < c.w + c.m; x += 90) bank.push(`<ellipse cx="${x}" cy="${f1(40 + R() * 70)}" rx="${f1(120 + R() * 60)}" ry="${f1(70 + R() * 50)}"/>`)
        return `<defs><radialGradient id="${c.uid}c"><stop class="c0" offset="0" stop-color="#fff" stop-opacity=".95"/><stop class="c1" offset=".7" stop-color="#fff" stop-opacity=".6"/><stop class="c2" offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
          <g class="bank" fill="#6E6A8C" opacity="0">${bank.join('')}</g><g class="puffs" fill="url(#${c.uid}c)">${cl.join('')}</g>`
      },
      tick(node, t, still, cam, p) {
        const L = node.__c || (node.__c = { g: [...node.querySelectorAll('g[data-x]')].map(g => ({ g, x: +g.dataset.x, y: +g.dataset.y, v: +g.dataset.v })), st: [...node.querySelectorAll('stop')], bank: node.querySelector('.bank'), puffs: node.querySelector('.puffs'), p: -1 })
        if (L.p !== p) {
          L.p = p
          const h = hour(p), r = rainAt(p), col = r > .2 ? mix('#FFFFFF', '#A7A3BC', r) : p > .56 ? mix('#FFFFFF', '#FFD9B0', sstep(.56, .8, p)) : '#FFFFFF'
          for (const s of L.st) s.setAttribute('stop-color', p > .9 ? mix(col, h.mid, .6) : col)
          L.bank.setAttribute('opacity', (r * .85).toFixed(3))
          L.puffs.setAttribute('opacity', (1 - .5 * sstep(.88, 1, p)).toFixed(2))
        }
        const span = node.viewBox.baseVal.width, x0 = node.viewBox.baseVal.x, tt = still ? 14 : t
        for (const k of L.g) k.g.setAttribute('transform', `translate(${f1(x0 + ((k.x - x0 + tt * k.v) % span + span) % span)} ${k.y})`)
      },
    },
    { /* the next estate, only seen through the gaps */
      depth: .3,
      draw: c => {
        const R = rng(8), out = []
        for (let x = -c.m; x < c.w + c.m;) {
          const w = 90 + R() * 80, top = 380 + R() * 200, h = hour(pAt(x, c.depth)), col = mix(mix(h.hor, h.top, .35), '#203040', .18)
          out.push(`<path d="M${f1(x)} 1340V${f1(top + 10)}h${f1(w * .3)}v-12h${f1(w * .3)}v12h${f1(w * .4)}V1340Z" fill="${col}"/>`)
          for (let yy = top + 26; yy < 980; yy += 22) out.push(`<rect x="${f1(x + 8)}" y="${f1(yy)}" width="${f1(w - 16)}" height="4" fill="${mix(col, '#FFFFFF', .14)}"/>`)
          x += w + 30 + R() * 110
        }
        return out.join('')
      },
    },
    { /* the MRT viaduct, rain trees and the ground between the blocks; a train glides through */
      depth: .55,
      draw: c => {
        const out = [], y = 792
        for (let x = -c.m; x < c.w + c.m; x += 200) {
          const h = hour(pAt(x, c.depth)), g = mix(mix('#6E9A6A', h.hor, .25), '#1F3340', duskAt(pAt(x, c.depth)) * .55), con = mix(mix('#D6D2C6', h.hor, .3), '#2A3B48', duskAt(pAt(x, c.depth)) * .6)
          out.push(`<rect x="${x}" y="940" width="201" height="400" fill="${g}"/>`)
          out.push(`<rect x="${x}" y="${y}" width="201" height="22" fill="${con}"/><rect x="${x}" y="${y + 22}" width="201" height="5" fill="#000" opacity=".16"/>`)
          if ((x / 200) % 2 === 0) out.push(`<rect x="${x + 88}" y="${y + 27}" width="24" height="${940 - y - 27}" fill="${con}"/><path d="M${x + 70} ${y + 27}h60l-12 14h-36z" fill="${con}"/>`)
        }
        const R = rng(33)
        for (let x = -c.m; x < c.w + c.m; x += 120 + R() * 160) {
          const h = hour(pAt(x, c.depth)), col = mix(mix('#4F8A55', h.hor, .18), '#14303A', duskAt(pAt(x, c.depth)) * .6), s = .7 + R() * .5
          out.push(`<g fill="${col}"><rect x="${f1(x - 5)}" y="${f1(940 - 70 * s)}" width="10" height="${f1(72 * s)}"/>${[[0, -96, 50], [-46, -80, 38], [48, -82, 40], [-18, -118, 36], [22, -116, 38]].map(([a, b, r]) => `<circle cx="${f1(x + a * s)}" cy="${f1(950 + b * s)}" r="${f1(r * s)}"/>`).join('')}</g>`)
        }
        return out.join('')
      },
      live: () => {
        const car = dx => `<g transform="translate(${dx} 0)"><path d="M8 0h128q10 0 12 10v24H-4V10q2-10 12-10z" fill="#E9EEF0"/><rect x="-4" y="22" width="152" height="5" fill="#5E7A3A"/><rect x="-4" y="27" width="152" height="5" fill="#B33024" opacity=".85"/>${[10, 40, 70, 100].map(x => `<rect class="w" x="${x}" y="6" width="22" height="12" rx="2" fill="#2E4756"/>`).join('')}</g>`
        return `<g class="train" opacity="0">${car(0)}${car(154)}${car(308)}<circle cx="460" cy="24" r="3.5" fill="#FFF6D6"/></g>`
      },
      tick(node, t, still, cam, p, v) {
        const tr = node.__t || (node.__t = { g: node.querySelector('.train'), w: [...node.querySelectorAll('.train .w')], p: -1 })
        if (tr.p !== p) { tr.p = p; const d = duskAt(p); for (const w of tr.w) w.setAttribute('fill', mix('#2E4756', '#FFE6A8', d)) }
        const quiet = v?.el?.id === 's6'
        /* relative to the camera, so every stop sees it once every 29 s (print: mid-frame) */
        const per = 29, sp = 170, tt = still ? 8.8 : t, ph = (tt % per) * sp - 700
        tr.g.setAttribute('transform', `translate(${f1(cam.x * .55 + ph)} 758)`)
        tr.g.setAttribute('opacity', quiet || ph > 2700 ? 0 : 1)
      },
    },
    { /* the façade */
      depth: 1,
      draw: c => {
        const out = []
        for (const b of BLOCKS) {
          const x0 = b.x0, x1 = b.x1
          /* wall in vertical strips so the hour can move across it */
          for (let x = x0; x < x1; x += 120) {
            const w = Math.min(121, x1 - x), wall = lit(b.wall, x + 60), band = lit(b.band, x + 60), trim = lit(b.trim, x + 60), deep = lit(b.deep, x + 60)
            out.push(`<rect x="${x}" y="${ROOF}" width="${w}" height="${1340 - ROOF}" fill="${wall}"/>`)
            out.push(`<rect x="${x}" y="${ROOF}" width="${w}" height="${FL0 - ROOF}" fill="${trim}"/><rect x="${x}" y="${FL0 - 8}" width="${w}" height="8" fill="${band}"/>`)
            for (let f = 0; f < 6; f++) { const y = FL0 + f * FH; out.push(`<rect x="${x}" y="${y + FH - 22}" width="${w}" height="22" fill="${band}"/><rect x="${x}" y="${y + FH - 24}" width="${w}" height="3" fill="${deep}" opacity=".5"/>`) }
          }
          /* roof furniture: lift motor rooms and the water tank */
          for (let x = x0 + 400; x < x1 - 300; x += 1500) { const col = lit(b.trim, x), dk = lit(b.deep, x); out.push(`<rect x="${x}" y="${ROOF - 46}" width="150" height="48" fill="${col}"/><rect x="${x}" y="${ROOF - 46}" width="150" height="6" fill="${dk}"/><rect x="${x + 190}" y="${ROOF - 28}" width="90" height="30" fill="${col}"/>`) }
          /* gable ends with the block number */
          for (const [gx, side] of [[x0, 1], [x1 - 70, -1]]) {
            if (gx < -400 || gx > W + 400) continue
            const g = lit(b.deep, gx + 35)
            out.push(`<rect x="${gx}" y="${ROOF - 6}" width="70" height="${1340 - ROOF + 6}" fill="${g}"/><text x="${gx + 35}" y="${ROOF + 120}" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="44" fill="${lit(b.trim, gx)}" text-anchor="middle" writing-mode="tb" letter-spacing="6">${b.num}</text>`)
          }
        }
        /* every bay: a kitchen window, an aircon ledge, the pole rack and the day's washing */
        for (const B of bays) {
          const { b, x, y, s } = B, R = rng(Math.floor(s * 1e6)), p = pAt(x + BAY / 2, 1), h = hour(p)
          const trim = lit(b.trim, x), dk = lit('#24323C', x), r = rainAt(p), dusk = duskAt(p)
          const wx = x + 38, wy = y + 22, ww = 120, wh = 82
          /* glass: sky reflection by day, kitchens lit at dusk */
          const on = dusk > .1 && R() < .55, glass = on ? mix(mix(h.mid, '#3A4A58', .4), '#FFD083', dusk * .95) : mix(h.mid, '#2E3E4C', .45 + r * .2)
          out.push(`<rect x="${wx - 6}" y="${wy - 6}" width="${ww + 12}" height="${wh + 12}" rx="3" fill="${trim}"/><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="${glass}"/>`)
          if (on) out.push(`<rect x="${wx - 16}" y="${wy - 14}" width="${ww + 32}" height="${wh + 30}" rx="16" fill="#FFC872" opacity="${(.16 * dusk).toFixed(2)}"/>`)
          else out.push(`<path d="M${wx + 10} ${wy + wh - 8}L${wx + 44} ${wy + 8}h18L${wx + 28} ${wy + wh - 8}Z" fill="#FFFFFF" opacity="${(.22 * (1 - r)).toFixed(2)}"/>`)
          out.push(`<rect x="${wx + ww / 2 - 2}" y="${wy}" width="4" height="${wh}" fill="${trim}"/><rect x="${wx}" y="${wy + 30}" width="${ww}" height="3" fill="${trim}" opacity=".8"/>`)
          const curtain = R() < .4 || inAt(p) > .5
          if (curtain) out.push(`<path d="M${wx + 3} ${wy + 3}h${f1(ww * .28)}q-8 ${wh * .5} 4 ${wh - 6}h-${f1(ww * .28 + 4)}z" fill="${mix(LAUNDRY[Math.floor(R() * LAUNDRY.length)], '#FFFFFF', .35)}" opacity=".85"/>`)
          /* aircon compressor on its ledge, every other bay */
          if (R() < .42) { const ax = x + 170, ay = y + 58; out.push(`<rect x="${ax}" y="${ay}" width="54" height="40" rx="3" fill="${lit('#EEF0EE', ax)}"/><circle cx="${ax + 22}" cy="${ay + 20}" r="13" fill="none" stroke="${lit('#A9B0B4', ax)}" stroke-width="2.4"/><rect x="${ax - 4}" y="${ay + 40}" width="62" height="5" fill="${dk}" opacity=".5"/>`) }
          /* pots on the sill */
          if (R() < .3) { const px = wx + 14 + R() * 70; out.push(`<path d="M${f1(px)} ${wy + wh + 4}h18l-3 12h-12z" fill="#B5654A"/><circle cx="${f1(px + 9)}" cy="${wy + wh}" r="10" fill="${lit('#5E9A4E', px)}"/>`) }
          /* the rack: two brackets and one bamboo pole across the bay, under the sill */
          const py = y + 122, bam = lit('#CBB585', x), node = lit('#A8915E', x)
          out.push(`<path d="M${x + 22} ${py - 14}v16M${x + BAY - 22} ${py - 14}v16" stroke="${dk}" stroke-width="4" opacity=".7"/>`)
          out.push(`<rect x="${x + 6}" y="${py - 3}" width="${BAY - 12}" height="7" rx="3.5" fill="${bam}"/><path d="M${x + 60} ${py - 3}v7M${x + 130} ${py - 3}v7M${x + 196} ${py - 3}v7" stroke="${node}" stroke-width="2"/>`)
          /* the washing: none at the rain stop (pulled in) and fewer at dusk; the live layer adds the ones that move */
          if (B.live) continue
          const keep = inAt(p) > .3 ? 0 : dusk > .5 ? .25 : .82
          let cx = x + 34
          while (cx < x + BAY - 30) {
            const kind = Math.floor(R() * 6), wid = [96, 74, 58, 52, 66, 92][kind]
            if (cx + wid / 2 > x + BAY - 14) break
            if (R() < keep) out.push(cloth(kind, cx + wid / 2, py + 2, LAUNDRY[Math.floor(R() * LAUNDRY.length)], R))
            cx += wid + 6
          }
        }
        return out.join('')
      },
      live: () => {
        const out = []
        /* sunbirds: two near every stop, flitting between poles */
        const R = rng(77)
        for (let k = 0; k < NS; k++) for (let j = 0; j < 2; j++) {
          const x = k * STOP + 520 + R() * 1200, f = 1 + Math.floor(R() * 3)
          out.push(`<g class="bird" data-x="${f1(x)}" data-y="${FL0 + f * FH + 112}" data-k="${(R() * 20).toFixed(2)}" data-dx="${f1((R() < .5 ? -1 : 1) * (BAY + R() * BAY))}" data-dy="${R() < .5 ? -FH : 0}">
            <g class="bb"><path d="M-9 -2q2-10 12-8q8 2 7 10q-6 6-14 4z" fill="#7E8F3A"/><path d="M-6 2q6 6 14 0q-2 6-8 7q-5-1-6-7z" fill="#F2C94C"/><path d="M10 -5l9 3-9 1z" fill="#3A2E22"/><circle cx="5" cy="-5" r="1.4" fill="#1A1410"/><path class="wing" d="M-4 -4q-8-8-14-2q6 4 14 4z" fill="#5F6E28"/></g></g>`)
        }
        /* a towel that slips one peg every 37 s and is clipped back */
        for (const B of bays.filter(b => b.live)) out.push(`<g class="slip" data-x="${B.x + BAY / 2}" data-y="${B.y + 124}" data-k="${(B.s * 30).toFixed(1)}"><g class="tw"><rect x="-34" y="0" width="68" height="84" rx="2" fill="${LAUNDRY[1 + Math.floor(B.s * 10)]}"/><rect x="-34" y="70" width="68" height="4" fill="#00000030"/><rect x="-34" y="76" width="68" height="2" fill="#00000030"/></g>${peg(-28, 0)}<g class="pr">${peg(28, 0)}</g></g>`)
        /* the cat on block 214's parapet, the uncle with his kopi in block 216 */
        out.push(`<g class="cat" transform="translate(${2 * STOP + 1280} ${ROOF})" fill="#3A3330"><ellipse cx="0" cy="-10" rx="16" ry="10"/><circle cx="13" cy="-22" r="8"/><path d="M7 -28l2-8 5 6zM15 -29l4-7 2 8z"/><path class="tail" d="M-14 -6C-30 -6-30 -20-24 -28" fill="none" stroke="#3A3330" stroke-width="4" stroke-linecap="round"/></g>`)
        const ub = bays.find(b => b.b.num === '216' && b.f === 1 && b.x > 8 * STOP + 1300) || bays[0]
        out.push(`<g class="uncle" transform="translate(${ub.x + 38} ${ub.y + 22})"><rect width="120" height="82" fill="#3A4A58" opacity=".55"/><circle cx="64" cy="40" r="14" fill="#7A5A44"/><path d="M42 82q0-28 22-28t22 28z" fill="#FFFFFF" opacity=".9"/><g class="cup"><rect x="84" y="50" width="12" height="14" rx="2" fill="#FFFFFF"/><path d="M96 54q6 0 6 4t-6 4" fill="none" stroke="#FFFFFF" stroke-width="2"/></g></g>`)
        /* the window that lights late, at dusk */
        const lb = bays.find(b => b.b.num === '216' && b.f === 2 && b.x > 11 * STOP + 1100) || bays[0]
        out.push(`<g class="late" opacity="0"><rect x="${lb.x + 22}" y="${lb.y + 8}" width="152" height="112" rx="16" fill="#FFC872" opacity=".2"/><rect x="${lb.x + 38}" y="${lb.y + 22}" width="120" height="82" fill="#FFD58C"/><rect x="${lb.x + 96}" y="${lb.y + 22}" width="4" height="82" fill="#FFF1E6"/></g>`)
        return out.join('')
      },
      tick(node, t, still, cam, p, v) {
        const S = node.__f || (node.__f = { birds: [...node.querySelectorAll('.bird')].map(g => ({ g, bb: g.querySelector('.bb'), wing: g.querySelector('.wing'), x: +g.dataset.x, y: +g.dataset.y, k: +g.dataset.k, dx: +g.dataset.dx, dy: +g.dataset.dy })), slips: [...node.querySelectorAll('.slip')].map(g => ({ g, tw: g.querySelector('.tw'), pr: g.querySelector('.pr'), k: +g.dataset.k })), tail: node.querySelector('.cat .tail'), cup: node.querySelector('.uncle .cup'), late: node.querySelector('.late'), init: false })
        if (!S.init) { S.init = true; for (const s of S.slips) s.g.setAttribute('transform', `translate(${s.g.dataset.x} ${s.g.dataset.y})`) }
        const quiet = v?.el?.id === 's6', tt = still ? 3 : t, rain = rainAt(p), dusk = duskAt(p)
        const near = b => Math.abs(b.x - (cam.x + VW / 2)) < 1300
        for (const b of S.birds) {
          if (quiet || rain > .3 || dusk > .6 || !near(b)) { b.g.setAttribute('opacity', 0); continue }
          /* perch 4.2 s (a bob, a wing flick), flit .7 s on an arc to the next pole, perch, flit back */
          const per = 9.8, u = ((tt + b.k) % per) / per, seg = u < .43 ? 0 : u < .5 ? 1 : u < .93 ? 2 : 3
          const q = seg === 1 ? (u - .43) / .07 : seg === 3 ? (u - .93) / .07 : 0
          let x = b.x, y = b.y, flip = b.dx > 0 ? 1 : -1
          if (seg === 1) { x += b.dx * q; y += b.dy * q - 70 * Math.sin(Math.PI * q) }
          else if (seg === 2) { x += b.dx; y += b.dy; flip = -flip }
          else if (seg === 3) { x += b.dx * (1 - q); y += b.dy * (1 - q) - 70 * Math.sin(Math.PI * q); flip = -flip }
          const bob = seg === 0 || seg === 2 ? Math.max(0, Math.sin(tt * 5 + b.k)) * 2 : 0
          b.g.setAttribute('opacity', 1)
          b.g.setAttribute('transform', `translate(${f1(x)} ${f1(y - 10 - bob)})`)
          b.bb.setAttribute('transform', `scale(${flip} 1)`)
          b.wing.setAttribute('transform', seg === 1 || seg === 3 ? `rotate(${f1(Math.sin(tt * 40) * 30)})` : '')
        }
        for (const s of S.slips) {   /* the right peg slips, the towel swings on its left peg, and it is clipped back 2.4 s later */
          const u = still || quiet ? 0 : (tt + s.k) % 37, sw = u > 30 && u < 32.4 ? 1 : 0, e = sw ? Math.min(1, (u - 30) / .25) : 0
          const ang = sw ? 14 * e + 3 * Math.sin((u - 30) * 6) * Math.exp(-(u - 30) * 1.6) : 0
          s.tw.setAttribute('transform', `rotate(${f1(ang)} -28 0)`)
          s.pr.setAttribute('transform', sw ? `translate(${f1(-4 * e)} ${f1(30 * e)}) rotate(${f1(40 * e)} 28 0)` : '')
          if (!sw && !quiet) s.tw.setAttribute('transform', `rotate(${f1(Math.sin(tt * 1.1 + s.k) * .8)} 0 0)`)
        }
        S.tail.setAttribute('d', `M-14 -6C-30 -6 ${f1(-30 + 5 * Math.sin(tt * 1.6))} -20 ${f1(-24 + 6 * Math.sin(tt * 1.6 + .7))} -28`)
        const sip = (tt % 12) > 10.4 ? 1 : 0   /* the uncle lifts his kopi every 12 s */
        S.cup.setAttribute('transform', sip ? 'translate(-18 -22) rotate(-30 90 57)' : '')
        S.late.setAttribute('opacity', (dusk * sstep(4, 6, still ? 12 : t)).toFixed(2))
      },
    },
  ]
  /* mark one towel near the middle of each stop as the live one that slips */
  for (let k = 1; k < NS; k += 3) { const c = k * STOP + VW / 2 + 380, B = bays.filter(b => b.f === 2).sort((a, b) => Math.abs(a.x - c) - Math.abs(b.x - c))[0]; if (B) B.live = true }

  Pack.pan.scene({ width: W, seed: 7, lift: .02, entry: 0, printT: 14, sky, skyTop: p => { const h = hour(p); return `${h.top} ${h.top} ${h.mid}` }, planes })

  window.BLK = Object.assign(window.BLK || {}, {
    STOP, W, hour, ROOF, FL0, FH, BAY, mix, rainAt, duskAt,
    stop: (id, o = {}) => Pack.pan.stop(id, { x: (+id.slice(1)) * STOP, ...o }),
  })
})()
