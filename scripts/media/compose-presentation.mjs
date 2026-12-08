// Composes media/care-label-presentation.mp4 (SHOTLIST (d)) from:
//   media/raw/deck-pages/page-NN.png (deck-pages.mjs), media/raw/vo/manifest.json (vo.mjs),
//   media/raw/stage-story.mp4 + stage-safety.mp4 (build-demo.sh), media/raw/music.mp3 (optional bed).
// Usage: node scripts/media/compose-presentation.mjs [--no-music]
// Timing: page N holds for its voiceover + PAD (page 1 adds LEAD before the greeting, the last page adds TAIL).
// Clips replace the slide for part of a page. `first: true` clips open the page (clip at the page's start, under
// its narration, then the slide for the rest) so the slide's finished tag/reply doesn't spoil the reveal. Other
// clips are anchored to a phrase in that page's narration using ElevenLabs' character alignment, and never start
// before MIN_HOLD so the slide is seen first.
// Edit rules: static slides, hard cuts, clips at native 1920x1080 and native speed, clip audio dropped.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const RAW = path.join(ROOT, 'media', 'raw');
const OUT = path.join(ROOT, 'media', 'care-label-presentation.mp4');
const PLAN = path.join(RAW, 'pres-plan.json');
const WORK = path.join(RAW, 'pres-work');
const USE_MUSIC = !process.argv.includes('--no-music');

const FPS = 30;
const LEAD = 0.8; // silence on page 1 before "Hi"
const PAD = 0.4; // after every block
const TAIL = 2.5; // extra hold on the last page (QR code)
const MIN_HOLD = 3.0; // slide visible at least this long before a clip
const MIN_RETURN = 1.0; // shorter slide returns than this are absorbed by holding the clip's last frame
const VO_LUFS = -16;
const MUSIC_LUFS = -36; // very quiet bed, first and last page only

// Clip placement. `first` = clip opens the page. Otherwise `at` = clip time (s) that should coincide with the start
// of `anchor` in the page narration.
// Story beats (stage-story.mp4): stitch screen 3.73, "Kai checks" 9.23, "A friend reads" 11.4,
// "Want me to save you a seat again?" 13.2, "See you at lunch." 15.2. Safety: help screen 1.73.
const STITCH_CLIP_T = 3.733;
// Page 6 starts 0.3 s after the Kai/chat handoff (9.233) so it doesn't open mid-fade.
const CLIPS = [
  { page: 5, file: 'media/raw/stage-story.mp4', from: 0, to: 9.233, first: true, stitch: true },
  { page: 6, file: 'media/raw/stage-story.mp4', from: 9.533, to: null, first: true },
  { page: 7, file: 'media/raw/stage-safety.mp4', from: 0, to: null, anchor: 'If a ramble', at: 0.5 },
];

const f = (s) => Math.round(s * FPS); // seconds -> frames
const t = (n) => n / FPS; // frames -> seconds
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const probeDur = (file) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]).toString());
function ff(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}
function loudness(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
  const s = r.stderr;
  return JSON.parse(s.slice(s.lastIndexOf('{'), s.lastIndexOf('}') + 1));
}

/** Start time (s) of `phrase` in a block's narration, from ElevenLabs character alignment; null if absent. */
function anchorTime(block, phrase) {
  const a = JSON.parse(fs.readFileSync(path.join(ROOT, block.align), 'utf8')).alignment;
  if (!a) return null;
  const chars = a.characters.join('').toLowerCase();
  const i = chars.indexOf(phrase.toLowerCase());
  return i < 0 ? null : a.character_start_times_seconds[i];
}

const manifest = JSON.parse(fs.readFileSync(path.join(RAW, 'vo', 'manifest.json'), 'utf8'));
const blocks = manifest.blocks;
const nPages = blocks.length;
blocks.forEach((b, i) => {
  if (b.page !== i + 1) throw new Error(`script blocks must be slides 0..${nPages - 1} in order (got slide ${b.slide} at #${i})`);
});
const pagePng = (p) => path.join(RAW, 'deck-pages', `page-${String(p).padStart(2, '0')}.png`);
for (let p = 1; p <= nPages; p++) if (!fs.existsSync(pagePng(p))) throw new Error(`missing ${pagePng(p)}`);

