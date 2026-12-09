# Care Label · handoff

Youth Impact Hack 2026 · Mental Health track. Submission closes 12:00 Wed (SGT).

## Live
- App: https://care-label.54-251-104-130.sslip.io/ (scripted demo: `/?demo=1`, projector view: `/?stage=1`, self-playing take: `/?stage=1&autoplay=1`, clean recording frame: add `&record=1`).
- Deployed: `main@62fc4ab` (02:40 Wed). Health: `/api/health` → `{"live":true}` (live AI on).
- Host: shared Lightsail `yih-care-label` (ap-southeast-1, static IP 54.251.104.130) with plus-one and hi-lite. Redeploy **only** with `deploy/deploy.sh main`. Details: [deploy/README.md](../deploy/README.md).

## Run locally
```sh
npm install
npm run dev                 # http://localhost:5184/?demo=1 (no key needed)
npm run build && PORT=8787 node server/index.mjs   # production build at http://localhost:8787
npm run shots               # 15 screenshots, fails on any console error
node scripts/safety-test.mjs   # 71 offline safety cases
bash scripts/secret-scan.sh    # run before every push
```
Live AI needs `OPENAI_API_KEY` in a gitignored `.env.local` (copied from the event `.env`). Media scripts also read `ELEVENLABS_API_KEY` from it; keys are never printed.

## Media (all 1920×1080, H.264)
| File | Length | Rebuild |
|---|---|---|
| [Full pitch (YouTube)](https://youtu.be/jWyDq5jDiPU) · local `media/care-label-presentation.mp4` (not in git) | 3:50 | `bash scripts/media/build-presentation.sh` (deck pages + ElevenLabs VO "Sarah" per slide + demo clips; VO cached by text hash) |
| local `media/care-label-demo.mp4` (not in git) | 0:39 | `bash scripts/media/build-demo.sh` (needs :8787 up) |
| [Short demo (YouTube)](https://youtu.be/qMjQsnf8zMs) · local `media/care-label-walkthrough.mp4` (not in git) | 1:07 | `bash scripts/media/build-walkthrough.sh` (needs :8787 up) |
| [media/deck.pdf](../media/deck.pdf) | 12 pp | owned by the slides thread (`pitch/`) |

Shot list and rules: [media/SHOTLIST.md](../media/SHOTLIST.md). Credits (ElevenLabs Music, Fredoka OFL): [media/CREDITS.md](../media/CREDITS.md). Music file: `media/music.mp3`.

## Score history (5-persona Neon panel · PS fit · Sol · Astra)
| Round | Panel | PS | Sol | Astra |
|---|---|---|---|---|
| R1 | 6.21 | 7.6 | 6.5 | 6 |
| R2 | 6.87 | 8.0 | 7.4 | 7.4 |
| R3 | 7.23 | 8.2 | 7.3 | 7.6 |
| R5 | 7.57 | 8.6 | 7.6 | 8.0 |
| R7 | 7.98 | 8.9 | 7.8 | 8.1 |
| R8 | 8.35 | 9.1 | 8.6 | 8.5 |
| R9 | 8.59 | 9.2 | 9.0 | 9.0 |
| R10 | 8.80 | 9.3 | 9.2 | 9.2 |
| R11 | 8.90 | 9.4 | — | — |
| R13 | 8.98 | 9.4 | 9.2 | — |
Videos (Sol / Astra): demo 9 / 9, walkthrough 8 / 9, presentation 7.5 / 8 before the last polish pass. Final cut: demo + walkthrough recaptured on main@62fc4ab; presentation rebuilt from the final deck (23361d3, 12 pages). Full notes: [docs/EVAL.md](EVAL.md); round log: [docs/LOOP.md](LOOP.md).

## Problem-statement outcomes → product
| Outcome | Where it shows up |
|---|---|
| Peers act, not just notice | The tag's move ("Bring bubble tea and sit with me.") and **YOU COULD ASK** opener travel as an image into chat; the Move card opens WhatsApp with that line; "I checked in" stamps stay on the friend's phone. |
| Keep people included | **KEEP JIO-ING ME** row; the Clothesline keeps friends' tags for 30 days; ready-made tags and Pass mean no one has to disclose to take part. |
| Help-seeking feels normal | Optional owner-voiced loop-in ("If you're worried, you can ask my school counsellor."); 995 footer on every tag; *Talk to a person now* on every screen; heavy text goes straight to a calm still screen with 995 · SOS 1767 / CareText 9151 1767 · mindline 1771 / 6669 1771. |

## Safety design
On-device Singlish risk screen before anything leaves the phone (Basket, name, every edit on Done/close) → live stitch (gpt-5.4-mini JSON) → validation → deterministic rescreen + omni-moderation → draft check again after edits. Live mode fails closed (timeout / 5xx / 429 → "The safety check didn't finish", nothing shared). Names and @handles are scrubbed on device before the AI call. Shared links carry the label in the URL fragment and are screened on open.

## Known issues
- Repeat use beyond the check-in stamp is light (calendar .ics reminder).
- The Stage's phone focus animation (1.25× / 0.8×) is part of the app UI and appears in the demo footage; the edit itself adds no zoom.
- Pitch-side gaps flagged by judges: primary youth quotes, a validated outcome proxy, a named pilot partner.

## Final state (Wed)
- Build frozen at `main@62fc4ab` (live). Final live UAT passed: scripted flow, Talk-to-a-person sheet, heavy text → still screen, live AI stitch 5.4 s, Stage autoplay → "See you at lunch.", 0 console errors.
- All three videos are final and committed; deck is final (slides thread, `23361d3`, 12 pages).

## Left for the team
1. Replace "[team]" in `pitch/script.txt` with the real team name (the VO reads it as "the Care Label team"; re-run `build-presentation.sh` after, VO is cached so only that line is regenerated).
2. Listen once to `media/music.mp3` and the VO's "sian", "jio" and "PIAL".
3. Submit before 12:00: live link, repo, and the three videos + deck from `media/`.
