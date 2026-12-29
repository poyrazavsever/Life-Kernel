import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appLinks, breakable, stock, thickness } from "../public/library.js";
import { paper as paperSound } from "../public/sound.js";
import { armchair, board, COVERS, door, lamp, ORNAMENTS, palm, paper, PATTERNS, PICTURES, planks, post, rug, shadows, spine, windowView } from "../public/scenery.js";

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
    for (const [i, draw] of [palm, lamp, door, armchair, rug, board, planks, paper, () => post(10), () => shadows(80, 60, 3), ...ORNAMENTS, ...PICTURES].entries()) expect(even(typeof draw === "function" ? draw() : draw), `drawing ${i}`).toBe(true);
  });
});

describe("furniture", () => {
  it("reaches the edge of its drawing, so nothing floats above the floor or the shelf", () => {
    for (const draw of [palm, lamp, door, armchair, rug, ...ORNAMENTS, ...PICTURES]) {
      const rows = draw();
      for (const edge of [rows[0], rows.at(-1), rows.map((row) => row[0]), rows.map((row) => row.at(-1))]) expect(edge.some(Boolean), draw.name).toBe(true);
    }
  });

  it("draws the window at every hour in real colours", () => {
    for (const phase of ["day", "dawn", "dusk", "night"]) for (const way of [-1, 0, 0.5, 1, 2]) for (const color of windowView(phase, way).flat()) if (color) expect(color).toMatch(/^#[\dA-F]{6}$/i);
  });
});

describe("the sound of a page", () => {
  it("is heard, never clips, starts and ends in silence, and is more air than hiss", () => {
    const rate = 48_000;
    for (let turn = 0; turn < 5; turn += 1) {
      const data = paperSound(rate, 0.62, { rush: [0.7, 0.27], creases: 14, pat: 1.1 }), peak = data.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
      expect(peak).toBeGreaterThan(0.05);
      expect(peak).toBeLessThan(0.9);
      expect(Math.abs(data[0]) + Math.abs(data.at(-1))).toBeLessThan(0.01);
      // Changes from one sample to the next measure the hiss; for plain noise this ratio is about 1.4.
      const power = (values) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
      expect(power(data.slice(1).map((value, at) => value - data[at])) / power(data)).toBeLessThan(0.45);
    }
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
    for (const name of ["claude", "chatgpt", "codex"]) expect(contrast(color(name), "#FFFFFF"), name).toBeGreaterThanOrEqual(4.5);
  });
});
