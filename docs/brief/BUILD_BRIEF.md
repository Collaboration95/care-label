# Build brief (all three apps): read fully before coding

Goal: a **working, filmable phone-sized web demo** of ONE main flow per finalist, finished in hours, not days. Deadline Wed 9 Dec 12:00 SGT.

## Stack (same for all three)
- `apps/<slug>/`: **Vite + React + TypeScript**, plain CSS (CSS modules or one `styles.css`). No UI kits, no Tailwind, no component libraries, no icon packs. Inline SVG mascot (port it from the audited wireframe).
- Node 26 / npm 11 are installed. Pin exact dependency versions, use only well-known packages (react, react-dom, vite, @vitejs/plugin-react, typescript), and keep dependencies minimal.
- Ports (`strictPort: true`): **hi-lite 5181 · worry-bird 5182 · parrot-first 5183**.
- Scripts: `npm run dev`, `npm run build`, `npm run shots` (headless screenshots, see below).
- Layout: a centred phone frame (~390×780) on a warm off-white page on desktop. Fill the screen on a real phone (≤430 px wide).

## Visual source of truth
The audited wireframe `hack/wireframes/<slug>/index.html` (+ `AUDIT.md`, `preview.png`): palette, mascot SVG and poses, copy, screen order. Copy stays minimal (≤6 words of UI text per screen, plus sample content and buttons). **The user hates HTML slop:** no gradients, glass, shadow stacks, emoji, badges or marketing copy.

## Flow source of truth
`hack/finalists/<slug>/SPEC.md` (the flow) and `PACK.md` (the storyboard and wow moment, so the app should match what the video will show).

## LLM adapter (one file per app)
- **Client:** `src/llm.ts` exports typed functions for this app's AI steps only (e.g. `clusterWorries(scraps) → {groups:[{label, items[]}]}`). Each validates JSON output and falls back to the scripted result on any error or timeout (6 s).
- **Server:** a Vite dev-server plugin in `vite.config.ts` exposes `POST /api/llm`. It reads `ANTHROPIC_API_KEY` from `apps/<slug>/.env.local` via Vite `loadEnv` (server-side only; **never** a `VITE_`-prefixed key, **never** sent to the browser). It calls the Anthropic Messages API (`https://api.anthropic.com/v1/messages`, headers `x-api-key`, `anthropic-version: 2023-06-01`, model `claude-haiku-5-5`, small `max_tokens`) and returns the text. With no key it returns 503 `{error:"no-key"}`.
- **Scripted demo mode (must work with no key and no network):** on by default when `/api/llm` returns 503, and forced on with `?demo=1`. It returns hand-written, deterministic outputs for the storyboard's sample inputs (and a sensible generic fallback for other input). A tiny, unobtrusive corner tag "demo" shows when scripted mode is on (hide it with `?clean=1` for filming).
- Ship `.env.example` with `ANTHROPIC_API_KEY=` only. **Never** create `.env.local` with a real key, never read keys from other projects or env files outside this app, and never commit secrets.
- Prompts live in `src/prompts.ts`: short, constrained, JSON-only output; the model never writes the user's message for them, where the spec says so.

## Safety (non-negotiable, deterministic, runs BEFORE any LLM call)
- `src/safety.ts`: a deterministic classifier with two lists.
  - **Clear risk** (e.g. "kill myself", "suicide", "end it all", "don't want to be here anymore", "don't want to wake up", "hurt myself", "self harm") → the mascot goes still/grey, plain copy, support buttons.
  - **Ambiguous / hyperbole** (e.g. "want to die lah", "sian until want to die", "so done", "can't do this anymore") → a calm check-in with the support options **already visible**. "Just venting" never counts as proof of safety.
- A **"talk to a person now"** button on every screen opens the support sheet: **995** (immediate danger, listed first), **SOS 1767** (24h call), **SOS CareText** (WhatsApp 9151 1767), **mindline 1771** (24/7 call; WhatsApp +65 6669 1771). Use `tel:` / `https://wa.me/` links. Never use 6389 2222 (retired). On the support sheet the mascot is still: no animation, no jokes.
- Never diagnose. Never claim therapy.

## Privacy
Nothing persists except what the spec needs, in `localStorage` with an expiry (Worry Bird: 7 days). No accounts, no analytics. Text goes to `/api/llm` only when a step needs AI. Put the privacy one-liner in the README.

## Quality bar and verification (you must do this)
1. `npm run build` passes with no TypeScript errors.
2. `npm run shots`: a Node script `scripts/shots.mjs` using **playwright-core** with `executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'`. It starts the Vite dev server (or expects it running), walks the whole main flow in scripted mode (`?demo=1&clean=1`) at 390×844, saves a PNG per step to `apps/<slug>/shots/NN-name.png` (including the safety sheet and the wow end state), and **fails if any console error or page error occurs**.
3. Respect `prefers-reduced-motion`. Real buttons, visible focus, text contrast ≥ 4.5:1.
4. `apps/<slug>/README.md` (≤20 lines): run steps, demo vs live mode, privacy line, the flow in 5 bullets.

## Don'ts
Don't touch files outside `apps/<slug>/`. Don't git commit or push (the orchestrator does). Don't add features beyond the one flow. Don't add a backend beyond the Vite dev plugin.
