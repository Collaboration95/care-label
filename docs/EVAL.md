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

## Round 3 (23:20 Tue) · panel 7.23 / 10 (+0.36) · PS 8.2
Judges: NYC 7.35 · counsellor 7.10 · AI founder 7.15 · funder 6.65 · poly student 7.90.
Landed: CHECK_IN + 2-line 995 footer on tag and PNG, chosen-symbols-only tag, ramble→row threads, friend reply under the tag, 995-first heavy sheet, honest soft-fail, focus return, Basket clothesline link, Stage scale + handoff.

**Top 3 weaknesses**
1. One-and-done / pilot loop: "I checked in" is a dead end; no privacy cue on Basket ("leave others' names out"); Jie Wen's own tag hangs on her clothesline.
2. Share identity + import safety: unnamed live shares read "Me's care label"; `#l=` imports aren't re-screened; empty `dont` renders a blank row; Just vibes "Please don't: Don't make it…"; can't reply to a shared link without saving.
3. Stage hides the safety gate; Kai's reply hardcodes tea on non-demo labels.

**Next plan (R5)** — after R4 (stitch polish, Stage live + caption, QR, draft restore, paper kit, loop-in row) lands:
- Screen decoded `#l=` labels (fail closed); "Ask now" on the shared-tag view; hide empty `dont`; fix vibes/demo `dont` lines; "Name on tag" prompt before sharing an unnamed live tag.
- Basket privacy line; replace "I checked in" with a 14-day nudge (.ics) + local note; drop Jie Wen's own card from her clothesline.
- Stage: neutral acceptance for non-demo labels; a "Safety gate" beat (heavy ramble → Still Peggy) in the Stage replay.

## Round 5 (23:45 Tue) · panel 7.57 / 10 (+0.34) · PS 8.6 · Sol 7.6 · Astra 8.0
Judges: NYC 7.73 · counsellor 7.45 · AI founder 7.45 · funder 7.10 · poly student 8.13.
Landed (R4+R5): stitch polish, Stage live mode + payoff caption + focus zoom + safety beat, QR, draft restore, paper kit, inline loop-in row, shared-link screening, Ask now, friend-view names, fresh ask, 2-week reminder, heading focus, Basket privacy line, Preview my tag, empty rows hidden, footer clearance, even help rows. Deployed main@0c0d0bc.

**Top 3 weaknesses**
1. Stage undermines its own proof: the Safety gate fires in 120 ms under "Kai · calm day"; Live AI only via URL.
2. Unnamed shares + scripted ask mismatch: "MY CARE LABEL" reaches friends; anonymous saves collide on one id; scripted ask uses the symbol, not the move; QR clipped (S3 in flight).
3. Repeat use + pilot parity: .ics is clunky; the blank paper tag lacks the loop-in line; third-party names still reach /api/stitch.

**Next plan (R6 in flight + R7)**
- R6 S1 continuous stitch + phrase→row threads; S2 Stage headline, safety framing ("Kai · rough day"), handoff pulse; S3 private .ics, QR sheet, stacked-sheet inert, chat dedupe.
- R7: Safety gate types the heavy ramble visibly (~1.5 s) before submitting; Scripted/Live toggle on Stage; Stage last exchange shows Kai's request then Jie Wen's offer; "Name on tag" prompt on preview when unnamed + unique ids for anonymous saves; scripted ask via deriveAsk; loop-in line on the blank paper tag; loop-in on the tag in the owner's voice (drop loyalty line); client-side name scrub (@handles, capitalised mid-sentence names) with a "names removed" note before /api/stitch.

## Round 7 (00:05 Wed) · panel 7.98 / 10 (+0.41) · PS 8.9 · Sol 7.8 · Astra 8.1
Judges: NYC 8.08 · counsellor 7.80 · AI founder 7.90 · funder 7.58 · poly student 8.53. Evaluated main@8069c73 (R6 S1/S2/S3 + R7 P) on localhost:8787 plus one live stitch (5.8 s, Singlish kept). R7 Q and R7 R merged during the eval (loyalty line off the tag, Stage close "See you at lunch."). Deployed main@a7d4298.

**Top 3 weaknesses**
1. Deterministic crisis text flashes the Stitch screen (~0.7 s) before the still screen; Stage Replay only resets (no full take).
2. Stitch threads overlap in the gutter and blend into the dashed border; on the projector the transformation is unreadable (Sol). Soft-fail looks like a safety stop (Sol, Astra).
3. Name typed on the preview is lost in the friend view/Clothesline (Astra); "Share label" and "Save image" do the same thing; no AI disclosure on Basket in live mode. Repeat-use loop is still only an .ics (funder).

**Next plan (R8 in flight)**
- R8 A Stage auto-play ~20 s take + large phrase→row callout. R8 B one thread per beat, "Checking safety…" in the tag, soft-fail recovery layout. R8 C name carry-through, "Share image"/"Download tag" + "More ways to share", Basket AI line, deterministic risk skips Stitch.
- Kept "Want me to save you a seat again?" as the demo ask (pitch script and deck use it; it answers the jio line).
- Later if time: "I checked in" stamp + "Make your own tag" on the Move card.

## Round 8 (00:35 Wed) · panel 8.35 / 10 (+0.37) · PS 9.1 · Sol 8.6 · Astra 8.5
Judges: NYC 8.47 · counsellor 8.18 · AI founder 8.27 · funder 8.04 · poly student 8.77. Evaluated main@0648d58 (all R8) on localhost:8787 plus one live stitch (7.3 s). Sol: all 6 prior fixes landed. Astra: 4/6 landed. Deployed main@0648d58.

