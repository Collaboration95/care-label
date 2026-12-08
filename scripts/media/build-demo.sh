#!/usr/bin/env bash
# Builds media/care-label-demo.mp4 (SHOTLIST (a)) end to end:
#   music (ElevenLabs, cached) -> cards -> Stage capture -> compose -> checks + 1 fps frames.
# Usage: scripts/media/build-demo.sh [--skip-capture] [--new-music]
#   STAGE_URL=http://localhost:8787 (default) must already be serving the production build.
# Edit rules: hard cuts only, no scale/crop/zoom/pan filters. Music silent through the safety beat.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
RAW="media/raw"
OUT="media/care-label-demo.mp4"
STAGE_URL="${STAGE_URL:-http://localhost:8787}"
SKIP_CAPTURE=0
MUSIC_ARGS=()
for a in "$@"; do
  case "$a" in
    --skip-capture) SKIP_CAPTURE=1 ;;
    --new-music) MUSIC_ARGS+=(--force) ;;
    *) echo "unknown arg: $a" >&2; exit 2 ;;
  esac
done
mkdir -p "$RAW"

dur() { ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$1"; }

# 0. Server must be up (we never start one here).
if ! curl -fsS -o /dev/null "$STAGE_URL/?stage=1"; then
  echo "build-demo: Stage not reachable at $STAGE_URL; start the production build first." >&2
  exit 1
fi

# 1. Music (reuses media/raw/music.mp3 unless --new-music).
node scripts/media/music.mjs "${MUSIC_ARGS[@]+"${MUSIC_ARGS[@]}"}"

# 2. Cards.
node scripts/media/cards.mjs

# 3. Stage capture -> stage-story.mp4, stage-safety.mp4.
if [[ $SKIP_CAPTURE -eq 0 ]]; then
  STAGE_URL="$STAGE_URL" node scripts/media/capture-stage.mjs --url "$STAGE_URL"
fi

C1="$RAW/card-title.mp4"; S2="$RAW/stage-story.mp4"; C3="$RAW/card-heavy.mp4"
S4="$RAW/stage-safety.mp4"; C5="$RAW/card-end.mp4"; MUSIC="$RAW/music.mp3"
for f in "$C1" "$S2" "$C3" "$S4" "$C5" "$MUSIC"; do [[ -s "$f" ]] || { echo "missing $f" >&2; exit 1; }; done

D1=$(dur "$C1"); D2=$(dur "$S2"); D3=$(dur "$C3"); D4=$(dur "$S4"); D5=$(dur "$C5")
read -r B E TOTAL < <(python3 -c "
d=[$D1,$D2,$D3,$D4,$D5]
B=d[0]+d[1]+d[2]          # safety beat starts here: music must be gone
E=B+d[3]                  # end card starts here
print(f'{B:.3f} {E:.3f} {E+d[4]:.3f}')")
echo "build-demo: shots ${D1}s / ${D2}s / ${D3}s / ${D4}s / ${D5}s -> total ${TOTAL}s (safety ${B}-${E})"

# 4. Music level: measure integrated loudness once, apply a plain gain to about -18 LUFS (true peak <= -1.5 dBTP).
GAIN=$(ffmpeg -hide_banner -nostats -i "$MUSIC" -af loudnorm=I=-18:TP=-1.5:print_format=json -f null - 2>&1 \
  | python3 -c "
import json,sys,re
t=sys.stdin.read(); j=json.loads(t[t.rindex('{'):t.rindex('}')+1])
I=float(j['input_i']); tp=float(j['input_tp'])
g=min(-18-I, -1.5-tp)
print(f'{g:.2f}')")
echo "build-demo: music gain ${GAIN} dB"

# Audio: part A = track[0,B] with a 2.5 s fade-out ending exactly at B (over the heavy card);
# silence through the safety beat; part B = track[B, B+D5] soft in (1 s), fade out (1.5 s) on the end card.
FADE_OUT_ST=$(python3 -c "print(f'{$B-2.5:.3f}')")
END_FADE_ST=$(python3 -c "print(f'{$D5-1.5:.3f}')")
SIL=$(python3 -c "print(f'{$D4:.3f}')")
END_B=$(python3 -c "print(f'{$B+$D5:.3f}')")

# 5. Compose. Hard cuts via concat; the only video filters are setsar/format (no geometry changes).
ffmpeg -hide_banner -loglevel error -y \
  -i "$C1" -i "$S2" -i "$C3" -i "$S4" -i "$C5" -i "$MUSIC" \
  -filter_complex "\
[0:v]setsar=1,format=yuv420p[v0];[1:v]setsar=1,format=yuv420p[v1];[2:v]setsar=1,format=yuv420p[v2];\
[3:v]setsar=1,format=yuv420p[v3];[4:v]setsar=1,format=yuv420p[v4];\
[v0][v1][v2][v3][v4]concat=n=5:v=1:a=0[v];\
[5:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${GAIN}dB,asplit=2[ma][mb];\
[ma]atrim=0:${B},asetpts=PTS-STARTPTS,afade=t=out:st=${FADE_OUT_ST}:d=2.5[a1];\
anullsrc=r=48000:cl=stereo,atrim=0:${SIL},aformat=sample_fmts=fltp[a2];\
[mb]atrim=${B}:${END_B},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=1,afade=t=out:st=${END_FADE_ST}:d=1.5[a3];\
[a1][a2][a3]concat=n=3:v=0:a=1[a]" \
  -map "[v]" -map "[a]" \
  -c:v libx264 -preset slow -crf 18 -profile:v high -pix_fmt yuv420p -r 30 -g 60 \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -movflags +faststart -t "$TOTAL" "$OUT"

# 6. Checks.
OUT_DUR=$(dur "$OUT")
SIZE=$(stat -f %z "$OUT")
vprop() { ffprobe -v error -select_streams v:0 -show_entries "stream=$1" -of default=nw=1:nk=1 "$OUT"; }
VW=$(vprop width); VH=$(vprop height); VR=$(vprop r_frame_rate); VPIX=$(vprop pix_fmt)
echo "build-demo: $OUT  ${OUT_DUR}s  $(python3 -c "print(f'{$SIZE/1048576:.1f}')") MB  ${VW}x${VH} ${VR} ${VPIX}"
[[ "$VW" == 1920 && "$VH" == 1080 && "$VR" == 30/1 && "$VPIX" == yuv420p ]] || { echo "build-demo: wrong video format" >&2; exit 1; }
(( SIZE <= 50 * 1024 * 1024 )) || { echo "build-demo: over 50 MB" >&2; exit 1; }
# Safety beat must be silent (allow AAC edge bleed of a few ms at the cut).
SAFE_MAX=$(ffmpeg -hide_banner -nostats -ss "$(python3 -c "print($B+0.1)")" -t "$(python3 -c "print($D4-0.2)")" -i "$OUT" \
  -vn -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \(.*\) dB/\1/p')
echo "build-demo: safety beat max volume ${SAFE_MAX} dB"
python3 -c "import sys; sys.exit(0 if float('$SAFE_MAX') <= -60 else 1)" || { echo "build-demo: safety beat not silent" >&2; exit 1; }

rm -rf "$RAW/demo-frames"; mkdir -p "$RAW/demo-frames"
ffmpeg -hide_banner -loglevel error -y -i "$OUT" -vf fps=1 "$RAW/demo-frames/t%03d.png"
echo "build-demo: 1 fps frames in $RAW/demo-frames ($(ls "$RAW/demo-frames" | wc -l | tr -d ' ') files)"
