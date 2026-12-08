// Generates the demo's calm instrumental bed with the ElevenLabs Music API.
// Usage: node scripts/media/music.mjs [--force]
// Output: media/raw/music.mp3 (+ media/raw/music.json with prompt/date/model).
// Reuses an existing media/raw/music.mp3 unless --force, so re-runs are stable and free.
// The API key is read from .env.local (ELEVENLABS_API_KEY) and never printed or written anywhere.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const RAW = path.join(ROOT, 'media', 'raw');
const OUT = path.join(RAW, 'music.mp3');
const META = path.join(RAW, 'music.json');

export const MUSIC_PROMPT =
  'Calm, warm instrumental for a gentle product video. Soft fingerpicked acoustic guitar, ' +
  'light felt piano, a little lo-fi warmth, slow and steady around 80 BPM, hopeful and kind, ' +
  'no drums build-ups, no vocals, no choir, ends softly.';
const MODEL_ID = 'music_v2_5';
const LENGTH_MS = 40000;

function readKey() {
  const envPath = path.join(ROOT, '.env.local');
  const text = fs.readFileSync(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*(.*)\s*$/);
    if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
  }
  throw new Error('ELEVENLABS_API_KEY not found in .env.local');
}

async function main() {
  const force = process.argv.includes('--force');
  fs.mkdirSync(RAW, { recursive: true });
  if (!force && fs.existsSync(OUT) && fs.statSync(OUT).size > 10000) {
    console.log(`music: reusing ${path.relative(ROOT, OUT)} (pass --force to regenerate)`);
    return;
  }
  const key = readKey();
  console.log(`music: generating ${LENGTH_MS / 1000}s with ElevenLabs ${MODEL_ID}...`);
  const res = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_48000_192', {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      prompt: MUSIC_PROMPT,
      music_length_ms: LENGTH_MS,
      model_id: MODEL_ID,
      force_instrumental: true,
    }),
  });
  if (!res.ok) {
    // Error bodies are JSON from the API; they never contain the key.
    const body = (await res.text()).slice(0, 500);
    throw new Error(`ElevenLabs music failed: HTTP ${res.status} ${body}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 10000) throw new Error(`ElevenLabs music returned only ${buf.length} bytes`);
  fs.writeFileSync(OUT, buf);
  fs.writeFileSync(
    META,
    JSON.stringify(
      {
        provider: 'ElevenLabs Music API',
        model_id: MODEL_ID,
        prompt: MUSIC_PROMPT,
        music_length_ms: LENGTH_MS,
        force_instrumental: true,
        song_id: res.headers.get('song-id') || res.headers.get('x-song-id') || null,
        generated: new Date().toISOString(),
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`music: wrote ${path.relative(ROOT, OUT)} (${(buf.length / 1024).toFixed(0)} KB)`);
}

main().catch((err) => {
  console.error(String(err && err.message ? err.message : err));
  process.exit(1);
});
