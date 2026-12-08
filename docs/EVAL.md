# Eval log

Score = 0.25N + 0.25F + 0.20E + 0.20S + 0.10P, plus PS gate, from a 5-persona Neon panel.

## Round 0 (21:45 Tue)
No app yet. Plan: scaffold + full scripted flow, Peggy art, AI/safety server, deploy scripts in parallel.

## Round 1 (22:45 Tue) · panel 6.21 / 10 · PS 7.6
Judges: NYC officer 6.65 · counsellor 6.30 · AI founder 5.70 · funder 5.70 · poly student 6.70.

**Top 3 weaknesses**
1. Safety contract gaps: live timeout/5xx falls back to a scripted tag instead of failing closed; `CHECK_IN` line never rendered; no per-tag delete on Clothesline; Move's WhatsApp draft is in the owner's voice, not the friend's.
2. AI looks thin and the demo looks staged: scripted stitch, fake friend chips, a "Friend side" button on the sender's phone, "Who I'd want looped in" below the fold.
3. One-and-done: no return trigger; nothing that operationalises the paper pilot.

**Next plan (R2)**
- Fail closed in live mode (soft "couldn't check" screen with help visible + Try again + Just vibes).
- Render `CHECK_IN` on tag + PNG; Clothesline delete; friend-voiced move drafts (generated in the stitch call: 2 invite lines in the owner's tone).
- Stage view (two phones) replaces the staged "Friend side" button for the projector; QR of the #fragment link so a judge can import live.
- Loop-in visible above the fold; one demo friend has a counsellor loop-in.
- Printable A6 cardstock tag (paper kit for the pilot).
