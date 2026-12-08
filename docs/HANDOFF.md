# Care Label · handoff

Youth Impact Hack 2026 · Mental Health track. Submission closes 12:00 Wed (SGT).

## Live
- App: https://care-label.54-251-104-130.sslip.io/ (scripted demo: `/?demo=1`, projector view: `/?stage=1`, self-playing take: `/?stage=1&autoplay=1`, clean recording frame: add `&record=1`).
- Deployed: `main@b034412` (02:30 Wed). Health: `/api/health` → `{"live":true}` (live AI on).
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
| [media/care-label-presentation.mp4](../media/care-label-presentation.mp4) | 3:51 | `bash scripts/media/build-presentation.sh` (deck pages + ElevenLabs VO "Sarah" per slide + demo clips; VO cached by text hash) |
| [media/care-label-demo.mp4](../media/care-label-demo.mp4) | 0:39 | `bash scripts/media/build-demo.sh` (needs :8787 up) |
| [media/care-label-walkthrough.mp4](../media/care-label-walkthrough.mp4) | 1:07 | `bash scripts/media/build-walkthrough.sh` (needs :8787 up) |
| [media/deck.pdf](../media/deck.pdf) | 13 pp | owned by the slides thread (`pitch/`) |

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
Videos (Sol / Astra): demo 9 / 9, walkthrough 8 / 9, presentation 7.5 / 8 before the last polish pass. Full notes: [docs/EVAL.md](EVAL.md); round log: [docs/LOOP.md](LOOP.md).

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
- At 390×844 the Edit sheet's loop-in chips sit under the sticky Done until scrolled.
- The Stage's phone focus animation (1.25× / 0.8×) is part of the app UI and appears in the demo footage; the edit itself adds no zoom.
- Exported PNG uses the system sans for body text (Fredoka only in the app).
- Pitch-side gaps flagged by judges: primary youth quotes, a validated outcome proxy, a named pilot partner.

## Final steps (Wed)
1. ~06:30 final deploy `deploy/deploy.sh main`, then re-run `build-demo.sh` and `build-walkthrough.sh` on that build and commit.
2. After the slides thread's final `media/deck.pdf` + `pitch/script.txt` push (by 09:30): `build-presentation.sh`, check frames, commit.
3. The user adds the real team name to `pitch/script.txt` ("[team]" is read as "the Care Label team").
