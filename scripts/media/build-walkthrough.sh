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
# Music: media/music.mp3 (40 s) is looped once with a 2 s crossfade so it plays
# quietly under all of beats 1–9, then fades out before beat 10 (the soft-fail
# beat is silent). The splice is phase-aligned: the track repeats on a 27 s
# phrase, so source 31–33 s crossfades into source 4–6 s (over a bar-end dip).
# Frames: any single near-blank phone frame between two non-blank ones is
# dropped (safety net for screen-change flashes).
# Safety coda (beat 10, silent): card 10 ("Safety check" / "A separate
# example.") while the fail example stitches; the stitching wait is cut
# (hard cut from CODA_KEEP s after the Stitch tap to the moment the draft is
# ready, just before Preview is tapped); card 11 ("If a check fails, nothing
# is shared.") from the soft-fail screen, held CODA_HOLD s.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

BASE="${WALK_BASE:-http://localhost:8787}"
RAW="media/raw/walk"
CARDS="media/raw/walk-cards"
SEQ="media/raw/walk-seq"
CHECK="media/raw/walk-frames"
MUSIC="media/music.mp3"
# Loop splice (seconds in the source track): out at LOOP_OUT, back in at
# LOOP_IN, LOOP_XF crossfade. LOOP_OUT - LOOP_XF - LOOP_IN must be a whole
# phrase (27 s) so the overlap is in phase.
LOOP_OUT="${LOOP_OUT:-33}"
LOOP_IN="${LOOP_IN:-4}"
LOOP_XF="${LOOP_XF:-2}"
OUTFILE="media/care-label-walkthrough.mp4"
MUSIC_GAIN="${MUSIC_GAIN:-0.22}"
CODA_KEEP="${CODA_KEEP:-1.2}"
CODA_HOLD="${CODA_HOLD:-5.0}"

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
# and prints shell vars: END, M1..M11 (M11 = soft-fail screen, output time).
eval "$(python3 - "$RAW" "$SEQ" "$CODA_KEEP" "$CODA_HOLD" <<'PY'
import json, os, re, shutil, subprocess, sys, bisect
raw, seq = sys.argv[1], sys.argv[2]
coda_keep, coda_hold = float(sys.argv[3]), float(sys.argv[4])
meta = json.load(open(os.path.join(raw, 'walk.json')))
frames = meta['frames']

# Safety net: measure luma spread of the phone interior (below the app
# header, above the bottom edge) on every captured frame; a near-uniform
# frame whose neighbours are not is a one-frame blank flash, so drop it and
# let the previous frame hold.
probe = seq + '-probe'
shutil.rmtree(probe, ignore_errors=True)
os.makedirs(probe)
for i, f in enumerate(frames):
    os.link(os.path.join(raw, 'frames', f['file']), os.path.join(probe, f'{i:06d}.png'))
out = subprocess.run(
    ['ffmpeg', '-hide_banner', '-v', 'error', '-framerate', '30', '-i', os.path.join(probe, '%06d.png'),
     '-vf', 'crop=iw-40:ih*0.68:20:ih*0.18,format=gray,signalstats,metadata=print:file=-', '-f', 'null', '-'],
    capture_output=True, text=True, check=True).stdout
shutil.rmtree(probe, ignore_errors=True)
stats, cur = [], {}
for line in out.splitlines():
    if line.startswith('frame:'):
        if cur: stats.append(cur)
        cur = {}
    m = re.match(r'lavfi\.signalstats\.(YMIN|YMAX|YLOW|YHIGH)=(\S+)', line)
    if m: cur[m.group(1)] = float(m.group(2))
if cur: stats.append(cur)
if len(stats) == len(frames):
    blank = [(s['YMAX'] - s['YMIN']) < 24 for s in stats]
    drop = {i for i in range(1, len(frames) - 1) if blank[i] and not blank[i - 1] and not blank[i + 1]}
    for i in sorted(drop):
        print(f'# dropped blank frame {frames[i]["file"]} at {frames[i]["t"]:.3f}s', file=sys.stderr)
    frames = [f for i, f in enumerate(frames) if i not in drop]
else:
    print(f'# blank check skipped ({len(stats)} stats for {len(frames)} frames)', file=sys.stderr)
ts = [f['t'] for f in frames]
marks = {str(b): t for b, t in meta['marks'].items()}
coda = meta.get('coda')
if coda:
    # Output time t < cut shows source t; from cut on, source t + skip (the
    # stitching wait is dropped). Snap both to whole frames.
    cut = round((coda['failStitchTap'] + coda_keep) * 30) / 30
    skip = max(0.0, round((coda['failStitched'] - cut) * 30) / 30)
    marks['11'] = coda['softFail'] - skip
    end = marks['11'] + coda_hold
    print(f'# coda: cut at {cut:.3f}s, skipped {skip:.3f}s of stitching; soft-fail at {marks["11"]:.3f}s, held {coda_hold}s', file=sys.stderr)
