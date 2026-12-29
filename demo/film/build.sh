#!/usr/bin/env bash
# Prepares the launch film's assets from the product itself, so the film always shows the real room and companion.
# Run `npm run demo` first. Then render it with HyperFrames: npx hyperframes render --variables '{"lang":"tr"}'
set -euo pipefail
cd "$(dirname "$0")"
web=../../apps/web/public
mkdir -p assets/fonts
cp ../../assets/brand/logo-stacked.svg assets/
cp "$web"/fonts/* assets/fonts/
# The drawings, with the product's own code.
cat > assets/entry.js <<'JS'
export * from "../../../apps/web/public/companion.js";
export { cloud } from "../../../apps/web/public/pixels.js";
export * from "../../../apps/web/public/scenery.js";
export { default as PARTS } from "../../../apps/web/public/parts.json";
JS
npx esbuild assets/entry.js --bundle --format=iife --global-name=Product --charset=utf8 --log-level=error --outfile=assets/product.js
rm assets/entry.js
# The room, an open book, and a change that waits, as they look in the demo.
node capture.mjs ../dist assets
# Music and effects are made by code: no recordings, so no licence to track.
node sound.mjs assets/sound.wav