**Top 3 weaknesses**
1. "Name on tag" bypassed the safety screen ("kms" → "KMS'S CARE LABEL"). Fixed inline after the eval: names are sanitised to letters and screened on device; a risky name opens the still screen.
2. Client name scrub over-redacted "iced Milo" → "[name]". Fixed inline: SG food/drink/brand/place words added to the allowlist.
3. Repeat-use and evidence: .ics still clunky; no primary youth quotes (deck/pitch side, not app).

**Next plan (R9 in flight)**
- R9 A Stage: callout result revealed on thread contact (38 px wipe), payoff caption → "See you at lunch." + 2.5 s hold, no blank-phone frame on Safety gate, <900 px one-phone layout. R9 B: active vs done source phrases, 120 ms contact.
- After R9 B: suggested reply on the preview and in the PNG (Astra 1). Done inline: recording disclosure, Kai-only chat bubble, "Log another check-in".

## Round 9 (01:05 Wed) · panel 8.59 / 10 (+0.24) · PS 9.2 · Sol 9.0 · Astra 9.0
Judges: NYC 8.71 · counsellor 8.52 · AI founder 8.52 · funder 8.27 · poly student 8.92. Evaluated main@c3351a9 on localhost:8787 plus one live stitch (6.9 s; "iced Milo" kept). Name-on-tag safety hole closed ("kms", "k.m.s" → still screen). Deployed main@c3351a9.

**Top 3 weaknesses**
1. The "You could ask" opener is baked into the PNG but can't be edited; friend chat view omits it.
2. Desktop "Share image" can hang (navigator.share never resolves) and lock Save image.
3. "Koufu" scrubbed to [name] (fixed inline: SG food-court/chain allowlist); check-in recency only on the Move card.
Pitch-only gaps: primary youth quotes, validated outcome proxy, named pilot partner.

**Next plan (R10 in flight)**
- R10 A Stage preview beat ("Kai checks what Jie Wen will see."), pressed share button, clean safety cut. R10 B editable ask in Edit sheet, ask row in Jie Wen's view, share timeout + desktop Download tag.
- Done inline after Sol/Astra R9: Stage received tag shows YOU COULD ASK, recording disclosure beside the field, heading focus no longer steals a typed name.

## Round 10 (01:30 Wed) · panel 8.80 / 10 (+0.21) · PS 9.3 · Sol 9.2 · Astra 9.2
Judges: NYC 8.88 · counsellor 8.71 · AI founder 8.79 · funder 8.54 · poly student 9.09. Evaluated main@a800af3; live stitch 5.3 s kept "Koufu" and "iced Milo". Sol and Astra both: ready to record. Deployed main@a800af3.

**Top 3 weaknesses**
1. Live ask pronoun slip ("…and sit with you?" without "me") — fixed inline in the prompt; verified live: "Want me to jio you to Koufu for iced Milo?". YOU COULD ASK not visible on the Stitch tag (kept: Stitch animation stays as is; editable via Edit).
2. Unsafe text in the Edit sheet only gates on Preview, not on Done — next.
3. Clothesline badge lacked recency — fixed inline ("Checked in today / yesterday / N days ago").
Pitch-only gaps: primary youth quotes, validated outcome proxy, named pilot partner.

**Next plan**
- R11 A (in flight): one Stage headline per frame, opaque first Stitch frame. Then screen Edit-sheet fields on Done. Final pre-media deploy ~06:30, then media.

## Round 11 (01:55 Wed) · panel 8.90 / 10 (+0.10) · PS 9.4
Judges: NYC 8.95 · counsellor 8.82 · AI founder 8.91 · funder 8.65 · poly student 9.16. Evaluated main@6282d00; live stitch 5.1 s ("Want me to jio you to Koufu for iced Milo and sit quietly?").

**Top 3 weaknesses**
1. After a risky Edit → Done, "Back to draft" went to Basket — fixed inline (returns to the tag; × also screens; risky name returns to Preview). Verified.
2. Repeat-use loop is light (.ics) — accepted for the hackathon.
3. Edit sheet: loop-in chips sit under the sticky Done at 390×844 — minor.
Pitch-only gaps: youth quotes, outcome proxy, named pilot partner.

**Next**: build is at the plateau (panel 8.9, Sol/Astra 9.2 "ready to record"). Media pipelines in flight; final deploy ~06:30, then capture on that build.

## Round 13 (02:40 Wed) · panel 8.98 / 10 (+0.08) · PS 9.4 · Sol 9.2 (ready to record)
Judges: NYC 9.03 · counsellor 8.90 · AI founder 8.99 · funder 8.72 · poly student 9.25. Evaluated main@43f1207; live stitch 6.4 s ("Want me to jio you to Kopitiam for iced Milo?"). No regressions vs R11; Edit sheet and Fredoka PNG verified at 390×844 and 360×740.

**Top weaknesses**
1. Risky "You could ask" from Edit stayed hidden after Back to draft, so Preview bounced to Still again — fixed inline (risky ask cleared; a fresh ask is derived). Verified.
2. Edit accepted 24-char names, Preview/PNG cut to 20 (Sol) — fixed inline (Edit capped at 20).
3. Repeat-use loop is light (.ics) — accepted.
Pitch-only gaps: youth quotes, outcome proxy, named pilot partner.

**Next**: hold the build. Final deploy ~06:30, then capture demo + walkthrough on it.
