// Renders media/deck.pdf pages 1..N to exact 1920x1080 PNGs for the presentation video.
// Usage: node scripts/media/deck-pages.mjs [--pages 12] [--pdf media/deck.pdf] [--force]
// Output: media/raw/deck-pages/page-01.png ... (+ .stamp with the PDF hash; skipped when unchanged).
// Method: pdftoppm at 2x (3840 wide) then a Lanczos downsample to 1920x1080 for clean text edges.
// A page that is not 16:9 is fitted inside 1920x1080 and letterboxed on cream #FBF6EC (never cropped).
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const argv = process.argv.slice(2);
const argVal = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const PDF = path.resolve(ROOT, argVal('--pdf', 'media/deck.pdf'));
const PAGES = Number(argVal('--pages', 12));
const OUT = path.join(ROOT, 'media', 'raw', 'deck-pages');
const CREAM = '#FBF6EC';
const W = 1920;
const H = 1080;

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();

const info = run('pdfinfo', [PDF]);
const total = Number(/Pages:\s+(\d+)/.exec(info)[1]);
if (total < PAGES) throw new Error(`deck has ${total} pages, need ${PAGES}`);
const stamp = crypto.createHash('sha256').update(fs.readFileSync(PDF)).digest('hex').slice(0, 16) + `:${PAGES}`;
const stampFile = path.join(OUT, '.stamp');
const have = (n) => fs.existsSync(path.join(OUT, `page-${String(n).padStart(2, '0')}.png`));
if (!argv.includes('--force') && fs.existsSync(stampFile) && fs.readFileSync(stampFile, 'utf8') === stamp &&
    Array.from({ length: PAGES }, (_, i) => have(i + 1)).every(Boolean)) {
  console.log(`deck-pages: ${PAGES} pages up to date (${path.relative(ROOT, OUT)})`);
  process.exit(0);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const tmp = path.join(OUT, 'tmp');
fs.mkdirSync(tmp);

for (let p = 1; p <= PAGES; p++) {
  const box = /Page\s+\d+\s+size:\s+([\d.]+)\s+x\s+([\d.]+)/.exec(run('pdfinfo', ['-f', `${p}`, '-l', `${p}`, PDF]));
  const [pw, ph] = box ? [Number(box[1]), Number(box[2])] : [16, 9];
  // Fit inside W x H (letterbox if needed), rendered at 2x then downsampled.
  const scale = Math.min(W / pw, H / ph);
  const fw = Math.round(pw * scale);
  const fh = Math.round(ph * scale);
  const base = path.join(tmp, `p${p}`);
  run('pdftoppm', ['-f', `${p}`, '-l', `${p}`, '-singlefile', '-png', '-scale-to-x', `${fw * 2}`, '-scale-to-y', `${fh * 2}`, PDF, base]);
  const out = path.join(OUT, `page-${String(p).padStart(2, '0')}.png`);
  run('magick', [`${base}.png`, '-filter', 'Lanczos', '-resize', `${fw}x${fh}!`, '-background', CREAM, '-gravity', 'center',
    '-extent', `${W}x${H}`, '-alpha', 'remove', '-alpha', 'off', '-colorspace', 'sRGB', '-depth', '8', `PNG24:${out}`]);
  console.log(`deck-pages: page ${p} ${pw}x${ph}pt -> ${fw}x${fh}${fw !== W || fh !== H ? ' (letterboxed)' : ''}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(stampFile, stamp);
console.log(`deck-pages: ${PAGES} pages -> ${path.relative(ROOT, OUT)} (skipped ${total - PAGES} appendix page(s))`);
