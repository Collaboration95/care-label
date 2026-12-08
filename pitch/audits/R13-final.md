ship

Checks passed: all `Say` notes (including slides 1, 2, 3, 6) match `pitch/script.txt` verbatim; every spoken and slide figure (`94.1%`, `35.1%`, `940`, `14–18`, `995`, `1767`, `1771`, `~40`, `≈ S$300`) matches `pitch/BRIEF.md` and `"A third"` is a fair, conservative reading of `35.1%`; zero `6389 2222` or removed phrases in `pitch/final/src`, `pitch/script.txt`, `pitch/faq.txt` or `media/deck.pdf`; slides 2, 4 and 6 render cleanly with no overlap/clipping (minimum non-phone text: 27 px on slide 2, 30 px on slide 6); cue times increase steadily from `0:05` to `4:16` (≤ 5:00); spoken word count is **577 words** (**581** including `(point at the threads)`); `media/deck.pdf` is 3.59 MB (≤ 20 MB), 13 pages, identical to `pitch/final/out/deck.pdf`.

1. **Slide 6 (`pitch/BRIEF.md`) · should ·** Two non-log lines still contain the removed `"loyalty, not snitching"` wording: Spine table (`BRIEF.md:78`) and Brand voice (`BRIEF.md:92`).
   - Fix (`BRIEF.md:78`): replace `"Who I'd want looped in" (06-friend-chat shows "School counsellor"): "Bringing in an adult is loyalty, not snitching."` with `Loop-in pill: "If you're worried, you can ask my school counsellor."`
   - Fix (`BRIEF.md:92`): remove ` · "Loyalty, not snitching."` from the `Voice:` list.

2. **Slide 0 (`00-intro.html`, `pitch/script.txt`) · should ·** Unfilled `[team]` placeholder remains in the opening greeting (`00-intro.html:19`, `pitch/script.txt:5`).
   - Fix: replace `Hi, we're [team], and this is Care Label.` with `Hi, we're <team name>, and this is Care Label.` in both files before presenting.
