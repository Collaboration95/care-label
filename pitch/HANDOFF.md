# Care Label pitch: handoff

## Where everything is

| What | Path |
|---|---|
| Final deck (self-contained, double-click) | `pitch/final/index.html` |
| Final PDF | `pitch/final/out/deck.pdf` → copied to `media/deck.pdf` |
| Slide PNGs + contact sheet | `pitch/final/out/NN.png`, `pitch/final/out/sheet.png` |
| Speaker script (spoken path, ~577 words, ~4:16) | `pitch/script.txt` (identical to each slide's `<b>Say</b>` notes) |
| Judge Q&A (12 questions; the appendix slide is retired to `pitch/final/retired/12-appendix.html`) | `pitch/faq.txt` |
| Hub brief: ethos, claims with sources, spine, world bible, feedback tracker | `pitch/BRIEF.md` |
| Audits | `pitch/audits/` (R0 fact check, R1 critic, R1 legibility, R2 final, R4 critic, R7 final, R10 audit, R13 final: ship, R14 verbosity) |
| The four variant decks (reference only) | `pitch/v1` … `pitch/v4`, filmstrip `pitch/compare/compare.png` |
| Screen capture tools | `pitch/tools/regen-capture.py` (rebuilds `capture.mjs` from the app's `scripts/shots.mjs`), `pitch/tools/capture.mjs` (phone screens), `pitch/tools/capture-stage.mjs` (two-phone Stage run) |

## Presenting

- Open `pitch/final/index.html` in Chrome. Click, → or Space advances; 0 = empty intro (first press plays the reveal); 1–9 jump to slides; `n` toggles notes; `f` fullscreen. The deck is 12 slides (0–11); the close slide stays up for Q&A.
- Before presenting: replace `[team]` in slide 0's notes / the script opening with the team name, and scan the close-slide QR with a phone once (it points to https://care-label.54-251-104-130.sslip.io).
- No on-slide "Dramatised demo" labels (removed at the user's request); the notes on slides 1 and 5 still say the names and chats are fictional, if asked. Never say IMH 6389 2222.

## What changed per round

- **R0 (21:55 SGT Tue)**: brief read; heartbeat on; live screens and the driven two-phone Stage run captured into `pitch/shared/`; ethos picked ("Say what helps on a calm day, so friends can show up on a rough one."); 11-slide spine; script and FAQ drafted.
- **R0.1 (22:05)**: Neon fact check: stat wording aligned to verified sources (BtL as cited, Pang "thought they", NUS intentions, strategy "would not be effective", Hart/Mulfinger scope), full crisis list, full PIAL credit, slide 9 → "Why we think it could help.", slide 10 → "We'd start with a paper kit at a community centre.", costs est./illustrative. App round 2 changed the tag copy: screens recaptured.
- **R1 (22:15)**: four Opus lanes: v1 Peggy's red thread, v2 HDB laundry day, v3 24-hour laundromat, v4 cross-stitch field. Fable critic: v1 8 > v2 7 > v4 6 > v3 5.5; Neon legibility: v3 > v1 > v2 > v4 (v4's pixel digits misread 35.1 as 38.1). Pick: v1.
- **R2 (22:40)**: merge into `pitch/final`: v4's cross-stitched wordmark in the reveal, v3's bold consequences on slide 1, one hero per slide (94.1%, 14 days, est. ≈ S$300), v2's wash-symbol decode (3), lit fields on a big real screen (4), red 995 card (6) and swing price tag (10), v4's chair and cups (5); thread routed clear of all text; nothing under 24 px; notes = script; appendix cards filled.
- **R3 (23:00)**: Neon final audit fixes: "aged 14–18", proposed wording spoken on slide 10, weeks 3–4 detail, free tier, "← Back" crop, QR ≥ 420 px, citation contrast, appendix typos, reveal exit thread.

- **R5 (23:25)**: fresh Fable critic (7.7/10) → script rewritten to 566 words ("This is the live app; Kai and the chat are made up", "never reads that chat", fair comparison, exact 14-day question); slide 10 gets a "Today: live web app" cell, paper kit → app row, 1,000 labels ≈ S$10; slide 7 fair axes, thread to mindline · SOS; slide 8 no strike-throughs, "The person invited tells us if it worked."; slide 6 "A heavy ramble opens human help." + loop-in strip; slide 2 strategy band; slide 9 Hart wording; "room to say no". Slide 2 runs 69 words (lint max 60) on purpose: every word is required claim wording or a citation.
- **R6 (23:35)**: app deploy 0c0d0bc: screens recaptured; slides 3–6 show the new tag ("KAI'S CARE LABEL", one symbol, "Bring bubble tea and sit with me.", check-in line, bold "Danger now? Call 995."), the new "Sound like you?" review screen and help sheet; 94.1% is the clear hero again (twice 35.1%).
- **R7**: Neon final audit (audits/R7-final.md) → fixed slide 10 (Weeks 3–4 "14-day question" cell, Say line matches script), slide 2 comma, slide 3 fine print to 24px+, slide 7 dash, slide 9 spacing, appendix wording.
- **R8**: app a7d4298: slide 4 stitch screen + lit rows, slide 5 friend chat (Kai "Can, thanks. See you at lunch.", Peggy "See you at lunch."), slide 11 Peggy line, script slide 5. Recapture: `python3 pitch/tools/regen-capture.py && node pitch/tools/capture.mjs && node pitch/tools/capture-stage.mjs`; slide 5's friend phone is a crop of stage/30-chat.png (`sips -c 1540 724 --cropOffset 240 2288`).
- **R9**: app c3351a9: slide 3 tag + YOU COULD ASK row; slide 4 stitch screen + lit rows; slide 5 back phone is screens/05-swap.png (new preview); script slide 5 "Jie Wen uses the line on the tag".
- **R10 (01:10)**: app deploy after 6282d00: Stage chat tag now carries YOU COULD ASK; slide 5 friend phone recropped so both phones match.
- **R11 (01:50)**: Neon audit audits/R10-audit.md → ship (doc nits fixed). Media thread notes: slides 1–3 narration trimmed (~32 words), cues re-timed to ~4:16; slide 6 loop-in line now matches the app ("If you're worried, you can ask my school counsellor."). Script block headers and the anchors "Peggy", "Want me to save", "If a ramble" are kept for the video pipeline.
- **R12 (01:40)**: media review (Astra): slide 2 headline read as our judgment → now "Awareness is high. A third fear looking weak." (35.1% card carries the exact wording and source).
- **R13 FINAL (02:45 SGT Wed)**: app frozen at 62fc4ab → final recapture (only change: slide 4 ramble screen "No writing needed."). Neon final audit audits/R13-final.md → **ship** (notes = script word for word, numbers verified, no 6389 2222, PDF 3.6 MB / 13 pages). Last two stale "loyalty, not snitching" spec lines in BRIEF fixed. Final PDF → `media/deck.pdf`; build thread pinged to rebuild the presentation video; heartbeat paused.
- **R14 (user request)**: appendix slide removed from the deck (file kept in `pitch/final/retired/`), "Dramatised demo" labels removed from slides 1, 4, 5. Neon verbosity review (audits/R14-verbosity.md) → cuts applied: slide 2 cite shortened; slide 3 chips and tag fine print (kept "Danger now? Call 995."); slide 5 time chip and "I'll pass today" line; slide 6 WhatsApp line and "Everyday preference"; slide 7 PIAL full name, "one-off worksheet"; slide 8 headline "Three outcomes. Measured by the person invited." and answer chips; slide 9 shorter evidence lines; slide 10 headline "We'd start with a paper kit.", kit-reuse and hosting lines. Rejected: slide 4 callout cards (they are the stitch), slide 8 barrier chips (PS mapping), slide 2 35.1% wording (exact source wording), slide 3 YOU COULD ASK (sets up slide 5). Script unchanged. PDF 12 pages.

## Open / for the user

- Team names (not in the repo by design).
- One physical QR scan from a projector or the PDF.
- The app is frozen at 62fc4ab. If it changes anyway: `python3 pitch/tools/regen-capture.py && node pitch/tools/capture.mjs && node pitch/tools/capture-stage.mjs`, swap slides 3–6 (paths in R8–R10 above), re-export with the pitch-deck skill's `scripts/export.mjs pitch/final`, run `python3 tools/pdf-title.py out/deck.pdf "Care Label"` in `pitch/final`, copy to `media/deck.pdf`.
- The media thread's video pipeline maps one script block per page and anchors on "Peggy", "Want me to save" and "If a ramble"; tell it if those change.
