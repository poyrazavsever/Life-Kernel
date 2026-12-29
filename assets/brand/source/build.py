#!/usr/bin/env python3
"""Build every Life Mentor Agent logo from the pixel sources in this folder.

    python3 -m pip install Pillow
    python3 assets/brand/source/build.py
"""
from pathlib import Path
from shutil import copyfile
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
WEB = OUT.parent.parent / "apps/web/public"
PALETTE = {
    "k": "#1D2440", "h": "#343A5E", "H": "#525B8C", "s": "#FFC79E", "p": "#FF9AA0", "W": "#FFFFFF",
    "r": "#E8475B", "d": "#B02A45", "y": "#FFC73B", "Y": "#E0A21F", "o": "#F08A4B", "O": "#CB6A30",
    "b": "#3D6FD8", "B": "#2B52A8", "t": "#2E9E83", "T": "#207562", "w": "#B9794A", "v": "#96582F",
    "c": "#CFE3FB", "g": "#F7FAFF", "X": "#000000",
}
SHADE = {"r": "d", "y": "Y", "o": "O", "b": "B", "t": "T"}
CORNER = [6, 4, 3, 2, 1, 1]  # stepped inset of a rounded pixel corner


def load(name):
    return [list(row) for row in (HERE / name).read_text().split("\n") if row]


def blank(w, h, fill="."):
    return [[fill] * w for _ in range(h)]


def paste(dst, src, x0, y0, scale=1):
    for y, row in enumerate(src):
        for x, c in enumerate(row):
            if c != ".":
                for dy in range(scale):
                    for dx in range(scale):
                        dst[y0 + y * scale + dy][x0 + x * scale + dx] = c
    return dst


# (colour, width, height, label rows counted from the top) for each shelf, left to right.
SHELVES = [
    (10, 0, [("b", 4, 9, (2,)), ("r", 4, 8, ()), ("t", 3, 9, ()), ("o", 5, 7, (2,))]),
    (10, 32, [("t", 4, 8, (2,)), ("y", 4, 9, ()), ("b", 3, 7, ()), ("r", 5, 9, (2, 4))]),
    (27, 0, [("y", 4, 10, (2, 4)), ("t", 4, 12, ()), ("r", 4, 9, ())]),
    (27, 36, [("o", 3, 9, ()), ("b", 4, 12, (3,)), ("t", 5, 10, ())]),
    (44, 0, [("t", 4, 11, (3,)), ("o", 4, 9, ()), ("b", 5, 12, ())]),
    (44, 35, [("b", 4, 10, ()), ("t", 4, 12, (2, 4)), ("y", 5, 9, ())]),
]


def shelve(g, base, x, books):
    """Stand books on the shelf below row `base`, from column x on; whatever falls outside the grid is left out."""
    for colour, width, height, labels in books:
        for y in range(base - height + 1, base + 1):
            for i in range(width):
                if 0 <= y < len(g) and 0 <= x + i < len(g[0]):
                    label = y - (base - height + 1) in labels and 0 < i < width - 1
                    g[y][x + i] = ("W" if colour == "y" else "y") if label else SHADE[colour] if i == width - 1 else colour
        x += width


def planks(g, tops):
    for top in tops:
        for y, c in ((top, "w"), (top + 1, "w"), (top + 2, "v")):
            if 0 <= y < len(g):
                g[y] = [c] * len(g[0])


def library():
    g = blank(48, 48, "c")
    for base, x, books in SHELVES:
        shelve(g, base, x, books)
    planks(g, (11, 28, 45))
    return g


def wall(w, h, floor):
    """Full shelves of any size; `floor` is the row of the lowest plank."""
    g = blank(w, h, "c")
    for n, top in enumerate(range(floor, -17, -17)):
        # The same six groups in another order on every shelf, so that no two shelves look alike.
        groups = [SHELVES[(i * 5 + n * 2) % 6][2] for i in range(6)]
        x = -3 * n
        while x < w:
            for books in groups:
                shelve(g, top - 1, x, books)
                x += sum(book[1] for book in books) + (3 if len(books) == 4 else 0)
    planks(g, range(floor, -17, -17))
    return g


def app_tile(character):
    """The icon with room to spare, for systems that cut their own shape out of it (circle, squircle)."""
    return paste(wall(64, 64, 61), character, 8, 16)


def social(character):
    """The picture a link to the project shows: the character beside the name, on a grid of 320 x 160."""
    g = blank(320, 160)
    paste(g, wall(160, 80, 77), 0, 0, 2)
    paste(g, character, 10, 64, 2)
    for y in range(26, 134):
        for x in range(112, 308):
            g[y][x] = "k" if x in (112, 113, 306, 307) or y in (26, 27, 132, 133) else "g"
    paste(g, text("Life Mentor Agent", "k"), 122, 44)
    return paste(g, lines(["Remembers", "your life"], "r"), 122, 74)


