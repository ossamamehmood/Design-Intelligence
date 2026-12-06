#!/usr/bin/env bash
# Turns the master render in out/ into what the site and README use:
#   apps/studio/public/film/launch-film.mp4   web cut, small enough to stream
#   apps/studio/public/film/poster.jpg        the end card, shown before play
#   assets/di-film-highlight.webp             silent loop for the README
# Run it after `node render.mjs`. Needs ffmpeg with libx264 and libwebp.
set -euo pipefail
cd "$(dirname "$0")"
ROOT=..
FILM=$ROOT/apps/studio/public/film
mkdir -p "$FILM"

[ -f out/launch-film.mp4 ] || { echo "out/launch-film.mp4 is missing. Run: node render.mjs"; exit 1; }
[ -f out/poster.jpg ] || node render.mjs --poster

# Web cut: same picture and sound, compressed for the page.
ffmpeg -y -loglevel error -i out/launch-film.mp4 -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p \
  -movflags +faststart -c:a aac -b:a 128k "$FILM/launch-film.mp4"
cp out/poster.jpg "$FILM/poster.jpg"

# README highlight: one beat from each act, in order, ending on the end card. Times are seconds into the film;
# change them here if timeline.json moves the acts.
CUTS=("5.0 8.6" "10.3 12.6" "20.4 23.6" "28.6 31.8" "35.2 37.4" "41.0 44.6")
filters=""; labels=""
for i in "${!CUTS[@]}"; do
  read -r a b <<<"${CUTS[$i]}"
  filters+="[0:v]trim=start=$a:end=$b,setpts=PTS-STARTPTS,fps=14,scale=960:-2:flags=lanczos[v$i];"
  labels+="[v$i]"
done
ffmpeg -y -loglevel error -i out/launch-film.mp4 -filter_complex "${filters}${labels}concat=n=${#CUTS[@]}:v=1:a=0[out]" \
  -map "[out]" -c:v libwebp_anim -quality 60 -compression_level 6 -loop 0 -an "$ROOT/assets/di-film-highlight.webp"

ls -la "$FILM/launch-film.mp4" "$FILM/poster.jpg" "$ROOT/assets/di-film-highlight.webp"
echo "Film length: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$FILM/launch-film.mp4") s."
echo "If that changed, update FILM_SECONDS in apps/studio/components/landing/Film.tsx."
