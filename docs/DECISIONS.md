# Decisions

## D1 · Delivery platform: PWA + desktop Stage view (2026-12-08 21:40 SGT)

**Pick:** a mobile-first PWA (Vite + React + TS) with one extra desktop view, **Stage** (`/?stage=1`): two phones side by side, the owner's phone on the left and the friend's chat on the right.

**Why**
- **Projector and video:** the wow is a ramble turning into a tag and that tag landing in a friend's chat. Two phones on one 16:9 screen show both halves without a cut. A single phone frame wastes 70% of a projector.
- **Honest everyday use:** SG youths already live in WhatsApp and Telegram. The real touchpoint is the PNG in the chat, shared through the Web Share API from a PWA. No install, no account, works on any phone from a link.
- **Rejected:** Mac desk pet (wrong device for 16–25 friend groups, and nobody reads a friend's label on a laptop). Telegram bot (needs a bot account per user, puts label text through a third-party server, and the stitch animation can't run inside a chat). Both would cost build hours away from the wow.

**Consequences:** one codebase serves the phone flow, the Stage view for filming, and the production server on Lightsail (static build + `/api/*` LLM proxy).

## D2 · LLM provider: OpenAI
- Stitch: `gpt-5.4-mini`, JSON output, 6 s timeout, scripted fallback.
- Draft risk check: `omni-moderation-latest` + the deterministic `safety.ts` lists on the full draft, re-run after every edit.
- Voice: `gpt-4o-mini-transcribe` (live mode only). Scripted mode types the fictional ramble in.
- Keys live only in `.env.local` (dev) and server env (prod).

## D3 · Visual direction: Prompt Fu, warmer and calmer
- Cream page, thick ink outlines, solid offset shadows (no blur), chunky rounded buttons that press down.
- Type: **Fredoka** for UI, **Titan One** only for the wordmark and big moments.
- Palette from the audited wireframe: thread red `#B33024`, ink `#2B2620`, cotton `#FFFDF7`, olive sunbird greens, bamboo `#CBB585`.
- No gradients, glass, emoji or filler copy. ≤6 words of UI copy per screen.
- Peggy is lively on every screen except safety, where she is Still (grey, wings folded, no puns).

## D4 · Local-first loop (user directive, Tue night)
- Audits (Sol/Astra), Neon judges, screenshots and fixes run against the local dev/preview port (`npm run dev` on 5184 or `npm run build && npm start`), with local screenshots.
- Deploy only at milestones: every 2–3 green rounds, plus once ~06:30 before media. Only via `deploy/deploy.sh` (shared host).
- After the final build: one UAT pass on the live URL (full flow, safety sheet, live AI, phone + desktop), logged in docs/LOOP.md.
- Media from local or live, whichever is crisper, matching the final build.