else:
    cut, skip = float('inf'), 0.0
    end = meta['end']
    marks['11'] = meta.get('softFailAt', end)
    print('# coda: no coda marks in capture, no cut', file=sys.stderr)
n = int(round(end * 30))
shutil.rmtree(seq, ignore_errors=True)
os.makedirs(seq)
for k in range(n):
    t = k / 30
    src_t = t if t < cut - 1e-6 else t + skip
    i = max(0, bisect.bisect_right(ts, src_t + 1e-6) - 1)
    src = os.path.join(raw, 'frames', frames[i]['file'])
    os.link(src, os.path.join(seq, f'{k:06d}.png'))
print(f'END={n / 30:.4f}')
print(f'NFRAMES={n}')
for b, t in marks.items():
    print(f'M{b}={t:.4f}')
PY
)"
echo "  ${NFRAMES} frames, ${END}s; beat 10 at ${M10}s, soft-fail at ${M11}s"

echo "▸ compose → $OUTFILE"
FILTER="[0:v]scale=${PHONE_W}:${PHONE_H}:flags=lanczos,setsar=1,format=rgb24[ph];"
FILTER+="color=c=0xFBF6EC:s=1920x1080:r=30:d=${END}[bg];"
FILTER+="[bg][ph]overlay=${PHONE_X}:${PHONE_Y}:eof_action=repeat[v0];"
prev="v0"
for b in 1 2 3 4 5 6 7 8 9 10 11; do
  start_var="M$b"; start="${!start_var}"
  if [[ $b -lt 11 ]]; then next_var="M$((b + 1))"; stop="${!next_var}"; else stop="$END"; fi
  [[ $b -eq 1 ]] && start=0
  [[ $b -eq 11 ]] && stop=99999
  FILTER+="[${prev}][$b:v]overlay=0:0:enable='gte(t,${start})*lt(t,${stop})'[v$b];"
  prev="v$b"
done
FILTER+="[${prev}]trim=duration=${END},format=yuv420p[vout]"

INPUTS=(-framerate 30 -i "$SEQ/%06d.png")
for b in 01 02 03 04 05 06 07 08 09 10 11; do
  INPUTS+=(-loop 1 -framerate 30 -i "$CARDS/beat-$b.png")
done

if [[ -f "$MUSIC" ]]; then
  # Track + one crossfaded repeat; music stops at beat 10 (or the end of the
  # looped track, whichever is first) with a 2.5 s fade-out finishing just
  # before that point.
  MDUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$MUSIC")
  LDUR=$(python3 -c "print(round(${LOOP_OUT} + (${MDUR} - ${LOOP_IN}) - ${LOOP_XF}, 3))")
  MSTOP=$(python3 -c "print(round(min(${M10} - 0.3, ${LDUR} - 0.05), 3))")
  FADE_ST=$(python3 -c "print(max(0, ${MSTOP} - 2.5))")
  echo "  music: $MUSIC (${MDUR}s looped to ${LDUR}s, gain $MUSIC_GAIN, faded out by ${MSTOP}s; beat 10 at ${M10}s)"
  INPUTS+=(-i "$MUSIC")
  FILTER+=";[12:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[ma][mb]"
  FILTER+=";[ma]atrim=0:${LOOP_OUT},asetpts=PTS-STARTPTS[m1]"
  FILTER+=";[mb]atrim=start=${LOOP_IN},asetpts=PTS-STARTPTS[m2]"
  FILTER+=";[m1][m2]acrossfade=d=${LOOP_XF}:c1=qsin:c2=qsin[mloop]"
  FILTER+=";[mloop]atrim=0:${MSTOP},asetpts=PTS-STARTPTS,volume=${MUSIC_GAIN},afade=t=in:st=0:d=1.0,afade=t=out:st=${FADE_ST}:d=2.5,apad,atrim=0:${END},aformat=sample_rates=48000:channel_layouts=stereo[aout]"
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
# Beat 10 (safety coda) must be silent.
CODA_MAX=$(ffmpeg -hide_banner -nostats -ss "$(python3 -c "print(${M10} + 0.1)")" -i "$OUTFILE" \
  -vn -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \(.*\) dB/\1/p')
echo "  beat 10 max volume ${CODA_MAX} dB"
python3 -c "import sys; sys.exit(0 if float('$CODA_MAX') <= -60 else 1)" || { echo "✗ beat 10 not silent" >&2; exit 1; }
