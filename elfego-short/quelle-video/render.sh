#!/bin/bash
set -e
D=/tmp/claude-0/-home-user-Unternehm-/36f228d7-2795-5eef-8ef3-afa4ba783d82/scratchpad/vid/am_michael
IMG=/home/user/Unternehm-/elfego-short
durs=$(python3 -I -c "import json;print(' '.join(str(x) for x in json.load(open('$D/timeline.json'))['durs']))")
i=1; : > $D/list.txt
for d in $durs; do
  fr=$(python3 -I -c "print(int(round($d*30)))")
  dir=$(( i % 2 == 0 ? -1 : 1 ))
  zoomexpr="1+0.10*on/$fr"
  [ $i -eq 3 ] && zoomexpr="1.04+0.10*on/$fr"
  [ $i -eq 6 ] && zoomexpr="1.16-0.10*on/$fr"
  ffmpeg -y -loglevel error -loop 1 -i $IMG/clip$i.png -vf "scale=1620:2880,zoompan=z='$zoomexpr':x='(iw-iw/zoom)/2+$dir*iw*0.02*(on/$fr-0.5)*2':y='(ih-ih/zoom)/2':d=$fr:s=1080x1920:fps=30,format=yuv420p" -frames:v $fr -c:v libx264 -preset veryfast -crf 17 $D/seg$i.mp4
  echo "file seg$i.mp4" >> $D/list.txt; echo "seg $i done"; i=$((i+1))
done
ffmpeg -y -loglevel error -f concat -safe 0 -i $D/list.txt -c copy $D/silent.mp4
cd $D && ffmpeg -y -loglevel error -i silent.mp4 -i mix.wav -vf "subtitles=subs.ass,fade=t=in:st=0:d=0.4" -c:v libx264 -preset medium -crf 18 -c:a aac -b:a 192k -ar 44100 -shortest -movflags +faststart final.mp4
ls -la final.mp4
