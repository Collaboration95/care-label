#!/usr/bin/env bash
# Build media/care-label-walkthrough.mp4 (shot list (b)) end to end.
#
#   bash scripts/media/build-walkthrough.sh            # capture + compose
#   SKIP_CAPTURE=1 bash scripts/media/build-walkthrough.sh   # re-compose last capture
#   WALK_BASE=http://localhost:8787 (default)
#
# Static frame: the phone capture (780x1688) is scaled ONCE to 444x960 and
# placed at a fixed position (333,60) for the whole video; the per-beat card
# PNGs (cream canvas, phone edge, step pill, callout, "Dramatised demo") lie on
# top with a transparent hole over the screen. No zoom, pan or crop anywhere.
# Music: if media/raw/music.mp3 exists it plays quietly under beats 1–9 and
# fades out before beat 10 (the soft-fail beat is silent); otherwise silence.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

BASE="${WALK_BASE:-http://localhost:8787}"
RAW="media/raw/walk"
CARDS="media/raw/walk-cards"
SEQ="media/raw/walk-seq"
CHECK="media/raw/walk-frames"
MUSIC="media/raw/music.mp3"
OUTFILE="media/care-label-walkthrough.mp4"
MUSIC_GAIN="${MUSIC_GAIN:-0.22}"

# Must match .hole in scripts/media/frame.html.
PHONE_X=333
PHONE_Y=60
PHONE_W=444
PHONE_H=960

command -v ffmpeg >/dev/null || { echo "ffmpeg not found" >&2; exit 1; }

if [[ -z "${SKIP_CAPTURE:-}" ]]; then
  if ! curl -fsS -o /dev/null "$BASE/"; then
    echo "App not reachable at $BASE — start the production build first." >&2
    exit 1
  fi
  echo "▸ capture phone flow from $BASE"
  node scripts/media/capture-walk.mjs --base "$BASE" --out "$RAW"
fi
[[ -f "$RAW/walk.json" ]] || { echo "No capture at $RAW/walk.json" >&2; exit 1; }

echo "▸ render beat cards"
node scripts/media/capture-walk.mjs cards --out "$CARDS"

echo "▸ resample to 30 fps CFR"
# Writes $SEQ/%06d.png (hard links to the captured frame on screen at k/30 s)
# and prints shell vars: END, M1..M10.
eval "$(python3 - "$RAW" "$SEQ" <<'PY'
import json, os, shutil, sys, bisect
raw, seq = sys.argv[1], sys.argv[2]
meta = json.load(open(os.path.join(raw, 'walk.json')))
frames = meta['frames']
ts = [f['t'] for f in frames]
end = meta['end']
n = int(round(end * 30))
shutil.rmtree(seq, ignore_errors=True)
os.makedirs(seq)
for k in range(n):
    i = max(0, bisect.bisect_right(ts, k / 30 + 1e-6) - 1)
    src = os.path.join(raw, 'frames', frames[i]['file'])
    os.link(src, os.path.join(seq, f'{k:06d}.png'))
print(f'END={n / 30:.4f}')
print(f'NFRAMES={n}')
for b, t in meta['marks'].items():
    print(f'M{b}={t:.4f}')
PY
)"
echo "  ${NFRAMES} frames, ${END}s; beat 10 at ${M10}s"

echo "▸ compose → $OUTFILE"
FILTER="[0:v]scale=${PHONE_W}:${PHONE_H}:flags=lanczos,setsar=1,format=rgb24[ph];"
FILTER+="color=c=0xFBF6EC:s=1920x1080:r=30:d=${END}[bg];"
FILTER+="[bg][ph]overlay=${PHONE_X}:${PHONE_Y}:eof_action=repeat[v0];"
prev="v0"
for b in 1 2 3 4 5 6 7 8 9 10; do
  start_var="M$b"; start="${!start_var}"
  if [[ $b -lt 10 ]]; then next_var="M$((b + 1))"; stop="${!next_var}"; else stop="$END"; fi
  [[ $b -eq 1 ]] && start=0
  [[ $b -eq 10 ]] && stop=99999
  FILTER+="[${prev}][$b:v]overlay=0:0:enable='gte(t,${start})*lt(t,${stop})'[v$b];"
  prev="v$b"
done
FILTER+="[${prev}]trim=duration=${END},format=yuv420p[vout]"

INPUTS=(-framerate 30 -i "$SEQ/%06d.png")
for b in 01 02 03 04 05 06 07 08 09 10; do
  INPUTS+=(-loop 1 -framerate 30 -i "$CARDS/beat-$b.png")
done

if [[ -f "$MUSIC" ]]; then
  # Music stops at beat 10 or at the end of the track, whichever is first,
  # with a 2.5 s fade-out finishing just before that point.
  MDUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$MUSIC")
  MSTOP=$(python3 -c "print(round(min(${M10} - 0.3, ${MDUR} - 0.05), 3))")
  FADE_ST=$(python3 -c "print(max(0, ${MSTOP} - 2.5))")
  echo "  music: $MUSIC (${MDUR}s, gain $MUSIC_GAIN, faded out by ${MSTOP}s; beat 10 at ${M10}s)"
  INPUTS+=(-i "$MUSIC")
  FILTER+=";[11:a]atrim=0:${MSTOP},asetpts=PTS-STARTPTS,volume=${MUSIC_GAIN},afade=t=in:st=0:d=1.0,afade=t=out:st=${FADE_ST}:d=2.5,apad,atrim=0:${END},aformat=sample_rates=48000:channel_layouts=stereo[aout]"
else
  echo "  music: none (silent track)"
  FILTER+=";anullsrc=r=48000:cl=stereo,atrim=0:${END}[aout]"
fi

mkdir -p "$(dirname "$OUTFILE")"
ffmpeg -hide_banner -loglevel error -y "${INPUTS[@]}" \
  -filter_complex "$FILTER" -map "[vout]" -map "[aout]" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -r 30 \
  -c:a aac -b:a 160k -t "$END" -movflags +faststart "$OUTFILE"

echo "▸ check frames (1 fps) → $CHECK"
rm -rf "$CHECK"; mkdir -p "$CHECK"
ffmpeg -hide_banner -loglevel error -i "$OUTFILE" -vf fps=1 "$CHECK/f%03d.png"

DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$OUTFILE")
SIZE=$(stat -f %z "$OUTFILE")
SIZE_MB=$(python3 -c "print(round($SIZE / 1048576, 2))")
VINFO=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,pix_fmt,codec_name -of csv=p=0 "$OUTFILE")
echo "✓ $OUTFILE  ${DUR}s  ${SIZE_MB} MB  [$VINFO]"
if (( SIZE > 50 * 1048576 )); then
  echo "✗ over 50 MB" >&2
  exit 1
fi
