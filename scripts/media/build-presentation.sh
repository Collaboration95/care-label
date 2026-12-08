#!/usr/bin/env bash
# Builds media/care-label-presentation.mp4 (SHOTLIST (d)) end to end, re-runnable after a new deck/script export:
#   deck pages (pdftoppm, cached by PDF hash) -> voiceover (ElevenLabs, cached per block by text hash)
#   -> compose (slides + Stage clips + VO, loudnorm -16 LUFS) -> checks + a frame every 5 s.
# Usage: scripts/media/build-presentation.sh [--no-music] [--new-vo]
# Needs media/raw/stage-story.mp4 and stage-safety.mp4 from scripts/media/build-demo.sh (not re-captured here).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
RAW="media/raw"
OUT="media/care-label-presentation.mp4"
PAGES="${PAGES:-12}"   # talk pages; later pages are the appendix
COMPOSE_ARGS=(); VO_ARGS=()
for a in "$@"; do
  case "$a" in
    --no-music) COMPOSE_ARGS+=(--no-music) ;;
    --new-vo) VO_ARGS+=(--force) ;;
    *) echo "unknown arg: $a" >&2; exit 2 ;;
  esac
done

for f in media/deck.pdf pitch/script.txt "$RAW/stage-story.mp4" "$RAW/stage-safety.mp4"; do
  [[ -s "$f" ]] || { echo "build-presentation: missing $f" >&2; exit 1; }
done

node scripts/media/deck-pages.mjs --pages "$PAGES"
node scripts/media/vo.mjs "${VO_ARGS[@]+"${VO_ARGS[@]}"}"
BLOCKS=$(python3 -c "import json; print(len(json.load(open('$RAW/vo/manifest.json'))['blocks']))")
[[ "$BLOCKS" == "$PAGES" ]] || { echo "build-presentation: script has $BLOCKS slide blocks but deck talk pages = $PAGES" >&2; exit 1; }
node scripts/media/compose-presentation.mjs "${COMPOSE_ARGS[@]+"${COMPOSE_ARGS[@]}"}"

# Checks.
dur() { ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$1"; }
vprop() { ffprobe -v error -select_streams v:0 -show_entries "stream=$1" -of default=nw=1:nk=1 "$OUT"; }
OUT_DUR=$(dur "$OUT"); SIZE=$(stat -f %z "$OUT")
VW=$(vprop width); VH=$(vprop height); VR=$(vprop r_frame_rate); VPIX=$(vprop pix_fmt); VC=$(vprop codec_name)
AC=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of default=nw=1:nk=1 "$OUT")
echo "build-presentation: $OUT  ${OUT_DUR}s  $(python3 -c "print(f'{$SIZE/1048576:.1f}')") MB  ${VW}x${VH} ${VR} ${VPIX} ${VC}/${AC}"
[[ "$VW" == 1920 && "$VH" == 1080 && "$VR" == 30/1 && "$VPIX" == yuv420p && "$VC" == h264 && "$AC" == aac ]] \
  || { echo "build-presentation: wrong format" >&2; exit 1; }
(( SIZE <= 50 * 1024 * 1024 )) || { echo "build-presentation: over 50 MB" >&2; exit 1; }
python3 -c "import sys; sys.exit(0 if $OUT_DUR <= 300 else 1)" || { echo "build-presentation: longer than 5:00" >&2; exit 1; }

LOUD=$(ffmpeg -hide_banner -nostats -i "$OUT" -vn -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary:/,$p' \
  | awk '/I:/{i=$2} /Peak:/{p=$2} END{print i" LUFS integrated, true peak "p" dBFS"}')
echo "build-presentation: loudness $LOUD"

BLACK=$(ffmpeg -hide_banner -nostats -i "$OUT" -vf blackdetect=d=0.03:pix_th=0.08 -an -f null - 2>&1 | grep -c black_start || true)
echo "build-presentation: black segments: $BLACK"
[[ "$BLACK" == 0 ]] || { echo "build-presentation: black frames found" >&2; exit 1; }

rm -rf "$RAW/pres-frames"; mkdir -p "$RAW/pres-frames"
# Exact frames at t = 2.5 s, 7.5 s, ... (frame 75 + 150k at 30 fps).
ffmpeg -hide_banner -loglevel error -y -i "$OUT" -vf "select='gte(n,75)*not(mod(n-75,150))'" -fps_mode vfr "$RAW/pres-frames/t%03d.png"
echo "build-presentation: frames every 5 s (t = 2.5, 7.5, ...) in $RAW/pres-frames ($(ls "$RAW/pres-frames" | wc -l | tr -d ' ') files)"
echo "build-presentation: plan in $RAW/pres-plan.json"
