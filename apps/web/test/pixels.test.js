import { describe, expect, it } from "vitest";
import { cloud, ICONS, TAIL } from "../public/pixels.js";

const OUTLINE = "#1D2440";
/** Coloured pixels that touch the background or the edge of the drawing without an outline between. */
const gaps = (rows) => rows.flatMap((row, y) => row.flatMap((color, x) => color && color !== OUTLINE && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !rows[y + dy]?.[x + dx]) ? [`${x},${y}`] : []));

describe("interface drawings", () => {
  it("have even rows and a closed outline", () => {
    for (const [name, rows] of Object.entries(ICONS)) {
      expect(new Set(rows.map((row) => row.length)).size, name).toBe(1);
      expect(gaps(rows), name).toEqual([]);
    }
  });

  it("draw a closed speech cloud at any size, with its tail on the side of the speaker", () => {
    for (const tail of ["down", "left"]) for (let width = 30; width <= 120; width += 9) for (let height = 18; height <= 80; height += 7) {
      const rows = cloud(width, height, tail), size = `${tail} ${width}x${height}`;
      expect([rows[0].length, rows.length], size).toEqual(tail === "down" ? [width, height + TAIL] : [width + TAIL, height]);
      expect(gaps(rows), size).toEqual([]);
      const reached = tail === "down" ? rows.slice(height).some((row) => row.includes("#FFFFFF")) : rows.some((row) => row.slice(0, TAIL).includes("#FFFFFF"));
      expect(reached, size).toBe(true);
    }
  });
});
