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

42 seconds, English and Turkish, made with [HyperFrames](https://hyperframes.heygen.com). The room, the book, and the change that waits are pictures of the demo; the companion and the furniture are drawn by the product's own code. The finished films are in `assets/video/`.

```bash
npm run build && npm run demo
demo/film/build.sh
npx hyperframes render demo/film --variables '{"lang":"tr"}' --output demo/film/renders/life-mentor-agent-tr.mp4
```

`build.sh` takes the pictures with an installed Chrome or Edge (`capture.mjs`; name another one with `CHROME=`) and makes the music and effects by code (`sound.mjs`). Its assets stay out of Git. When the room changes, run these again and replace the films in `assets/video/`.
