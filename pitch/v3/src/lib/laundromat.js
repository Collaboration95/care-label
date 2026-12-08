/* The 24-hour laundromat: builds the world's parts on every slide before the engine starts.
   - .port        injects the face plate, the perforated drum (with three lifters), the shine, the chrome ring, hinges, handle
   - .hsign/.plate injects four screws, each slot at its own angle, and (sometimes) one chipped corner of enamel
   - every slide  a floor strip, the fluorescent tube, a moth that circles it on the deck clock, one flicker every ~41 s
   The drum tumble itself is CSS (.slide.play .drum-t), so it plays on forward changes only, while content cuts. */
(() => {
  const NS = 'http://www.w3.org/2000/svg'
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }

  /* the drum: concentric rings of perforations plus three lifters, in a 200 × 200 box */
  const drumSvg = () => {
    let holes = ''
    for (const r of [34, 46, 58, 70, 82, 93]) {
      const n = Math.round(2 * Math.PI * r / 9.5)
      for (let i = 0; i < n; i++) {
        const a = (i + (r % 2 ? .5 : 0)) / n * Math.PI * 2
        holes += `<circle cx="${(100 + r * Math.cos(a)).toFixed(1)}" cy="${(100 + r * Math.sin(a)).toFixed(1)}" r="2.3"/>`
      }
    }
    let lifters = ''
    for (const a of [0, 120, 240]) lifters += `<g transform="rotate(${a} 100 100)"><path d="M93 4 L107 4 L104 30 Q100 34 96 30 Z" fill="#8D9AA2"/><path d="M93 4 L100 4 L98 31 Q96 32 96 30 Z" fill="#B7C2C8"/></g>`
    return `<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="#11181D" opacity=".85">${holes}</g><circle cx="100" cy="100" r="22" fill="#4C5961"/><circle cx="100" cy="100" r="22" fill="none" stroke="#7C8990" stroke-width="2"/>${lifters}</svg>`
  }
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e }

  document.querySelectorAll('.port').forEach(p => {
    p.prepend(el('div', 'drum', `<div class="drum-t">${drumSvg()}</div>`))
    p.prepend(el('div', 'face'))
    p.append(el('div', 'shine'), el('div', 'ring'), el('i', 'hinge a'), el('i', 'hinge b'), el('i', 'handle'))
  })

  document.querySelectorAll('.hsign,.plate').forEach((s, i) => {
    for (const c of ['tl', 'tr', 'bl', 'br']) { const sc = el('i', 'scr ' + c); sc.style.setProperty('--a', Math.round(rnd() * 180) + 'deg'); s.append(sc) }
    if (s.classList.contains('hsign') && i % 3 === 1) {   // one sign in three has lost a fleck of enamel near a corner
      const ch = el('i', 'chip'); ch.style.right = (38 + rnd() * 30).toFixed(0) + 'px'; ch.style.bottom = '6px'; s.append(ch)
    }
  })

  const moth = '<svg viewBox="0 0 18 12"><path d="M9 6 L1 1 Q0 6 3 9 Z M9 6 L17 1 Q18 6 15 9 Z" fill="#E9E2C8" opacity=".85"/><rect x="8.2" y="3" width="1.6" height="7" rx=".8" fill="#5B5446"/></svg>'
  document.querySelectorAll('section.slide:not(.no-tube)').forEach((s, k) => {
    if (!s.querySelector(':scope>.floor')) s.prepend(el('div', 'floor'))
    const tube = el('div', 'tube', '<b></b><i></i>'), m = el('div', 'moth', moth)
    s.append(tube, m)
    const still = s.classList.contains('still-slide')
    if (still) m.remove()
    const tubeI = tube.querySelector('i')
    Deck.clock(s, (t, _, frozen) => {
      // flicker: twice, briefly, every 41 s (offset per slide so it never syncs with a slide change)
      const f = t % 41
      tubeI.style.opacity = (!frozen && (f > 3 && f < 3.08 || f > 3.18 && f < 3.24)) ? .35 : 1
      if (still || frozen) return
      // the moth: a slow lissajous around the tube, with a quick wobble
      const a = t * .9 + k, x = 1460 + Math.sin(a) * 290 + Math.sin(t * 7.3) * 6, y = 34 + Math.abs(Math.sin(a * 1.7)) * 46 + Math.cos(t * 9.1) * 4
      m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.cos(a) * 25).toFixed(0)}deg) scaleX(${(.6 + .4 * Math.abs(Math.sin(t * 23))).toFixed(2)})`
    }, { printT: 8 })
  })
})()
