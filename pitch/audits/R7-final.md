# R7 Final Pitch Deck Audit (`pitch/final`)

Audited `out/00.png`–`12.png` (1920×1080), `out/motion/00`–`12` (`-a`/`-b`), `src/slides/*.html`, `theme.css`/`base.css`, `pitch/script.txt`, `pitch/BRIEF.md` (C1–C17), and `out/deck.pdf`.

## Findings (most severe first)

- **slide 10 · Spoken Impart sounds confirmed & `Weeks 3–4` dropped (C10, C11) ·** `<b>Say</b>`/`script.txt` qualifies only Rivervale CC as proposed (`"Impart and young people... review the wording, then ... Rivervale CC, our proposed host"`), leaving Impart sounding confirmed; adding `Today` also dropped `Weeks 3–4` from the strip (now notes-only). **Exact fix:** change `10-pilot.html` `<b>Say</b>` and `script.txt` to `"we'd ask Impart and young people with lived experience to review the wording"`; make `#s10 .ribbon` 4 columns (`repeat(4,1fr)`) and restore `Weeks 3–4` (`14-day question` / `ask the person invited`).
- **slide 00 · `[team]` placeholder in `<b>Say</b>` and `script.txt` ·** `"Hi, we're [team], and this is Care Label."` **Exact fix:** replace `[team]` with the team name in `00-intro.html` and `pitch/script.txt`.
- **slide 03 · SVG tag fine print under 24 px (`21.6–22.6 px`) ·** In `#s3 .foot` (`viewBox="0 0 592 168"` at 582 px), `.nd` (`A care label, not a diagnosis.`) renders at ~21.6 px and `.chk` (`If I'm quiet much longer...`) at ~22.6 px on an HTML/SVG tag reconstruction. **Exact fix:** set `.chk`/`.nd` to `24px` (`viewBox="0 0 600 176"`, `y="26/56/90/126/162"`, tighten `#s3 .big` padding).
- **slide 02 · Stray comma on 35.1% card ·** `of 940 Singapore students aged 14–18,` splits subject from verb. **Exact fix:** delete the trailing comma in `02-needs.html` line 22.
- **slide 09 · Hollow gap & staggered dividers across cards ·** `margin-top:auto` inside `min-height:640px` leaves a ~190 px gap in `Their words` and misaligns the three dashed rules. **Exact fix:** set `#s9 .l { min-height:190px }`, `.e { margin-top:24px }`, and `.c { min-height:560px }`.
- **slide 07 · Wrapped PIAL bullet centres dash between two lines ·** `#s7 .now::before` (`top:50%`) places the red dash mid-gap on `we ask whether / a friend acted`. **Exact fix:** set `top:.62em`.
- **slide 05 · Sliced `12:16 ✓✓` sliver at top of right phone (minor) ·** Top edge of `21-stage-friend-chat.png` below `< (K) Kai` shows a half-cut prior bubble. **Exact fix:** optional — mask top ~24 px of the chat pane or recapture scrolled slightly lower.
- **slide 12 · Minor casing/wording drift in hidden appendix cards ·** Card 7 writes `NYC microgrant` (C12: `NYC Microgrant`); Card 1 omits `Singapore` and `aged`. **Exact fix:** change to `NYC Microgrant` (Card 7) and `35.1% of 940 Singapore students aged 14–18` (Card 1).

## Verified Clean

- **Legibility & motion:** All other text ≥ 24 px, contrast ≥ 5.7:1, digits clear, red thread clears text, no unintended clipping (`04` `← Back` and `06` phone top clean; `06` bottom cut deliberate), `00`–`12` `-a`/`-b` clean.
- **Facts & demo:** Crisis numbers exact (`995`, `SOS 1767`, `SOS CareText WhatsApp 9151 1767`, `mindline 1771`, `WhatsApp +65 6669 1771`; zero `6389 2222`); 94.1% and 35.1% scoped accurately; slides 03–04 tag copy matches `0c0d0bc` phone screenshots verbatim; on-slide partners marked proposed; costs marked `est.`/`illustrative`/`free tier`; `Dramatised demo` on 01/04/05; QR (476 px) encodes `https://care-label.54-251-104-130.sslip.io`.
- **Notes:** All `<b>Say</b>` (00–11) match `pitch/script.txt` verbatim; no unverified claims beyond slide 10 Impart phrasing.
- **PDF (`out/deck.pdf`):** 13 pages, 3.57 MB, 1440×810 pts, `Title: Care Label`, zero blank pages, all 13 match `out/00.png`–`12.png` (and `media/deck.pdf`).

## Headline-Only Read (00–11)

00. Care Label · 01. You'd save Kai a seat. You don't want to push. · 02. Awareness is high. Needing help still feels weak. · 03. Made on a calm day. Read on a rough one. · 04. Spill messy. Peggy stitches it neat. · 05. “Want me to save you a seat again?” · 06. A heavy ramble opens human help. · 07. Tips for everyone. A tag for one friend. · 08. Three outcomes. The person invited tells us if it worked. · 09. Why we think it could help. · 10. We'd start with a paper kit at a community centre. · 11. Not a diagnosis. A care label.

**Story check:** Yes — the 12 headlines tell the full arc cleanly.

**Verdict: fix first** — resolve slides 10, 00, 03, and 02 (plus quick polish on 09/07/12), then ship.
