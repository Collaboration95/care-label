/* The red thread (v1 carry device). One thread runs edge to edge through every slide and never breaks: each slide's
   carry thread enters the left edge at the height where the previous slide's thread left the right edge, runs through
   that slide's figure (the arrow row, the clothesline, the timeline) and leaves again.
   Markup: <svg class="thr" viewBox="0 0 1920 1080" data-d="M-20 440 …" [data-t="ms"] [data-dur="ms"] [data-needle]
   [data-still]></svg>. The lib builds four strokes from one path (solid shadow, ink outline, red core, a pale twist)
   and, on a forward arrival, pulls the thread through left to right behind a needle (≤ 1.1 s) while the content
   cuts. Still slides (the safety slide) and print show the thread at rest. Several .thr on a slide play in order of
   data-t (the ramble → tag threads on the stitch slide). */
(() => {
  const NS = 'http://www.w3.org/2000/svg'
  const all = [...document.querySelectorAll('svg.thr')]
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
  for (const svg of all) {
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('preserveAspectRatio', 'none')
    const d = svg.dataset.d
    const mk = cls => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); svg.appendChild(p); return p }
    svg._p = [mk('th-s'), mk('th-o'), mk('th-c'), mk('th-h')]
    if (svg.hasAttribute('data-needle')) {
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'th-n')
      // eye at the origin (where the thread is tied), point forward along the path
      g.innerHTML = '<path d="M-6 0C-6-4.6-1-5.2 4-4.2L74-.9Q80 0 74 .9L4 4.2C-1 5.2-6 4.6-6 0Z" fill="#E9E6E0" stroke="#2B2620" stroke-width="3" stroke-linejoin="round"/><ellipse cx="2" cy="0" rx="5" ry="1.6" fill="#2B2620"/><path d="M10-2.4L60-1" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>'
      g.style.opacity = 0; svg.appendChild(g); svg._n = g
    }
  }
  const restAll = el => el.querySelectorAll('svg.thr').forEach(svg => {
    svg._raf && cancelAnimationFrame(svg._raf)
    svg._p.forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = '' })
    svg._p[3].style.opacity = ''
    if (svg._n) svg._n.style.opacity = 0
  })
  const pull = svg => {
    const [s, o, c, h] = svg._p, L = c.getTotalLength(), dur = +(svg.dataset.dur || 1000), delay = +(svg.dataset.t || 0)
    const hide = v => [s, o, c].forEach(p => { p.style.strokeDasharray = `${L} ${L + 40}`; p.style.strokeDashoffset = v })
    hide(L); h.style.opacity = 0
    const t0 = performance.now() + delay
    const tick = now => {
      const raw = (now - t0) / dur, q = Math.min(1, Math.max(0, raw)), e = ease(q), at = L * e
      hide(L - at)
      if (svg._n) {
        const a = c.getPointAtLength(at), b = c.getPointAtLength(Math.max(0, at - 6)), ang = Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI
        // the needle dips in and out of the cloth as it goes: a small bob, like a running stitch
        const bob = Math.sin(e * Math.PI * 9) * 3
        svg._n.setAttribute('transform', `translate(${a.x.toFixed(1)} ${(a.y + bob).toFixed(1)}) rotate(${ang.toFixed(1)})`)
        svg._n.style.opacity = raw <= 0 || q >= 1 ? 0 : 1
      }
      if (q < 1) svg._raf = requestAnimationFrame(tick)
      else { [s, o, c].forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = '' }); h.style.transition = 'opacity .25s'; h.style.opacity = '' }
    }
    svg._raf = requestAnimationFrame(tick)
  }
  // helpers for slides that route a thread from measured layout: Thread.at(el, 'l'|'r'|'c', dy) → [x, y] in stage px
  window.Thread = {
    set(svg, d) { svg.dataset.d = d; svg._p?.forEach(p => p.setAttribute('d', d)) },
    // layout box in stage px, ignoring transforms (arrival motion and tilts never move the route)
    at(node, side = 'c', dy = 0) {
      const sec = node.closest('section.slide')
      let x = 0, y = 0, n = node
      while (n && n !== sec) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent }
      const w = node.offsetWidth, h = node.offsetHeight
      return [Math.round(side === 'l' ? x : side === 'r' ? x + w : x + w / 2), Math.round(y + h / 2 + dy)]
    },
  }
  let last = null
  Deck.onChange((el, ctx) => {
    if (last && last !== el) restAll(last)
    last = el
    restAll(el)
    if (!ctx.play) return
    el.querySelectorAll('svg.thr:not([data-still])').forEach(pull)
  })
})()