// 1. Page timeline (frame-exact).
const pages = [];
let cursor = 0;
for (const b of blocks) {
  const first = b.page === 1;
  const last = b.page === nPages;
  const voStart = first ? LEAD : 0;
  const frames = f(voStart + b.duration + PAD + (last ? TAIL : 0));
  pages.push({ page: b.page, slide: b.slide, start: cursor, frames, voStart, vo: b.file, voDur: b.duration });
  cursor += frames;
}
const totalFrames = cursor;

// 2. Segments: slides with clip inserts.
const segments = [];
const placed = [];
const warnings = [];
for (const pg of pages) {
  const clips = CLIPS.filter((c) => c.page === pg.page);
  let pos = 0; // frames into page
  for (const c of clips) {
    const file = path.join(ROOT, c.file);
    const clipFrames = f(probeDur(file));
    const fromF = f(c.from);
    const toF = c.to == null ? clipFrames : Math.min(f(c.to), clipFrames);
    let a = null;
    let startF;
    if (c.first) {
      startF = pos;
    } else {
      a = anchorTime(blocks[pg.page - 1], c.anchor);
      if (a == null) warnings.push(`page ${pg.page}: anchor "${c.anchor}" not in narration; clip starts after ${MIN_HOLD}s`);
      startF = a == null ? f(MIN_HOLD) : f(pg.voStart + a - (c.at - c.from));
      startF = Math.max(startF, f(MIN_HOLD), pos);
    }
    let lenF = toF - fromF;
    if (startF + lenF > pg.frames) {
      warnings.push(`page ${pg.page}: clip ${path.basename(c.file)} truncated by ${t(startF + lenF - pg.frames).toFixed(2)}s`);
      lenF = pg.frames - startF;
    }
    let holdF = 0;
    const rest = pg.frames - (startF + lenF);
    if (rest > 0 && rest < f(MIN_RETURN)) holdF = rest; // hold last clip frame instead of a sub-second slide flash
    if (startF > pos) segments.push({ kind: 'slide', page: pg.page, frames: startF - pos });
    segments.push({ kind: 'clip', page: pg.page, file, fromF, frames: lenF + holdF });
    placed.push({
      page: pg.page,
      clip: path.basename(c.file),
      clipRange: [c.from, t(fromF + lenF)],
      onPage: [t(startF), t(startF + lenF + holdF)],
      global: [t(pg.start + startF), t(pg.start + startF + lenF + holdF)],
      anchor: c.first ? '(page start)' : c.anchor,
      anchorAt: a == null ? null : +(pg.voStart + a).toFixed(2),
      stitchGlobal: c.stitch ? t(pg.start + startF + f(STITCH_CLIP_T - c.from)) : undefined,
    });
    pos = startF + lenF + holdF;
  }
  if (pos < pg.frames) segments.push({ kind: 'slide', page: pg.page, frames: pg.frames - pos });
}

// 3. Audio: VO per page, padded to exact page length, then loudness-normalised (2-pass, linear).
fs.mkdirSync(WORK, { recursive: true });
const voRaw = path.join(WORK, 'vo-raw.wav');
{
  const inputs = [];
  const parts = [];
  pages.forEach((pg, i) => {
    inputs.push('-i', path.join(ROOT, pg.vo));
    const delay = Math.round(pg.voStart * 1000);
    parts.push(
      `[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${delay}:all=1,` +
        `apad,atrim=end_sample=${Math.round((pg.frames / FPS) * 48000)},asetpts=N/SR/TB[a${i}]`,
    );
  });
  const fc = parts.join(';') + ';' + pages.map((_, i) => `[a${i}]`).join('') + `concat=n=${pages.length}:v=0:a=1[a]`;
  ff([...inputs, '-filter_complex', fc, '-map', '[a]', '-c:a', 'pcm_s16le', voRaw]);
}
const m1 = loudness(voRaw);
const voNorm = path.join(WORK, 'vo-norm.wav');
ff(['-i', voRaw, '-af',
  `loudnorm=I=${VO_LUFS}:TP=-1.5:LRA=11:measured_I=${m1.input_i}:measured_TP=${m1.input_tp}:measured_LRA=${m1.input_lra}:` +
  `measured_thresh=${m1.input_thresh}:offset=${m1.target_offset}:linear=true,aresample=48000`,
  '-c:a', 'pcm_s16le', voNorm]);

