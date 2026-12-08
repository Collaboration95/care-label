# Build contract (read before touching code)

Care Label is a Vite + React + TS PWA. Read `docs/brief/SPEC.md`, `docs/brief/PACK.md` §4 and §10, `docs/DECISIONS.md`, and look at `docs/brief/wireframe/preview.png` + `docs/brief/wireframe/index.html` (audited copy, layout, wash icons).

`src/types.ts` is the shared contract (types + fixed copy: `FOOTER`, `FINE_PRINT`, `CHECK_IN`, `LOYALTY`). Do not change it; if you must, say so in your final report.

## File ownership (one owner per file; stubs exist for everything below)

| Slice | Owns |
|---|---|
| **Flow** | `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/screens/*`, `src/components/*` **except** `CareTag.tsx`, `src/share.ts`, `src/store.ts`, `index.html`, `vite.config.ts`, `package.json`, `public/*`, `scripts/shots.mjs` |
| **Art** | `src/art/*` (Peggy, WashIcon), `src/components/CareTag.tsx` (incl. the stitch animation), `src/export.ts`, `docs/art/*` |
| **AI** | `src/llm.ts`, `src/safety.ts`, `src/prompts.ts`, `src/demo.ts`, `server/*`, `scripts/safety-test.mjs` |
| **Ops** | `deploy/*`, `scripts/secret-scan.sh`, `.github/*` |

## Module interfaces (keep these signatures)

- `Peggy({ pose: 'idle'|'stitch'|'clip'|'nod'|'still', size?, className? })`: inline SVG. `still` = grey, wings folded, no motion.
- `WashIcon({ symbol: CareSymbol, size? })`: hand-wash bowl = listen, fold square = sort, tumble circle = distract. `stroke="currentColor"`, `fill="none"`.
- `CareTag({ label, stitching?, onStitched?, size?: 'full'|'chat'|'mini' })`: the cotton tag. Always shows `FINE_PRINT` and `FOOTER`, legible at `chat` size.
- `tagSvgString(label)` / `labelToPng(label): Promise<Blob>` in `src/export.ts`: a real PNG (canvas), 1080 px wide, footer included.
- `screen(text): SafetyResult` in `src/safety.ts`.
- `stitch(ramble, {demo}) → StitchOutcome`, `checkDraft(label, {demo})`, `transcribe(blob)`, `liveAvailable()` in `src/llm.ts`.
- `DEMO_RAMBLE`, `DEMO_LABEL`, `VIBES_LABEL`, `HEAVY_RAMBLE`, `DEMO_FRIENDS` in `src/demo.ts`.

## HTTP API (`server/api.mjs` → `handleApi(req, res, env) → Promise<boolean>`)

Used by the Vite dev plugin (`vite.config.ts`) and by the production server (`server/index.mjs`, `npm start`, serves `dist/` + `/api/*`, `PORT` default 8787).

- `GET /api/health` → `{ live: boolean }`
- `POST /api/stitch` `{ ramble }` → `{ label: CareLabel }` | `{ blocked: 'risk'|'ambiguous' }`
- `POST /api/check` `{ label }` → `{ ok: boolean, reason? }`
- `POST /api/transcribe` (audio body) → `{ text }`
- No `OPENAI_API_KEY` → `503 { error: 'no-key' }`. Keys are read from `env` only. Never log request bodies or keys.

## Modes
- Scripted mode: forced by `?demo=1`, or automatic when `/api/health` says `live:false` or fails. Works with no network. Small "demo" corner tag unless `?clean=1`.
- `?stage=1`: desktop Stage view, two phones side by side (owner left, friend's chat right). Round 2.
- Dev server: `npm run dev` on port **5184** (`strictPort`).

## Rules
- Safety numbers: **995** first, **SOS 1767**, **SOS CareText WhatsApp 9151 1767**, **mindline 1771 (WhatsApp +65 6669 1771)**. Never 6389 2222.
- "Talk to a person now" is reachable from every screen. On the safety sheet Peggy is Still.
- No gradients, glass, blur shadows, emoji, icon packs, UI kits or filler copy. ≤6 words of UI copy per screen.
- `prefers-reduced-motion` respected. Real buttons, visible focus, contrast ≥ 4.5:1.
- Done = `npm run build` passes. Don't commit; the orchestrator merges.
