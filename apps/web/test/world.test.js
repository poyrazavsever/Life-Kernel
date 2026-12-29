import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appLinks, breakable, stock, thickness } from "../public/library.js";
import { armchair, board, COVERS, door, lamp, ORNAMENTS, palm, paper, PATTERNS, PICTURES, planks, post, shadows, spine } from "../public/scenery.js";

const channel = (value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const brightness = (hex) => [1, 3, 5].reduce((sum, at, i) => sum + [0.2126, 0.7152, 0.0722][i] * channel(parseInt(hex.slice(at, at + 2), 16) / 255), 0);
const contrast = (a, b) => { const [high, low] = [brightness(a), brightness(b)].sort((x, y) => y - x); return (high + 0.05) / (low + 0.05); };
const even = (rows) => new Set(rows.map((row) => row.length)).size === 1;
const item = (length, title = "Run") => ({ kind: "book", key: `${title}-${length}`, book: { title, length } });

describe("books on the shelf", () => {
  it("are thicker the more is written in them, within limits", () => {
    const widths = [0, 1000, 5000, 20_000, 1_000_000].map((length) => thickness(item(length)));
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect([widths[0], widths.at(-1)]).toEqual([30, 64]);
    expect(thickness({ kind: "volume", days: [{ length: 10 }] })).toBeGreaterThanOrEqual(40);
    expect(thickness(item(0, "A title that needs two lines"))).toBeGreaterThan(thickness(item(0)));
  });

  it("fill bays board by board, in order, without one sticking out", () => {
    for (const count of [1, 7, 40, 200]) {
      const items = Array.from({ length: count }, (_, i) => item(i * 137, `Book ${i}`)), bays = stock(items, { rows: 4, width: 336 });
      expect(bays.every((bay) => bay.length === 4)).toBe(true);
      expect(bays.flat(2)).toEqual(items);
      for (const shelf of bays.flat()) expect(shelf.reduce((sum, book) => sum + thickness(book) + 2, 0)).toBeLessThanOrEqual(336);
    }
    expect(stock([], { rows: 3, width: 300 })).toEqual([[[], [], []]]);
  });

  it("break a long Turkish word between syllables", () => {
    expect(breakable("Değerlendirmeler").split("\u00AD")).toEqual(["De", "ğer", "len", "dir", "me", "ler"]);
    expect(breakable("Yakın plan")).toBe("Yakın plan");
  });

  it("have a title that can be read on every leather", () => {
    for (const [name, [main, , , , title]] of Object.entries(COVERS)) expect(contrast(main, title), name).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the drawings of the room", () => {
  it("fill the size they are asked for", () => {
    for (const color of Object.keys(COVERS)) for (let pattern = 0; pattern < PATTERNS; pattern += 1) for (const width of [15, 21, 32]) {
      const rows = spine({ width, height: 60, color, pattern, volume: pattern === 0 });
      expect([rows.length, rows[0].length, even(rows)]).toEqual([60, width, true]);
    }
    for (const [i, draw] of [palm, lamp, door, armchair, board, planks, paper, () => post(10), () => shadows(80, 60, 3), ...ORNAMENTS, ...PICTURES].entries()) expect(even(typeof draw === "function" ? draw() : draw), `drawing ${i}`).toBe(true);
  });
});

describe("going on in another app", () => {
  it("carries the whole first message, whatever is in it", () => {
    const prompt = "Kur & başlat? #1 100%";
    for (const { href } of appLinks(prompt)) expect([...new URL(href).searchParams.values()]).toEqual([prompt]);
  });

  it("writes a name that can be read on the brand's colour", () => {
    const css = readFileSync(new URL("../public/room.css", import.meta.url), "utf8");
    const color = (name) => new RegExp(`\\.brand\\.${name} \\{ --main: (#\\w{6})`).exec(css)[1];
    expect(contrast(color("claude"), "#1F1108")).toBeGreaterThanOrEqual(4.5);
    for (const name of ["chatgpt", "codex"]) expect(contrast(color(name), "#FFFFFF"), name).toBeGreaterThanOrEqual(4.5);
  });
});
