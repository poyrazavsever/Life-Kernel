#!/usr/bin/env bash
# Prepares the launch film's assets from the product itself, so the film always shows the real companion and colours.
# Then render it with HyperFrames: npx hyperframes render --variables '{"lang":"tr"}'
set -euo pipefail
cd "$(dirname "$0")"
web=../../apps/web/public
mkdir -p assets/fonts
cp "$web/shelves.png" ../../assets/brand/logo-stacked.svg assets/
cp "$web"/fonts/* assets/fonts/
{ echo "window.PARTS = $(cat "$web/parts.json");"; echo "window.Companion = (() => {"; sed 's/^export //' "$web/companion.js"; echo "return { compose, paint, ANIMATIONS, DEFAULT_LOOK, HAIR_COLORS }; })();"; } > assets/companion.js
# The sound: a loop and a few effects made with earshot (no recordings, so no licence to track). Kept when it is there already.
if [ ! -f assets/sound.wav ] && command -v earshot >/dev/null; then
  snd=$(mktemp -d); trap 'rm -rf "$snd"' EXIT
  earshot make "a playful pizzicato music loop" -o "$snd/music.wav" >/dev/null
  earshot make "a soft pop" -o "$snd/pop.wav" >/dev/null
  earshot make "a book placed on a wooden shelf" -o "$snd/book.wav" >/dev/null
  earshot make "a soft page turn" -o "$snd/page.wav" >/dev/null
  earshot make "a soft mouse click" -o "$snd/click.wav" >/dev/null
  # sound, second, volume
  cues="pop 0.80 0.35;pop 1.55 0.35;pop 2.30 0.35;book 4.45 0.7;book 4.60 0.6;book 4.75 0.7;book 4.90 0.6;book 5.60 0.6;book 5.76 0.5;book 5.92 0.6;book 6.08 0.5;book 6.24 0.6;book 6.40 0.5;book 9.0 0.8;pop 10.6 0.3;pop 11.2 0.3;pop 11.8 0.3;pop 12.4 0.3;pop 13.0 0.3;pop 14.95 0.35;pop 16.95 0.35;pop 19.05 0.35;book 23.76 0.9;page 23.8 0.7;click 28.0 0.9;book 29.88 0.9"
  inputs=(-stream_loop 3 -i "$snd/music.wav"); graph="[0:a]atrim=0:34,volume=0.55,afade=t=in:st=0:d=0.3,afade=t=out:st=31.8:d=2.2[m];"; mix="[m]"; n=0
  IFS=';' read -ra list <<< "$cues"
  for cue in "${list[@]}"; do read -r name at level <<< "$cue"; n=$((n + 1)); inputs+=(-i "$snd/$name.wav"); graph+="[$n:a]volume=$level,adelay=$(awk "BEGIN{printf \"%d\", $at * 1000}"):all=1[s$n];"; mix+="[s$n]"; done
  ffmpeg -v error -y "${inputs[@]}" -filter_complex "$graph${mix}amix=inputs=$((n + 1)):normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[out]" -map "[out]" -t 34 assets/sound.wav
fi
