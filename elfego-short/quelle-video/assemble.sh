#!/bin/bash
set -e
D=/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/vid/v2
cd $D
ffmpeg -y -loglevel error -framerate 24 -i frames/f%05d.jpg -i mix.wav \
  -vf "vignette=PI/5,subtitles=subs.ass,fade=t=in:st=0:d=0.3" \
  -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 44100 -shortest -movflags +faststart final.mp4
ls -la final.mp4
ffprobe -v error -show_entries format=duration -of default=nw=1 final.mp4
