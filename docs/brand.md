# Mentor Agent brand

> This guide describes the current release. See the [next interface direction and reference image](../.omd-brain/tasarim/arayuz.md) for the proposed redesign.

A small pixel companion in front of a wall of books: someone who knows your library and helps you use it. The look is warm, bright, and a little playful, while the words stay plain.

<p align="center"><img src="../assets/brand/icon.svg" width="192" alt="Mentor Agent icon"></p>

## Name

- **Mentor Agent** in text. Do not shorten it to initials.
- `mentor-agent` for the command.
- `life-mentor` stays in file names, services, and variables (`LIFE_MENTOR_`), so nothing on an existing install has to move.

## Icon and character

They are two different things. The **icon** is the default character in front of the library, inside a square tile, and stands for the product. The **character** on its own stands for the companion, which each person dresses differently; use it inside the product, not as a logo.

## Assets

The files are in [`assets/brand`](../assets/brand). Drawings come as SVG and PNG; icons for one fixed size only as PNG.

| File | Use |
| --- | --- |
| `icon` | Default icon with rounded corners |
| `icon-square` | Full-bleed square, for stores and systems that round the corners themselves |
| `icon-32`, `icon-16`, `favicon.ico` | Separate drawings for small sizes |
| `app-192.png`, `app-576.png`, `app-maskable-512.png`, `apple-touch-icon.png` | The icon on a phone's home screen or a computer's app list |
| `social.png` | The picture a link shows (1280 × 640); also for GitHub's Settings, General, Social preview |
| `icon-black`, `icon-white` | One colour, for print, engraving, and strong backgrounds |
| `logo-horizontal` | Icon with the name on the right; the default logo |
| `logo-compact` | Icon with the name on two lines |
| `logo-stacked` | Icon above the name |
| `wordmark` | Name only |
| `character` | The default character without a background |

Each logo and the wordmark also come as `-on-dark` (colour, for dark backgrounds), `-black`, and `-white`.

## Palette

| Name | Hex | Role |
| --- | --- | --- |
| Page | `#F7FAFF` | Main background |
| Ink | `#1D2440` | Text, outlines, dark background |
| Sky | `#CFE3FB` | Panels and quiet areas |
| Coral | `#E8475B` | Main accent and primary buttons |
| Deep coral | `#B02A45` | Lower edge of buttons, pressed state |
| Bookmark | `#FFC73B` | Highlights |
| Wood | `#B9794A` | Shelves |

Book colours: blue `#3D6FD8`, green `#2E9E83`, orange `#F08A4B`, coral, and bookmark yellow.

White text on Coral is for large or bold text only. Use Ink for body text, also on Sky and Bookmark.

## Type

- [Jersey 15](https://fonts.google.com/specimen/Jersey+15) for the name, headings, and buttons. It is a pixel face, so keep it at 20 px or larger.
- [Figtree](https://fonts.google.com/specimen/Figtree) for everything people read.

Both cover Turkish and are under the SIL Open Font License.

## Pixel rules

- The icon and character are drawn on a 48 × 48 grid. Scale them by whole numbers where you can, and never smooth them (`image-rendering: pixelated`).
- The full companion is drawn on a 48 × 72 grid in the same style. Its parts are in [`assets/companion`](../assets/companion/README.md).
- Outlines are one pixel of Ink. No gradients, blur, or soft shadows.
- Buttons are chunky: an Ink outline, stepped corners, and a darker lower edge that disappears when pressed.
- Below 48 px use `icon-32` or `icon-16`, not a shrunken `icon`.

## Using the logo

- Leave clear space of at least one eighth of the icon's width on every side.
- Do not redraw, stretch, rotate, recolour, or add effects.
- The one-colour icons lose their books at small sizes; use them at 64 px or larger.

## Changing it

The drawings are plain text, one letter per pixel, in [`assets/brand/source`](../assets/brand/source). Edit them and rebuild every file:

```bash
python3 -m pip install Pillow
python3 assets/brand/source/build.py
```

It also puts the icons the web app uses into `apps/web/public`.
