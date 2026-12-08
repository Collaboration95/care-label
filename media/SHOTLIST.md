# Care Label · shot list (locked)

Source build: final `main` after the ~06:30 deploy. Capture from `http://localhost:8787` (same build as live), re-run the same scripts on that build.

## Rules
- 1920×1080, 30 fps, H.264 `crf 18`, `yuv420p`, `+faststart`. Each file ≤ 50 MB.
- No zoom: no punch-in, crop-in, scale or Ken Burns in the edit. The Stage's own phone focus (app UI) is kept as built; nothing is added on top.
- "Dramatised demo" visible on all app footage (Stage shows it bottom-left; walkthrough frame prints it bottom-left).
- Music: one calm instrumental generated with ElevenLabs Music, credited in the end card and README. Silent on every safety / help beat.
- No browser chrome, URLs, terminals or keys. Mouse parked off-frame. Fonts loaded before frame 0.
- Cards: cream `#FBF6EC`, ink `#2B2620`, thread red `#B33024`, Fredoka. 2–5 words. No gradients, no emoji.

## Capture
- CDP `Page.startScreencast` (PNG, every frame) with timestamps → CFR 30 fps in ffmpeg. Fallback: Playwright `recordVideo` at 1920×1080.
- Stage: load `/?stage=1` idle, wait `document.fonts.ready` + iframe Basket ready, start capture, click Replay. Hold to ≥ 17 s (payoff settles ~15.5 s).
- Safety: from the final hold, click Safety gate; hold the still screen ~8 s.
- Phone: 390×844 at deviceScaleFactor 2, composed once into a fixed 1920×1080 frame (phone left at fixed size, callouts in the right margin). The phone never moves or resizes.

## (a) Product demo · `media/care-label-demo.mp4` · ~38 s
| # | Time | Source | On screen | Text | Audio |
|---|---|---|---|---|---|
| 1 | 0:00–0:03 | Card | Peggy, red stitch | Care Label + "Dramatised demo" | Music in |
| 2 | 0:03–0:20 | `/?stage=1` → Replay | Basket → stitch + callout → preview → handoff → chat → "See you at lunch." (hold 2 s) | Stage UI | Music |
| 3 | 0:20–0:23 | Card | Red stitch divider | On a heavy day | Music out |
| 4 | 0:23–0:33 | Stage → Safety gate | Rough-day typing → still screen, 995 / SOS 1767 / mindline 1771 | Stage UI | Silence |
| 5 | 0:33–0:38 | Card | Peggy | A care label, not a diagnosis. + music credit | Soft in, fade |

## (b) Walkthrough · `media/care-label-walkthrough.mp4` · ~66 s
Static frame: cream canvas, phone left at a fixed size, step pill `01/09` + callout (Fredoka 600, ≤ 8 words) in the right margin, "Dramatised demo" bottom-left.

| # | Time | Action (`/?demo=1&clean=1`) | Callout |
|---|---|---|---|
| 1 | 0:00–0:05 | Basket | Tell friends what helps, on a calm day. |
| 2 | 0:05–0:11 | Play example | Ramble in your own words. |
| 3 | 0:11–0:19 | Stitch | Peggy stitches it into a tag. |
| 4 | 0:19–0:26 | Edit → Done | Change any line first. |
| 5 | 0:26–0:33 | Preview my tag | You see it before anyone. |
| 6 | 0:33–0:40 | View as Jie Wen | A friend reads it in chat. |
| 7 | 0:40–0:46 | Save Kai's tag | Saved on the Clothesline. |
| 8 | 0:46–0:53 | Open Kai → Move card | One line she can send. |
| 9 | 0:53–0:59 | I checked in | Check-ins stay on the phone. |
| 10 | 0:59–1:06 | `&fail=1` → Stitch → Preview my tag | Pill "Safety check": "A separate example." → "If a check fails, nothing is shared." (silence) |

## (d) Presentation · `media/care-label-presentation.mp4` · ≤ 5:00
Deck `media/deck.pdf` pages 1–12 (owned by the slides thread; final export 09:30, compose after it). Voiceover: ElevenLabs, reading `pitch/script.txt` with "[team]" → "the Care Label team". Clip (a) shot 2 opens deck p.5 and p.6 (clip first, then the slide, so the slide doesn't spoil the reveal); shot 4 on p.7 after the slide. Per-page timing follows the voiceover length of each script block; target the stitch on screen at ~1:00.
