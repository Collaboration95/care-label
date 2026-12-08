# Peggy art

Peggy is a plump olive-backed sunbird whose beak is a wooden clothes-peg, trailing a red thread.
The source of truth is `src/art/Peggy.tsx` (shapes, 120×120 viewBox) + `src/art/Peggy.css` (motion only).
Everything here is generated from it, except `favicon.svg`, which is drawn by hand.

| File | What |
|---|---|
| `peggy-idle.svg`, `peggy-nod.svg`, `peggy-still.svg` | Standalone static SVGs (README hero, slides). |
| `peggy-{idle,stitch,clip,nod,still}.png` | 512×512 renders, transparent background. |
| `peggy-contact-sheet.png` | All five poses at 160, 64 and 40 px on cotton. |
| `peggy-frames.png` | Paused animation frames (idle, stitch, nod) to check motion. |
| `favicon.svg` | Peggy's head, for the tab icon. |
| `render.mjs` | Regenerates the SVGs, PNGs and contact sheet: `node docs/art/render.mjs` |
| `frames.mjs` | Regenerates the motion frames: `node docs/art/frames.mjs docs/art/peggy-frames.png` |

Both scripts need `npm install` and Google Chrome at the default macOS path.

## Poses
- **idle**: 2.4 s breathing bob, thread sways, blinks every ~5 s.
- **stitch**: leans in and pecks like pulling a needle; the peg jaws open; the thread runs as a moving stitch; needle on the end.
- **clip**: perched on a bamboo pole, toes gripping, both wings out, thread clipped and tied to the pole.
- **nod**: happy ^ ^ eyes, wing tucked to the chest, one slow nod.
- **still**: safety screens. Warm greys, wings folded, eyes softly open, thread hanging limp, no blush, no motion.

## Palette
Ink `#2B2620` · olive `#7E8F3A` / `#5F6E28` · yellow `#F2C94C` / `#E0AE2E` · wood `#D0A978` / `#B98E5C` · thread `#B33024` · cream `#FFFDF7` · bamboo `#CBB585` · spring `#C9C4B8`.
Still: `#C9C4B8` / `#9C978C` back, `#E7E3DA` / `#D6D1C6` belly, outline `#4A453E`.