let mixFile = voNorm;
let musicNote = 'none';
const music = path.join(RAW, 'music.mp3');
if (USE_MUSIC && fs.existsSync(music)) {
  const mm = loudness(music);
  const gain = Math.min(MUSIC_LUFS - Number(mm.input_i), -1.5 - Number(mm.input_tp) - 20);
  const mDur = probeDur(music);
  const p1 = pages[0];
  const pl = pages[pages.length - 1];
  const d1 = t(p1.frames);
  const dl = t(pl.frames);
  const tailFrom = Math.max(0, mDur - dl);
  const fc =
    `[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${gain.toFixed(2)}dB,asplit=2[m1][m2];` +
    `[m1]atrim=0:${d1.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.5,afade=t=out:st=${Math.max(0, d1 - 1.5).toFixed(3)}:d=1.5[ma];` +
    `[m2]atrim=${tailFrom.toFixed(3)}:${(tailFrom + dl).toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=1,` +
    `afade=t=out:st=${Math.max(0, Math.min(dl, mDur) - 2).toFixed(3)}:d=2,adelay=${Math.round(t(pl.start) * 1000)}:all=1[mb];` +
    `[ma][mb]amix=inputs=2:normalize=0:duration=longest[mus];` +
    `[0:a][mus]amix=inputs=2:normalize=0:duration=first[a]`;
  mixFile = path.join(WORK, 'mix.wav');
  ff(['-i', voNorm, '-i', music, '-filter_complex', fc, '-map', '[a]', '-c:a', 'pcm_s16le', mixFile]);
  musicNote = `media/raw/music.mp3 at ${gain.toFixed(1)} dB (~${MUSIC_LUFS} LUFS) on page 1 and page ${pl.page} only`;
}

// 4. Video: one input per segment, hard cuts via concat. Only trim/tpad/setsar/format: no geometry changes.
{
  const inputs = [];
  const parts = [];
  segments.forEach((s, i) => {
    if (s.kind === 'slide') {
      inputs.push('-loop', '1', '-framerate', `${FPS}`, '-t', t(s.frames + 2).toFixed(4), '-i', pagePng(s.page));
      parts.push(`[${i}:v]trim=end_frame=${s.frames},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`);
    } else {
      inputs.push('-i', s.file);
      parts.push(
        `[${i}:v]fps=${FPS},trim=start_frame=${s.fromF},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=${s.frames},` +
          `trim=end_frame=${s.frames},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`,
      );
    }
  });
  const ai = segments.length;
  const fc = parts.join(';') + ';' + segments.map((_, i) => `[v${i}]`).join('') + `concat=n=${segments.length}:v=1:a=0[v]`;
  ff([...inputs, '-i', mixFile, '-filter_complex', fc, '-map', '[v]', '-map', `${ai}:a`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', `${FPS}`, '-g', '300', '-keyint_min', '30',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart', '-t', t(totalFrames).toFixed(4), OUT]);
}

// 5. Plan + report.
const plan = {
  output: path.relative(ROOT, OUT),
  total: t(totalFrames),
  voice: { id: manifest.voice_id, model: manifest.model_id },
  music: musicNote,
  pages: pages.map((p) => ({ page: p.page, slide: p.slide, start: t(p.start), duration: t(p.frames), start_mmss: mmss(t(p.start)) })),
  clips: placed,
  segments: segments.map((s) => ({ kind: s.kind, page: s.page, seconds: +t(s.frames).toFixed(3), ...(s.file ? { file: path.basename(s.file), from: t(s.fromF) } : {}) })),
  warnings,
};
fs.writeFileSync(PLAN, JSON.stringify(plan, null, 2));
for (const p of plan.pages) console.log(`compose: page ${String(p.page).padStart(2)} @ ${p.start_mmss}  (${p.duration.toFixed(2)}s)`);
for (const c of placed)
  console.log(`compose: ${c.clip} [${c.clipRange.map((x) => x.toFixed(2)).join('-')}] on page ${c.page} at ${mmss(c.global[0])}-${mmss(c.global[1])}` +
    (c.stitchGlobal != null ? `  (stitch on screen ${mmss(c.stitchGlobal)})` : ''));
for (const w of warnings) console.log(`compose: WARNING ${w}`);
console.log(`compose: total ${mmss(t(totalFrames))}; music: ${musicNote}`);
