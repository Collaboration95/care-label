# R2 Final Pitch Deck Audit (`pitch/final`)

Audited all 13 slides (`out/00.png`–`12.png`, 1920×1080), `src/slides/*.html`, `theme.css`/`base.css`, motion pairs (`00`, `02`, `04`, `06`, `08`, `10`), `pitch/script.txt`, `pitch/BRIEF.md` (C1–C17), and `out/deck.pdf`.

## Findings (most severe first)

- **slide 02 · Missing C4 strategy line & `aged` in C2 ·** Add a centred 24 px bottom strip (`2023 National Mental Health and Well-Being Strategy: campaigns alone would not be effective`, required by C4 and referenced in `<b>Say</b>`); change `students, 14–18,` to `students aged 14–18`; align `<b>Say</b>` and `script.txt` from `"would not be enough"` to `"would not be effective"`.
- **slide 10 · Spoken `<b>Say</b>` sounds like Impart is confirmed; `Weeks 3–4` looks empty; `S$0 hosting` omits `(free tier)`; `10-a` swing overlaps ribbon ·** Update `<b>Say</b>` (and `script.txt`) to `"Week one, we'd invite Impart and young people with lived experience to review the wording"` (slide marks `Impart (proposed)` but spoken copy does not); add `<p class="d">14-day question, same in both arms</p>` under `Weeks 3–4`; append `(free tier)` to `S$0 hosting`; start `s10-swing` at `10deg` (or shift `.price` down `14px`) so `10-a` clears the ribbon.
- **slide 04 · Right phone clips `← Back` to `Back` in curved bezel ·** `#s4 .p03 .screen img` (`left:-21px; top:-59px`) slices off `←` and crowds `Back` against the corner; mask the top `68px` of `.p03 .screen` with `var(--cotton)` (or crop cleanly below `← Back` and adjust `.lit` tops).
- **slide 11 · QR matrix shrinks to 390 px (< 420 px spec) with blurred shadow ·** `<img class="qr">` inherits `base.css`'s `.qr` (`padding:28px; box-shadow:var(--sh-card)` with `border-box`), reducing the QR matrix inside `446px` to `390×390 px` and adding blur inside a solid-shadow card; on `#s11 .qr`, set `padding:0; border-radius:0; box-shadow:none; background:none;` (`.qrt` already provides a 56 px white quiet zone).
- **slide 09 · Low-contrast citations (3.72:1) & `If running long` note overclaims WRAP ·** `.w` uses `--ink-3` (`#8C8273` on `#FFFDF7`); change `#s9 .w` to `color:var(--ink-2)` (7.53:1). `<b>If running long</b>` (`"each has evidence behind it"`) diverges from `script.txt` and overclaims WRAP (C9: inspiration only); match `script.txt` (`"The owner chooses what to share, and the move sits in the chat."`).
- **slide 00 · `00-b.png` missing exit thread; `[team]` placeholder in `<b>Say</b>` ·** Pull exit-thread timing forward (`ex = P(t, 1.45, .35)`) so `-b` finishes drawing the carry thread; replace `[team]` before delivery.
- **slide 12 · Appendix card typo, contrast, and wording drift ·** In Card 1, fix `"measured helping not significantly at 12 months"` → `"not significantly improved at 12 months"` and add `"programme"` (`FY2025 programme participants`); set `#s12 .acard p.s` to `color:var(--ink-2)` (currently 3.72:1); scope Card 8 from `"The facilitator guide and the tag carry..."` to `"The facilitator guide carries..."` (that line is not on the tag); update Tile 7 to `"Est. ≈ S$300 month one, ~S$0.01/label (illustrative), S$0 free tier."`
- **slide 05 · Red thread shadow kisses `Seat saved.` border; sliced `12:14` stub in chat capture ·** Move `#s5 .saved` to `top:582px` and `.pass` to `top:504px` for clean clearance; optionally recapture `21-stage-friend-chat.png` scrolled ~20 px lower to hide the pre-cropped `12:14` bubble stub below `< (K) Kai` (header itself is intact).
- **slide 06 · Dynamic Island crowds `Talk to someone now`; tight `1767`/`mindline` gap ·** Phone top is intact (deliberate bottom cut works), but Dynamic Island sits ~2 px above the title; add `padding-top:24px; background:#EFECE7` to `#s6 .p13>img` and widen `#s6 .nums` `gap` from `40px` to `52px`.
- **slide 08 · Heavy `4px` red strikethrough slightly obscures barrier chips ·** Thin `#s8 .bar` strike line from `4px` to `2.5px`.

## Verified Clean

- **Legibility & facts**: All slide text ≥ 24 px (`lint.txt` clean); digits crisp; thread clears text on 01/06/11; `Dramatised demo` on 01, 04, 05; exact tag copy and crisis numbers (`995`, `SOS 1767`, `SOS CareText WhatsApp 9151 1767`, `mindline 1771`, `WhatsApp +65 6669 1771`; zero `6389 2222`).
- **Motion**: `02`, `04`, `06`, `08` readable at `-a` and complete at `-b`.
- **Speaker notes**: Every `<b>Say</b>` (00–11) matches `pitch/script.txt` verbatim.
- **PDF (`out/deck.pdf`)**: 13 pages, 3.69 MB (under 5 MB goal / 20 MB cap), 1440×810 pts, zero blank pages, all 13 pages match `out/00.png`–`12.png` (minor: PDF title metadata is `about:blank`).

**Verdict: fix first** — resolve slides 02, 10, 04, 11 (and quick contrast/note fixes on 09, 00, 12), then ship.
