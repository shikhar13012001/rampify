#!/usr/bin/env bash
# Builds public/demo/{punch,dunk,kick}.mp4 and their posters from stock footage.
# Sources, licence and what was changed: docs/gsc/DEMO_FOOTAGE.md.
#
# The stock files arrive already slowed down (shot at a high frame rate, delivered
# at 23.976 fps). Speeding them back up without dropping frames gives a clip that
# plays at about real speed and still has real frames to spend on slow motion.
#
# Usage: scripts/build-demo-clips.sh <folder with 40966.mp4 40969.mp4 44455.mp4 49634.mp4>
set -euo pipefail
in="${1:?folder with the downloaded originals}"
out="public/demo"
enc=(-an -c:v libx264 -preset slow -pix_fmt yuv420p -profile:v high -movflags +faststart)
sc="scale=960:540:flags=lanczos,setsar=1"

# Two shots from one bout, 5x: 23.976 -> 119.88 fps. Ends before the ring banner shows.
ffmpeg -v error -y -ss 2.0 -t 7.3 -i "$in/40966.mp4" -t 3.1 -i "$in/40969.mp4" -filter_complex \
  "[0:v]setpts=(PTS-STARTPTS)/5,$sc,fps=120000/1001[a];[1:v]setpts=(PTS-STARTPTS)/5,$sc,fps=120000/1001[b];[a][b]concat=n=2:v=1[v]" \
  -map "[v]" -r 120000/1001 "${enc[@]}" -crf 25 -g 60 "$out/punch.mp4"

# One take, 2.5x: 23.976 -> 59.94 fps.
ffmpeg -v error -y -ss 0.4 -i "$in/44455.mp4" -vf "setpts=(PTS-STARTPTS)/2.5,$sc" \
  -r 60000/1001 "${enc[@]}" -crf 25 -g 30 "$out/dunk.mp4"

# One take, 4x: 23.976 -> 95.9 fps. Reframed closer, midtones lifted.
ffmpeg -v error -y -ss 0.3 -t 5.4 -i "$in/49634.mp4" -vf \
  "setpts=(PTS-STARTPTS)/4,crop=1494:840:130:240,$sc,curves=all='0/0 0.04/0.01 0.3/0.48 1/1'" \
  -r 96000/1001 "${enc[@]}" -crf 22 -g 48 "$out/kick.mp4"

poster() { ffmpeg -v error -y -ss "$2" -i "$out/$1.mp4" -frames:v 1 -c:v libwebp -quality 78 "$out/$1.webp"; }
poster punch 1.60
poster dunk 1.87
poster kick 0.53

for c in punch dunk kick; do
  echo "$c $(ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,duration -of csv=p=0 "$out/$c.mp4") $(wc -c < "$out/$c.mp4")B poster $(wc -c < "$out/$c.webp")B"
done
