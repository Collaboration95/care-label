# Care Label — UI/UX Audit

## Found
- **Clothesline icons:** Wash-symbol SVGs omitted inline `fill="none"` (risking solid black fills), hand-wash/fold-square paths read ambiguously, and wooden clothespins overlapped tag icons.
- **Missing safety footer:** Stitch, Swap, and Move card all lacked the mandatory chat-size safety footer (`Everyday preference. Ask what helps today. Danger now? Call 995.`).
- **Swap missed chat-first flow:** Screen 3 showed raw form inputs with heavy top/bottom dead space, no WhatsApp-like sticker bubble, and no explicit friend-side `"Save to my clothesline"` import.
- **Basket & Stitch spec drift:** Basket lacked a quiet `"Pass · keep private draft"` option and demoted `"Just vibes"`; Stitch pre-filled `Counsellor · Ms Tan` and listed `Mum` instead of un-prefilled SPEC order.
- **Move card gaps:** Friend's concrete decision (`"Want me to save you a seat again?"`) wasn't visible, and `"This feels heavy"` only toggled a 1-line note without the full loop-in sheet + talk-to-a-person path.
- **Contrast & dead space:** `#C83E31` on `#FCEAE8` failed WCAG AA (4.28:1); Stitch, Swap, and Safety screens had excessive dead space.

## Fixed
- **Wash symbols & Clothesline:** Redrew ISO hand-wash bowl, symmetric fold square, and tumble circle with explicit `fill="none" stroke="currentColor"`, lifted pegs cleanly above tags, and framed icons cleanly on all 4 hanging tags.
- **Mandatory safety footer:** Added legible `Everyday preference. Ask what helps today. Danger now? Call 995.` to Stitch, Swap sticker export, Move card, and the heavy loop-in sheet.
- **Swap chat sticker:** Replaced default form view with a large sticker inside a WhatsApp-like private chat bubble, explicit friend-side `"Save to my clothesline +"` button, collapsible `Edit` drawer, and `Owner-only · link stays in #fragment`.
- **Basket & Stitch alignment:** Elevated `"Just vibes"` to a first-class bordered card with wash icons, added quiet `"Pass · keep private draft"`, enlarged Stitch's cotton tag to fill the viewport, and set `"Who I'd want looped in"` to un-prefilled `School counsellor · mindline 1771 · Trusted adult`.
- **Move card & Heavy sheet:** Added visible `"Your move"` picker starting on `"Want me to save you a seat again?"` (wired to WhatsApp + `Did it ✓`), and upgraded `"This feels heavy"` into a grounded sheet listing counsellor / `mindline 1771` / trusted adult plus `"Talk to a person now →"`.
- **Accessibility & verification:** Darkened accent to `#B33024` (all text pairs ≥5.44:1 AA), kept UI copy ≤6 words, verified zero `6389 2222` (numbers: `995 · SOS 1767 · CareText 9151 1767 · mindline 1771`), `prefers-reduced-motion`, `:focus-visible`, zero console errors, zero overflow, and regenerated tiled `preview.png`.
- Orchestrator post-panel fix (21:00): removed the impossible 'rough day' badge on the clothesline, un-prefilled the counsellor ("The one they choose"), and added the 'Longer, or worried? Check in today.' boundary to keep jio-ing me. preview.png predates these three edits; screens re-checked in headless Chrome.
