<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/art/banner-static.png" />
    <img src="docs/art/banner.gif" alt="Peggy the sunbird says hi, stitches 'It helps when you bring bubble tea and just sit with me' into a care tag, and the tag lands in a friend's chat: 'Want me to save you a seat?' · 'See you at lunch.'" width="100%" />
  </picture>
</p>

# Care Label: tell your friends what helps on a rough day

**Youth Impact Hack 2026 · Mental Health · Not a diagnosis. A care label.**

When a friend goes quiet, you want to show up without guessing wrong. Make a cotton laundry tag on a calm day and share the image straight into chat.

[**▶ Watch the demo (33 s) ↗**](https://youtu.be/qMjQsnf8zMs) · [**Full pitch (3:50) ↗**](https://youtu.be/Ai_fkTBbCyw) · [**Live app ↗**](https://care-label.18-139-127-128.sslip.io/) · [**Slides (HTML) ↗**](https://collaboration95.github.io/care-label/pitch/final/) · [PDF](media/deck.pdf)

[![Watch the Care Label demo on YouTube](https://img.youtube.com/vi/qMjQsnf8zMs/hqdefault.jpg)](https://youtu.be/qMjQsnf8zMs)

![Care Label Stage view: Kai shares a care label on the left; Jie Wen reads it in chat, offers to save a seat, and Kai replies "See you at lunch."](docs/images/hero.png)

## How it works

1. **Ramble or pick a ready-made tag.** Type or record what helps when you are low, pick an offline ready-made tag with no writing needed, or pass privately.
2. **Peggy stitches your words.** After the safety check passes, Peggy stitches your ramble into a cotton tag with three care icons (*Just Listen*, *Help Me Sort*, *Distract Me*), a *Keep jio-ing me* line, and a *Please don't* line.
3. **Approve and share the image.** Edit any line, optionally name who you would want looped in if things get heavy, and send the exported PNG straight into WhatsApp or Telegram.
4. **A friend reads it and offers the move.** Friends can read the image right in chat, or save it to an optional *Clothesline* to open a *Move card* with one offer in your words.
5. **Help stays one tap away.** *Talk to a person now* sits on every screen, and every exported tag and Move card carries the 995 emergency footer.

| Stitched tag | Ask Kai move card | Talk to someone now |
| --- | --- | --- |
| ![Kai's stitched care label](docs/images/phone-stitch.png) | ![Ask Kai move card with suggested reply](docs/images/phone-move.png) | ![Talk to someone now sheet with Still Peggy and Singapore helplines](docs/images/phone-help.png) |

## Inside

![Care Label architecture: owner phone PWA connects through /api/stitch on Lightsail behind Caddy to the safety screen, OpenAI gpt-5.4-mini, and moderation rescreen before exporting a local PNG tag for chat and a friend's localStorage Clothesline, with Talk to someone now connected to every phone](docs/images/architecture.png)

**The phone PWA.** A React and TypeScript progressive web app whose scripted demo mode works offline with no API key. Labels render locally from SVG to a 1080 px PNG, and drafts, the optional Clothesline, and reader *Did it* taps live in `localStorage`.

**The safety gate.** A deterministic, Singlish-aware screen runs on the phone and server before any model call. `gpt-5.4-mini` stitches clean rambles into fixed JSON fields, and `omni-moderation-latest` plus a full-draft deterministic rescreen run before animation, save, or export (and after edits), failing closed to Still Peggy and human help on risk, ambiguity, error, or timeout.

**The server.** One Node process on AWS Lightsail behind Caddy HTTPS serves the built PWA and `/api/*` routes using Node built-ins only. The OpenAI key stays server-side, request bodies are never logged, and endpoints enforce origin checks, per-IP limits, and a daily global cap.

No accounts, no database; labels live on the phone, and optional shared links keep label data in the URL `#fragment`, which browsers omit from HTTP requests.

## Run locally

Requires **Node.js 20+**.

```sh
npm install
npm run dev
```

Open **http://localhost:5184/?demo=1** for scripted mode (no key needed). For live stitching and voice transcription, add `OPENAI_API_KEY` to a gitignored `.env.local` (see [`.env.example`](.env.example)) and open **http://localhost:5184**.

- **Production build:** `npm run build && npm start` (serves `dist/` and `/api/*` on port `8787`)
- **Stage view:** open `/?stage=1` for the two-phone projector layout
- **Screenshot walk:** `npm run shots`
- **Safety gate tests:** `node scripts/safety-test.mjs`
- **Secret scan:** `npm run scan`

See the [current Lightsail hosting notes](deploy/README.md) for the live URLs and health checks.

---

Peggy is an olive-backed sunbird, a common garden bird in Singapore. Built for Youth Impact Hack 2026.
