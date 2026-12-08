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

## Round 2 (22:40 Tue) · panel 6.87 / 10 (+0.66) · PS 8.0 · Sol 7.4 · Astra 7.4
Judges: NYC 7.10 · counsellor 6.85 · AI founder 6.60 · funder 6.40 · poly student 7.40.
Landed: fail-closed live checks, soft-fail screen, Stage view, friend-voiced replies, clothesline delete, A6 print, faithful stitch.

**Top 3 weaknesses**
1. Projector demo looks staged: Stage forces `?demo=1`, "View as Jie Wen" leaks into the embedded phone, Jie Wen's reply is hardcoded, no QR import for a judge.
2. Safety copy + outcome ③ still unshipped: `CHECK_IN` not rendered (tag slice late); loop-in hidden behind Edit.
3. One-and-done: saved draft not restored; clothesline only reachable after sharing; print is one card, not the paper kit.

**Next plan (R3)**
- F1/F2 in flight: soft-fail loop, friend-side reply, heavy sheet 995-first, focus return, owner copy, Stage handoff, clothesline link.
- Tag: footer ≥14px at chat size, CHECK_IN, header, chosen symbols only (cancel + re-split at 22:45 if still out).
- Next: Stage Live/Demo toggle + FriendChat uses `label.ask`; QR of the #fragment link on Swap; draft restore; compact optional loop-in row on Stitch; 2-up A6 print (tag + blank fill-in card).
