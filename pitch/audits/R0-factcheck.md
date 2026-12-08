# R0 Fact-Check: `pitch/BRIEF.md`

1. **Slide 2 / C1 (BtL 94.1%)** — Omits *programme* participants, *of mental-health support and resources*, *towards persons with mental-health conditions*, and *as cited in the problem statement*. Source: `PROBLEM_STATEMENT.md:6`, `organiser-refs.md:8-10`, `PACK.md:70`. Fix: `94.1% of Beyond the Label FY2025 programme participants aware of mental-health support & resources; positive attitudes to persons with mental-health conditions ↓; help-seeking willingness ↓` (`Beyond the Label FY2025, as cited in the problem statement`).

2. **Slide 2 / C2 (Pang 2017)** — Slide 2 omits `2016` and `if they thought they had a mental illness`; C2 omits `thought they`. Source: `PACK.md:69`, `SPEC.md:48`. Fix: `35.1% of 940 SG students aged 14–18 (2016) anticipated most friends would see them as weak if they thought they had a mental illness (Pang et al., 2017)`.

3. **Slide 2 / C3 (NUS FASS)** — `"hold young adults back from seeking help"` asserts causal/actual behaviour. Source: `organiser-refs.md:35-36`. Fix: `NUS FASS (Chua & Lee, 2024): stigma, self-reliance and perceived weakness as barriers to young adults' help-seeking intentions`.

4. **Slide 2 / C4 (MOH Strategy)** — Drops `2023` and hardens `"would not be effective"` into `"won't change"`. Source: `organiser-refs.md:23` (`p. 22`). Fix: `MOH 2023 Strategy (p. 22): campaigns alone would not be effective in changing societal attitudes`.

5. **Demo #4 & Slide 4 (Tag copy / stale PNGs)** — `BRIEF.md:29-31` quotes stale `03-stitched.png`, contradicting `src/demo.ts:10-12`; Slide 4 maps `"don't lecture me" → please don't` against `03-stitched.png` (`"Don't wring me for details."`). Source: `src/demo.ts:10-12` (`move`: `'Bring bubble tea and sit. No lectures.'`; `jio`: `'If I skip lunch, ask again.'`; `dont`: `'Lecture me.'`); `03-stitched.png`. Fix: Recapture `pitch/shared/screens/*` from `HEAD`; align `BRIEF.md:29-34` with `src/demo.ts:10-12`.

6. **Demo #2, #4–8 (Mismatched UI copy)** — `BRIEF.md:38` misquotes heavy ramble (`"I'm so done..."`) and `11-still.png` header (`"Someone is here right now."`); `BRIEF.md:24,26,35,37` quotes pre-`61d27db` UI labels. Source: `src/demo.ts:32-33` (`"honestly sian until want to die lah, everyone better off without me"`); `11-still.png` (`"Let's get a person."`); `StillScreen.tsx:54` (`"Talk to someone now"`). Fix: Quote `HEAVY_RAMBLE` verbatim; sync UI copy and PNGs to one build.

7. **Slide 6 (Crisis lines & footer)** — Omits `SOS CareText WhatsApp 9151 1767` and `mindline WhatsApp +65 6669 1771` (`BRIEF.md:38`/`11-still.png` omit `+65`); truncates footer. Source: `PACK.md:129, 133`, `anchors-verified.md:128-130, 160`, `src/types.ts:30`. Fix: `995 · SOS 1767 · SOS CareText WhatsApp 9151 1767 · mindline 1771 (WhatsApp +65 6669 1771)`; footer `"Everyday preference. Ask what helps today. Danger now? Call 995."`.

8. **Slide 7 / C7–C8 (PIAL, tracking, Kognito)** — Shortens PIAL; `"counts whether a friend acted"` implies app monitoring; lists US-based `Kognito Friend2Friend` as `"SG"`. Source: `PACK.md:82`, `SPEC.md:68`. Fix: `PIAL (Parenting: It's a Life), an Iowa State University partnership — 'Handle with Care'`; `"pilot asks recipients if a friend acted"`; `"existing options (SG & global)"`.

9. **Slide 9 / C5–C6 (Over-claim & scope)** — `"Why we think it works."` implies proven effect; omits `"vignette"`/`"significantly"` (Hart) and `"small adolescent trial"`/`"peer-led"` (Mulfinger). Source: `behaviour-evidence.md:56, 116`, `PACK.md:76`. Fix: Headline `Why we think it could help.`; Hart: `"teen MHFA improved vignette intentions; measured peer helping didn't significantly improve at 12 months"`; Mulfinger: `"small adolescent trial: peer-led disclosure-decision support reduced stigma stress"`.

10. **Slide 10 (Estimates & headline)** — Omits `"est."` (`≈ S$300`), `"illustrative"` (`S$0.01`), `"free tier"` (`S$0`); `"We start with a paper kit..."` sounds confirmed. Source: `PACK.md:29, 108, 110`, `SPEC.md:84`. Fix: Headline `A proposed pilot starts on paper at a community centre.`; `Est. ≈ S$300 month one · S$0.01/label (illustrative) · S$0 hosting (free tier); pending quotes`.

**Verdict:** Needs revision — fix these 10 scope, copy/screenshot-sync, crisis-line, and hedging issues (`6389 2222` is properly absent; headlines read coherently once Slides 9–10 are hedged).
