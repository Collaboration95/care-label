// Voiceover for the presentation video (SHOTLIST (d)): one ElevenLabs TTS file per slide block of pitch/script.txt.
// Usage: node scripts/media/vo.mjs [--script pitch/script.txt] [--force] [--list-voices]
//   VO_VOICE_ID / VO_MODEL_ID env vars override the defaults below.
// Output: media/raw/vo/<hash>.mp3 + <hash>.json (character alignment), and media/raw/vo/manifest.json.
// Cache key = sha256 of (spoken text, voice, model, settings): re-runs only regenerate changed blocks.
// The API key is read from .env.local (ELEVENLABS_API_KEY) and never printed, logged or written anywhere.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const VO_DIR = path.join(ROOT, 'media', 'raw', 'vo');
const argv = process.argv.slice(2);
const argVal = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const SCRIPT = path.resolve(ROOT, argVal('--script', 'pitch/script.txt'));
const FORCE = argv.includes('--force');

// Sarah (premade): "young adult woman, confident and warm, reassuring". Calm, clear, neutral American English.
const VOICE_ID = process.env.VO_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
const MODEL_ID = process.env.VO_MODEL_ID || 'eleven_multilingual_v2';
const OUTPUT_FORMAT = 'mp3_44100_192';
const VOICE_SETTINGS = { stability: 0.55, similarity_boost: 0.75, style: 0.0, use_speaker_boost: true, speed: 1.0 };
const TEAM = 'the Care Label team';

// Written -> spoken substitutions (TTS only; the manifest keeps both forms).
const SPOKEN = [
  [/\bidk\b/gi, 'I dunno'],
  [/\bMIA\b/g, 'M.I.A.'],
  [/\bjio-ing\b/gi, 'jee-oh-ing'],
  [/\b995\b/g, 'nine nine five'],
  [/\b1767\b/g, 'one seven six seven'],
  [/\b1771\b/g, 'one seven seven one'],
  [/\bPIAL\b/g, 'P.I.A.L.'],
  [/\bCC\b/g, 'C.C.'],
];

function readKey() {
  const text = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*(.*)\s*$/);
    if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
  }
  throw new Error('ELEVENLABS_API_KEY not found in .env.local');
}

/** Parse the talk script into [{slide, text}] blocks. Headers look like "(slide N, ...)". */
export function parseScript(src) {
  const blocks = [];
  let cur = null;
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    const h = line.match(/^\(\s*slide\s+(\d+)\b[^)]*\)\s*$/i);
    if (h) {
      cur = { slide: Number(h[1]), lines: [] };
      blocks.push(cur);
      continue;
    }
    // An ALL-CAPS heading (e.g. "IF YOU'RE RUNNING LONG", "KEYS") ends the talk.
    if (line.length > 2 && /[A-Z]/.test(line) && line === line.toUpperCase() && !/[a-z]/.test(line)) {
      cur = null;
      continue;
    }
    if (cur && line) cur.lines.push(line);
  }
  return blocks.map((b) => {
    const text = b.lines
      .join(' ')
      .replace(/\[team\]/gi, TEAM)
      .replace(/\s*\([^)]*\)\s*/g, ' ') // stage directions such as "(point at the threads)"
      .replace(/\s+/g, ' ')
      .trim();
    return { slide: b.slide, text };
  });
}

export function spokenForm(text) {
  let s = text;
  for (const [re, rep] of SPOKEN) s = s.replace(re, rep);
  return s;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const dur = (f) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).toString());

async function listVoices() {
  const res = await fetch('https://api.elevenlabs.io/v2/voices?page_size=100', { headers: { 'xi-api-key': readKey() } });
  if (!res.ok) throw new Error(`voices: HTTP ${res.status}`);
  for (const v of (await res.json()).voices || []) console.log(`${v.voice_id}  ${v.name}  ${JSON.stringify(v.labels)}`);
}

async function tts(key, spoken, prev, next) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/with-timestamps?output_format=${OUTPUT_FORMAT}`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: spoken,
        model_id: MODEL_ID,
        voice_settings: VOICE_SETTINGS,
        previous_text: prev || undefined,
        next_text: next || undefined,
      }),
    });
    if (res.ok) return res.json();
    const body = (await res.text()).slice(0, 400); // API error bodies never contain the key
    if (attempt >= 3 || (res.status < 500 && res.status !== 429)) throw new Error(`TTS failed: HTTP ${res.status} ${body}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

async function main() {
  if (argv.includes('--list-voices')) return listVoices();
  fs.mkdirSync(VO_DIR, { recursive: true });
  const blocks = parseScript(fs.readFileSync(SCRIPT, 'utf8'));
  if (!blocks.length) throw new Error(`no "(slide N ...)" blocks found in ${SCRIPT}`);
  let key = null;
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const spoken = spokenForm(b.text);
    const hash = sha(JSON.stringify({ spoken, VOICE_ID, MODEL_ID, OUTPUT_FORMAT, VOICE_SETTINGS }));
    const mp3 = path.join(VO_DIR, `${hash}.mp3`);
    const js = path.join(VO_DIR, `${hash}.json`);
    let status = 'cached';
    if (FORCE || !fs.existsSync(mp3) || fs.statSync(mp3).size < 2000 || !fs.existsSync(js)) {
      key ??= readKey();
      const prev = i > 0 ? spokenForm(blocks[i - 1].text) : '';
      const next = i + 1 < blocks.length ? spokenForm(blocks[i + 1].text) : '';
      const r = await tts(key, spoken, prev, next);
      const buf = Buffer.from(r.audio_base64, 'base64');
      if (buf.length < 2000) throw new Error(`TTS returned only ${buf.length} bytes for slide ${b.slide}`);
      fs.writeFileSync(mp3, buf);
      fs.writeFileSync(js, JSON.stringify({ spoken, alignment: r.alignment || r.normalized_alignment || null }));
      status = 'generated';
    }
    const d = dur(mp3);
    console.log(`vo: slide ${String(b.slide).padStart(2)}  ${d.toFixed(2)}s  ${status}  ${hash}`);
    out.push({ slide: b.slide, page: b.slide + 1, text: b.text, spoken, hash, file: path.relative(ROOT, mp3), align: path.relative(ROOT, js), duration: d });
  }
  const manifest = { voice_id: VOICE_ID, model_id: MODEL_ID, settings: VOICE_SETTINGS, script: path.relative(ROOT, SCRIPT), blocks: out };
  fs.writeFileSync(path.join(VO_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const total = out.reduce((a, b) => a + b.duration, 0);
  console.log(`vo: ${out.length} blocks, ${total.toFixed(1)}s of speech, voice ${VOICE_ID}, model ${MODEL_ID}`);
}

main().catch((e) => {
  console.error(`vo: ${e.message}`);
  process.exit(1);
});
