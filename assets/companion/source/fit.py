#!/usr/bin/env python3
"""Fit one head from a generated sheet onto the companion's 48 x 72 pixel grid.

    python3 -m pip install Pillow
    python3 assets/companion/source/fit.py sheet.png COLUMN ROW [LEFT TOP RIGHT BOTTOM] > draft.txt

The sheet is a 4 x 2 grid of identical heads on a plain background. The two eyes give the scale and the position
(give their outer box in sheet pixels when hair or glasses hide them from the search), every grid square takes the colour most of its pixels have, and colours snap to the shared palette. The
result is a draft: clean it by hand, then save it under assets/companion/parts.
"""
import sys
from collections import Counter
from PIL import Image

PALETTE = {
    "k": "1D2440", "h": "343A5E", "H": "525B8C", "s": "FFC79E", "p": "FF9AA0", "W": "FFFFFF", "r": "E8475B", "d": "B02A45",
    "y": "FFC73B", "Y": "E0A21F", "o": "F08A4B", "O": "CB6A30", "b": "3D6FD8", "B": "2B52A8", "t": "2E9E83", "T": "207562",
    "w": "B9794A", "v": "96582F", "u": "7A55B0", "U": "573A86",
}
RGB = {key: tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) for key, value in PALETTE.items()}
WIDTH, HEIGHT = 48, 72
EYE_LEFT, EYE_RIGHT, EYE_TOP, EYE_BOTTOM = 18, 30, 31, 36  # outer edges of both eyes on the grid


def nearest(pixel):
    red, green, blue = pixel
    if green > 150 and green > red * 1.5 and green > blue * 1.5:
        return "."
    return min(RGB, key=lambda key: sum((a - b) ** 2 for a, b in zip(RGB[key], pixel)))


def eyes(cell):
    """The two tall dark blocks that sit alone inside the skin."""
    w, h = cell.size
    px = cell.load()
    dark = lambda x, y: sum(px[x, y]) < 200
    seen, found = set(), []
    for y0 in range(0, h, 4):
        for x0 in range(0, w, 4):
            if (x0, y0) in seen or not dark(x0, y0):
                continue
            stack, box = [(x0, y0)], [x0, y0, x0, y0]
            seen.add((x0, y0))
            size = 0
            while stack:
                x, y = stack.pop()
                size += 1
                box = [min(box[0], x), min(box[1], y), max(box[2], x + 4), max(box[3], y + 4)]
                for nx, ny in ((x + 4, y), (x - 4, y), (x, y + 4), (x, y - 4)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and dark(nx, ny):
                        seen.add((nx, ny)); stack.append((nx, ny))
            bw, bh = box[2] - box[0], box[3] - box[1]
            if 1.4 < bh / bw < 3.2 and size * 16 > 0.8 * bw * bh and bh > h / 14:
                found.append(box)
    found.sort(key=lambda box: box[0])
    if len(found) != 2:
        raise SystemExit(f"expected two eyes, found {found}")
    return found


def fit(path, column, row, box=None):
    image = Image.open(path)
    if image.mode == "RGBA":
        solid = Image.new("RGB", image.size, (0, 255, 0))
        solid.paste(image, mask=image.getchannel("A").point(lambda a: 255 if a > 200 else 0))
        image = solid
    image = image.convert("RGB")
    w, h = image.width / 4, image.height / 2
    cell = image.crop((int(column * w), int(row * h), int((column + 1) * w), int((row + 1) * h)))
    if box:
        x0, y0, x1, y1 = (box[0] - int(column * w), box[1] - int(row * h), box[2] - int(column * w), box[3] - int(row * h))
        left, right = [x0, y0, x0, y1], [x1, y0, x1, y1]
    else:
        left, right = eyes(cell)
    sx = (right[2] - left[0]) / (EYE_RIGHT - EYE_LEFT)
    sy = (left[3] - left[1]) / (EYE_BOTTOM - EYE_TOP)
    ox, oy = left[0] - EYE_LEFT * sx, left[1] - EYE_TOP * sy
    px = cell.load()
    grid = []
    for y in range(HEIGHT):
        line = ""
        for x in range(WIDTH):
            votes = Counter()
            for j in range(1, 6):
                for i in range(1, 6):
                    cx, cy = int(ox + (x + i / 6) * sx), int(oy + (y + j / 6) * sy)
                    votes[nearest(px[cx, cy]) if 0 <= cx < cell.width and 0 <= cy < cell.height else "."] += 1
            line += votes.most_common(1)[0][0]
        grid.append(line)
    return grid


if __name__ == "__main__":
    print("\n".join(fit(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), [int(value) for value in sys.argv[4:8]])))
