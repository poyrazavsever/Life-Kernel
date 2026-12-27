# Companion drawings

Each file in `parts/` is one part of the companion, one letter per pixel, on a grid 48 pixels wide and 72 high. The [brand guide](../../docs/brand.md) has the style rules.

```text
en: Knit sweater      name shown in English
tr: Örgü kazak        name shown in Turkish
color: yellow         the colour it comes in; leave out if it has only fixed colours
y: 42                 the row its first line sits on

...............kkk...
```

`.` is empty. `r` and `d` are the part's own colour and its shade, `h` and `H` hair, `s` and `p` skin and blush, `k` the outline. The other letters are fixed colours, listed in `apps/web/public/companion.js`.

Optional lines: `clip` (a hat hides hair above this row), `lift` (where a skirt's legs start to move), `behind` (a second drawing behind the body), and `layer: front`.

## Add or change a part

1. Edit or add a file in `parts/<category>/`. Draw on the same body: shoulders start at row 42, the waist is row 57, and feet end at row 71.
2. Pack the drawings: `node scripts/build-companion.mjs`
3. Check that everything still lines up: `npm test -w apps/web`. It dresses the companion in every combination of head parts and of body parts, in every frame, and names any spot with an open outline or a loose piece.

`source/fit.py` turns a generated sheet of heads into a draft on this grid. The hair and most hats began that way and were then cleaned; the body, clothes, and accessories were drawn on the grid from generated references.
