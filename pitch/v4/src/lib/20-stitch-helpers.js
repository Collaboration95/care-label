/* Helpers shared by the slides: measure a laid-out element in stage px (so stitched arrows meet real chips), a
   stitched arrow, a fraying run (dropped stitches), and running-stitch threads that draw themselves (slide 4). */
;(() => {
  const SF = window.SF
  /* stage px box of an element, relative to its slide */
  SF.box = el => {
    let x = 0, y = 0, n = el
    const sec = el.closest('section.slide')
    while (n && n !== sec) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2, r: x + el.offsetWidth, b: y + el.offsetHeight }
  }
  const G = SF.G, cell = v => Math.round((v - G / 2) / G)
  SF.cell = cell
  /* a horizontal stitched arrow from x0 to x1 (stage px) at height y; fray > 0 drops stitches toward the head */
  SF.arrow = (x0, x1, y, k = 'cream', o = {}) => {
    const c0 = cell(x0), c1 = cell(x1), r = cell(y), out = []
    for (let c = c0; c <= c1 - 1; c++) out.push({ c, r, k })
    out.push({ c: c1 - 2, r: r - 2, k }, { c: c1 - 1, r: r - 1, k }, { c: c1, r, k }, { c: c1 - 1, r: r + 1, k }, { c: c1 - 2, r: r + 2, k })
    if (o.fray) {   /* the thread gives out: half stitches, then gaps */
      const n = out.length - 5, from = Math.floor(n * (1 - o.fray))
      return out.filter((q, i) => {
        if (i < from) return true
        const p = (i - from) / Math.max(1, out.length - from), h = Math.sin(i * 12.9898) * 43758.5453 % 1
        if (Math.abs(h) < p * .75) return false
        q.half = Math.abs(h) < p * 1.1 ? true : q.half; q.a = 1 - p * .45
        return true
      })
    }
    return out
  }
  /* running-stitch threads that draw themselves: <svg class="threads"><g data-from="#a" data-to="#b"></g>…</svg> */
  SF.threads = (svg, { bend = .45, gutter = 0 } = {}) => {
    const sec = svg.closest('section.slide')
    svg.querySelectorAll('g[data-from]').forEach((g, i) => {
      const a = SF.box(sec.querySelector(g.dataset.from)), b = SF.box(sec.querySelector(g.dataset.to))
      const x0 = a.r + 14, y0 = a.cy, x1 = b.x - 18, y1 = b.cy, gx = Math.max(x0, gutter), dx = (x1 - gx) * bend
      const d = `M${x0} ${y0} L ${gx} ${y0} C ${gx + dx} ${y0}, ${x1 - dx} ${y1}, ${x1} ${y1}`
      g.innerHTML = `<path class="shadow" d="${d}"/><path class="run" d="${d}" mask="url(#tm${i}-${sec.id})"/><mask id="tm${i}-${sec.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080"><path class="reveal" pathLength="1" d="${d}"/></mask><circle class="knot" cx="${x0 - 2}" cy="${y0}" r="7"/><path class="needle" d="M${x1 - 30} ${y1 - 7} L ${x1 + 4} ${y1} L ${x1 - 30} ${y1 + 7} Z"/>`
    })
  }
})()
