# Demo and launch film

Everything here is invented: Deniz, their notes, and their companion Mavi.

## Live demo

```bash
npm run build
npm run demo
```

`scripts/build-demo.mjs` creates a library from `content.mjs` with the real CLI and server code, records what the web app would be told before, during, and after a daily circle, and copies the web app into `dist/` with `demo.js`, which answers from those recordings. No AI is called and nothing a visitor types leaves the page. Serve `dist/` with any static file server; it also works below a path.

`.github/workflows/demo.yml` publishes it when GitHub Pages is on (Settings, Pages, Source: GitHub Actions).

## Film

34 seconds, English and Turkish, made with [HyperFrames](https://hyperframes.heygen.com). The companion is drawn by the product's own code.

```bash
demo/film/build.sh
npx hyperframes render demo/film --variables '{"lang":"tr"}' --output demo/film/renders/life-mentor-agent-tr.mp4
```

`build.sh` copies the fonts and drawings, and makes the sound when the `earshot` sound generator and `ffmpeg` are installed; without them, put your own `assets/sound.wav` there. Assets and renders stay out of Git.
