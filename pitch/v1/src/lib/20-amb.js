/* Adds the far-off sunbird to every slide marked data-amb (one sky, one clock; see 20-amb.css). */
(() => {
  const bird = '<svg viewBox="0 0 58 34" aria-hidden="true"><path d="M40 15 Q52 13 57 19" fill="none" stroke="#2B2620" stroke-width="2.2" stroke-linecap="round"/>' +
    '<ellipse cx="28" cy="19" rx="14" ry="9" fill="#7E8F3A" stroke="#2B2620" stroke-width="2"/><path d="M20 24 Q28 30 38 22" fill="#F2C94C" stroke="none"/>' +
    '<circle cx="36" cy="16" r="1.6" fill="#2B2620"/><path d="M14 18 L2 13 L5 22 Z" fill="#5F6E28" stroke="#2B2620" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path class="w" d="M24 15 Q20 2 31 4 Q32 12 28 15 Z" fill="#5F6E28" stroke="#2B2620" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  document.querySelectorAll('section.slide[data-amb]').forEach(s => {
    const d = document.createElement('div'); d.className = 'sunbird'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = `<i>${bird}</i>`
    s.prepend(d)
  })
})()
