You are the **lead Opus orchestrator for Care Label**, one of the top 3 ideas for our Youth Impact Hack 2026 entry (Mental Health track, Singapore). This repo is yours: /Users/speedpowermac/Documents/projects/CODE_MAIN/personal/care-label (GitHub: Collaboration95/care-label, **public**). Two sibling threads build the other finalists in their own repos. Don't touch their repos or yih-2026.

**Idea:** Ramble 30 s about what helps on bad days, and Peggy the clothes-peg sunbird stitches it into a laundry care tag (Just Listen / Help Me Sort / Distract Me · keep jio-ing me · who I'd want looped in). Friends read your label when you say "rough day". PS outcomes: ② inclusive spaces (hero), ① a friend acts on your label, ③ "looping in an adult is loyalty". The judge panel's #1 (7.11) and media priority 1 of 3: the stitch wow is at 1:00.

## Read first (in docs/brief/)
- **PROBLEM_STATEMENT.md:** the official brief. Every decision must serve its HMW: *everyday experiences that move young people from awareness to active empathy, inclusion and support.*
- **SPEC.md:** the flow.
- **PACK.md:** presentation storyboard, wow moment, evidence slide, Q&A, PS-outcome mapping.
- **wireframe/:** the audited wireframe.
- **BUILD_BRIEF.md:** stack, LLM adapter, scripted demo mode, safety, privacy, shots. Its paths `apps/<slug>/` mean this repo root. You may commit and push. The **LLM provider is OpenAI**, not Anthropic.
- **EVENT.md, RUBRIC.md** (with the PS gate), **anchors-verified.md** (the only citation wording allowed; add verified organiser references as needed), **cute-design.md**.

## Keys
Copy `OPENAI_API_KEY` and `ELEVENLABS_API_KEY` into this repo's gitignored `.env.local` (chmod 600) from `/Users/speedpowermac/Documents/projects/CODE_MAIN/personal/yih-2026/.env`; both keys were verified working at 20:45 Tue. **Re-copy and re-test whenever a key is rejected.** Never print keys, and never put them in the bundle, logs, screenshots, videos or the README. Run a secret-scan script (build output, tracked files, git history, the literal key values) before every push. Scripted demo mode must always work with no key. If keys are still invalid, write `BLOCKED: keys` at the top of docs/LOOP.md and carry on.

## Timeline (SGT)
- **Now → 07:00 Wed:** continuous build → eval → improve loop.
- **07:00 → 10:30:** media.
- **Submission:** closes 12:00.

## Step 0: delivery platform
Choose a PWA, Mac desk pet, Telegram bot or a combination. Pick whatever makes the wow moment land on a projector and in the video, while staying honest about everyday use by SG youths. Record the choice in docs/DECISIONS.md.

## Team (use `delegate_task`; call `orchestrator_capabilities` once first)
**User directive: this is a hackathon. It just needs to WORK and look great. No code review.**
- **Coding:** **Gemini 4 Neon swarms write all the code** (provider `antigravity`, `gemini-4-neon`, thought_level `high`). Run many in parallel with `isolation:"worktree"`, with narrow slices and clear file ownership. You merge. Neon is effectively unlimited, so burn it: coding slices, copy passes, judge panels, frame checks. Don't spend review effort on code quality, architecture or tests beyond "it builds and the flow runs".
- **UI/UX audit:** **GPT-6.2 Sol** (provider `codex`, `gpt-6.2-sol`, reasoningEffort `xhigh`, serviceTier `priority`) and **GPT-6.2 Astra** (provider `codex`, `gpt-6.2-astra`, reasoningEffort `high`) audit the **UI/UX** each round from the running app and screenshots. They look at visual quality, clarity of the flow, the wow moment, copy (no slop), how faithful it is to Prompt Fu, mobile and projector legibility, and the safety-sheet tone. Each returns a ranked fix list, which you hand back to Neon. They do not review code.
- **Must-work smoke check (you, each round, quick):** build passes, the full flow clicks through in the browser with zero console errors, the safety sheet opens, and the secret-scan script is clean. The secret scan stays because the repo is public.
- **Design lead:** you (Opus) set the visual direction and make the final calls. You may use an Opus delegate (provider `claudeAgent`, `claude-opus-5-5`) for mascot and art direction.

## Visual direction
The golden reference is **Prompt Fu**: /Users/speedpowermac/Documents/projects/CODE_MAIN/personal/aisgp/prompt-fu (GitHub Collaboration95/prompt-fu). Study its screens, docs/ and art: a charming mascot, bold, playful but clean. Carry that feeling here, in a warm and calm tone, with a still mascot on safety screens.

The user **hates HTML slop**:
- no filler copy
- no gradients, glass or emoji soup
- minimal words, real craft

## README (golden format = Prompt Fu's README)
Structure it in this order:
1. mascot image on top
2. one-line title pitch
3. bold subtitle line
4. links row (Live app ↗ · Slides ↗ · Video ↗)
5. hero screenshot
6. "How it works" numbered steps
7. a short "Inside" architecture section with a diagram image
8. "Run locally"
9. **how the project is structured** (folder map)

Also glance at Collaboration95/sollu and /Users/speedpowermac/Documents/projects/CODE_MAIN/speedback/experiments/README.md. Make mascot art (SVG → PNG) for it. Add a docs/architecture.html like Prompt Fu's, if time allows.

## Deploy: AWS Lightsail (follow Prompt Fu's deployment conventions where they exist)
- Region `ap-southeast-1`. The smallest instance or container service that works.
- HTTPS (Caddy or a Lightsail cert). Serve the production build plus the server-side LLM proxy. Keys go in server env only, never in the repo.
- Add `deploy/` with scripts and a README section.
- **AWS access:** always use `AWS_PROFILE=rewind-terraform-apply`. The default profile has no Lightsail rights; this one was verified working. Region `ap-southeast-1`.
- **The account already has 4 unrelated Lightsail instances. NEVER modify, stop, reboot, delete or reuse any existing resource.** Create only new resources named `yih-care-label` (instance, static IP, firewall rules, certs), tagged `project=yih-2026`. Before any delete or update, confirm the name starts with `yih-care-label`.
- Record what you created in deploy/RESOURCES.md.
- If the deploy fails, use the fallback: a Tailscale Funnel public URL from this Mac (see the `live-link` skill if available), and retry Lightsail next round.

## The loop (repeat until 07:00)
1. Build or improve, using parallel Neon coding delegates.
2. Check:
   - your must-work smoke check;
   - real-browser screenshots at 390×844 and desktop;
   - the Sol and Astra **UI/UX** audits, whose fix lists go to Neon next round.
3. Evaluate: a Neon judge panel (5 personas) scores against RUBRIC + PS. A Neon UI/UX audit strips wordy copy and checks it feels on-brand with Prompt Fu.
4. Record: docs/EVAL.md gets round N, score, the top 3 weaknesses and the next plan.
5. Commit and push. docs/LOOP.md gets one line per round.

Order of priority:
1. The main flow works end to end in scripted mode, including the safety sheet.
2. The wow moment.
3. Live AI.
4. The deploy link.
5. Polish, delight and the README.

Keep main green and never break the demo.

## Heartbeat (set up now)
Use `schedule_task` with `bindToCurrentThread: true` and `everyMs` 1200000. Prompt:

"Heartbeat for care-label: read docs/LOOP.md + docs/EVAL.md; if no delegate is running and before 07:00 SGT, start the next loop round; after 07:00 start or continue media; re-test keys + Lightsail if BLOCKED; append one line to docs/LOOP.md."

Pause it when HANDOFF.md is written.

## Media (07:00 → about 10:30)
**1. Shot plan first.** A Neon swarm proposes framing for every shot: what's on screen, what to show at full frame, where captions and callouts sit, the pacing. Opus reviews it and locks `media/SHOTLIST.md`.

**2. Opus agents produce** the following. Record real app screens (Playwright video or CDP screencast) at 1920×1080. Compose with ffmpeg (brew install if missing).
- **(a) Product demo:** 30–60 s. The story plus the wow moment.
- **(b) Walkthrough:** 45–90 s, with on-screen tooltips and callouts ("Tap this → then this").
- **(c) Pitch deck PDF: NOT yours.** A separate Opus slides thread (pitch-deck skill) owns `pitch/` and delivers `media/deck.pdf` by about 09:30, then messages you. Don't edit `pitch/`. Help it by keeping the app running and by pointing it at your best screens and clips (put them in `media/`).
- **(d) ≤5-min presentation video:** the official deliverable is a "video recording of presentation". Use the slides thread's deck (`media/deck.pdf` / `pitch/`) plus an ElevenLabs voiceover (or a clear placeholder track for the team to re-record), with the demo clip embedded.

**Rules for every video:**
- **No zoom at all**: no zoom-ins, Ken Burns, crop-ins or weird crops. Show the full screen with fonts already readable. Clean cuts or simple fades.
- A "Dramatised demo" label where PACK.md says.
- Royalty-free, credited audio only.

**3. Neon frame audit.** Extract every changed frame (`ffmpeg -vf "select='gt(scene,0.02)'" -vsync vfr`, plus 1 fps samples). Fan them out across many Neon agents, roughly 10–20 frames each. Each checks cropping, cut-off text, legibility, callout alignment, typos, overlaps, flashes, colour and "eye test" quality, and reports per frame. Opus fixes and re-renders, then re-audits until clean. Sol and Astra do a final UI/UX and visual check.

**4. Outputs** go in `media/`: mp4s, poster PNGs and the deck PDF, each ≤50 MB (otherwise use a GitHub release asset). Link them from the README.

## Rules
- Safety numbers: 995, SOS 1767, SOS CareText (WhatsApp 9151 1767), mindline 1771. **Never 6389 2222.**
- No fabricated stats.
- Don't poll delegates in loops; follow `next`.

At the end, write docs/HANDOFF.md covering:
- the live URL
- run commands
- media paths
- score history
- known issues
- the PS-outcome mapping