def rounded(g, border="k"):
    """Cut stepped corners and draw a one-pixel outline just inside the edge."""
    n = len(g)
    inset = lambda y: CORNER[min(y, n - 1 - y)] if min(y, n - 1 - y) < len(CORNER) else 0
    inside = lambda x, y: 0 <= y < n and inset(y) <= x < n - inset(y)
    out = blank(n, n)
    for y in range(n):
        for x in range(n):
            if inside(x, y):
                edge = not all(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                out[y][x] = border if edge and border else g[y][x]
    return out


def one_colour(character, ink):
    """The icon in a single colour: ink for lines and hair, everything else left open."""
    n = 48
    base = blank(n, n)
    for top in (11, 28, 45):
        for x in range(n):
            base[top][x] = base[top + 1][x] = ink
    for base_row, x, books in SHELVES:
        for i, (_, width, height, _) in enumerate(books):
            top = base_row - height + 1
            for y in range(top, base_row + 1):
                for dx in range(width + 1):
                    if x + dx < n and (y == top or dx in (0, width) or i % 2 == 1):
                        base[y][x + dx] = ink
            x += width
    solid = [["." if c == "." else (ink if c in "khHd" else "#") for c in row] for row in character]
    for y in range(n):          # a clear gap keeps the head apart from the books
        for x in range(n):
            if any(0 <= y + dy < n and 0 <= x + dx < n and solid[y + dy][x + dx] != "." for dy in (-1, 0, 1) for dx in (-1, 0, 1)):
                base[y][x] = "."
            if solid[y][x] == ink:
                base[y][x] = ink
    return rounded(base, ink)


def reverse(g, paper="W"):
    """One colour for dark backgrounds: the tile is solid and the lines are cut out of it."""
    tile = rounded(blank(48, 48, paper), None)
    return [[tile[y][x] if g[y][x] == "." else "." for x in range(48)] for y in range(48)]


FONT_SIZE = 27  # Jersey 15 lands exactly on the pixel grid at this size.


def text(line, colour):
    font = ImageFont.truetype(str(HERE / "Jersey15-Regular.ttf"), FONT_SIZE)
    im = Image.new("L", (400, 60))
    ImageDraw.Draw(im).text((4, 8), line, 255, font=font)
    im = im.crop(im.getbbox())
    return [[colour if im.getpixel((x, y)) > 127 else "." for x in range(im.width)] for y in range(im.height)]


def lines(rows, colour, gap=5, centre=False):
    parts = [text(row, colour) for row in rows]
    width = max(len(p[0]) for p in parts)
    g = blank(width, sum(map(len, parts)) + gap * (len(parts) - 1))
    y = 0
    for p in parts:
        paste(g, p, (width - len(p[0])) // 2 if centre else 0, y)
        y += len(p) + gap
    return g


def horizontal(icon, word, gap=12):
    g = blank(48 + gap + len(word[0]), 48)
    paste(g, icon, 0, 0)
    return paste(g, word, 48 + gap, (48 - len(word)) // 2)


def stacked(icon, word, gap=9, scale=2):
    size = 48 * scale
    w = max(size, len(word[0]))
    g = blank(w, size + gap + len(word))
    paste(g, icon, (w - size) // 2, 0, scale)
    return paste(g, word, (w - len(word[0])) // 2, size + gap)


def svg(g, title="Life Mentor Agent"):
    paths = {}
    for y, row in enumerate(g):
        x = 0
        while x < len(row):
            c, start = row[x], x
            while x < len(row) and row[x] == c:
                x += 1
            if c != ".":
                paths.setdefault(c, []).append(f"M{start} {y}h{x - start}v1h-{x - start}z")
    body = "".join(f'<path fill="{PALETTE[c]}" d="{"".join(d)}"/>' for c, d in paths.items())
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {len(g[0])} {len(g)}" shape-rendering="crispEdges" role="img" aria-label="{title}"><title>{title}</title>{body}</svg>\n'


def png(g, scale):
    im = Image.new("RGBA", (len(g[0]), len(g)))
    im.putdata([(0, 0, 0, 0) if c == "." else tuple(int(PALETTE[c][i:i + 2], 16) for i in (1, 3, 5)) + (255,) for row in g for c in row])
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def save(name, g, scale):
    (OUT / f"{name}.svg").write_text(svg(g), encoding="utf8", newline="\n")
    png(g, scale).save(OUT / f"{name}.png", optimize=True)


def main():
    character = load("character-48.txt")
    square = paste(library(), character, 0, 0)
    icon = rounded(square)
    small = [row[8:40] for row in square[1:33]]
    tiny = paste(blank(16, 16, "c"), load("icon-16.txt"), 0, 0)
    black = one_colour(character, "X")
    white = reverse(black)

    save("character", character, 20)
    save("icon", icon, 20)
    save("icon-square", square, 20)
    save("icon-black", black, 20)
    save("icon-white", white, 20)
    save("icon-32", small, 1)
    save("icon-16", tiny, 1)
    png(small, 1).save(OUT / "favicon.ico", sizes=[(32, 32), (16, 16)], append_images=[png(tiny, 1)])

    # Sizes that phones, browsers, and link previews ask for, each a whole number of screen pixels per drawn pixel.
    app = app_tile(character)
    png(app, 8).save(OUT / "app-maskable-512.png", optimize=True)
    png([row[2:62] for row in app[4:64]], 3).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
    png(icon, 4).save(OUT / "app-192.png", optimize=True)
    png(icon, 12).save(OUT / "app-576.png", optimize=True)
    png(social(character), 4).convert("RGB").save(OUT / "social.png", optimize=True)

    for name in ("favicon.ico", "app-192.png", "app-576.png", "app-maskable-512.png", "apple-touch-icon.png"):
        copyfile(OUT / name, WEB / name)

    full, two = ["Life Mentor Agent"], ["Life", "Mentor Agent"]
    for suffix, mark, colour in (("", icon, "k"), ("-on-dark", icon, "g"), ("-black", black, "X"), ("-white", white, "W")):
        save(f"logo-horizontal{suffix}", horizontal(mark, lines(full, colour)), 8)
        save(f"logo-compact{suffix}", horizontal(mark, lines(two, colour)), 8)
        save(f"logo-stacked{suffix}", stacked(mark, lines(full, colour, centre=True)), 8)
        save(f"wordmark{suffix}", lines(full, colour), 8)


if __name__ == "__main__":
    main()
