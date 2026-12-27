import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { buildCompanion } from "../../../scripts/build-companion.mjs";
import { ANIMATIONS, CATEGORIES, COLORED, COLORS, compose, DEFAULT_LOOK, normalizeLook } from "../public/companion.js";

const packed = await readFile(new URL("../public/parts.json", import.meta.url), "utf8");
const catalog = JSON.parse(packed);
const ids = (category) => [...Object.keys(catalog.categories[category].parts), ...(catalog.categories[category].optional ? ["none"] : [])];
const frames = Object.values(ANIMATIONS).flat();
const OUTLINE = "#1D2440";

/** What is wrong with a drawing: a gap in the outline, a loose piece, or something cut off by the edge of the grid. */
function flaws(rows) {
  const found = [], seen = new Uint8Array(10000);
  let pieces = 0;
  for (let y = 0; y < catalog.height; y += 1) for (let x = 0; x < catalog.width; x += 1) {
    if (!rows[y][x]) continue;
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !rows[y + dy]?.[x + dx]);
    if (open && rows[y][x] !== OUTLINE) found.push(`open outline at ${x},${y}`);
    if (seen[y * 100 + x]) continue;
    pieces += 1;
    const queue = [[x, y]];
    seen[y * 100 + x] = 1;
    while (queue.length) {
      const [cx, cy] = queue.pop();
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const key = (cy + dy) * 100 + cx + dx;
        if (rows[cy + dy]?.[cx + dx] && !seen[key]) { seen[key] = 1; queue.push([cx + dx, cy + dy]); }
      }
    }
  }
  if (pieces !== 1) found.push(`${pieces} separate pieces`);
  if (rows[catalog.height - 1].every((color) => !color)) found.push("feet are off the ground");
  return found;
}

// Thousands of drawings are checked, which can take a while on a busy machine.
describe("companion drawings", { timeout: 60_000 }, () => {
  it("are packed from the current sources", async () => {
    expect(packed).toBe(await buildCompanion());
  });

  it("offer about forty parts in six categories, named in both languages", () => {
    expect(Object.keys(catalog.categories)).toEqual(CATEGORIES);
    const parts = CATEGORIES.flatMap((category) => Object.values(catalog.categories[category].parts));
    expect(parts.length).toBeGreaterThanOrEqual(40);
    for (const part of parts) expect(part.name.en && part.name.tr).toBeTruthy();
    for (const category of COLORED) for (const part of Object.values(catalog.categories[category].parts)) if (part.color) expect(COLORS).toHaveProperty(part.color);
  });

  // Head parts and body parts never overlap except at the neck, so each group is checked in full, in every frame.
  it("line up for every hair, hat, and face in every frame", () => {
    const wrong = {};
    for (const hair of ids("hair")) for (const headwear of ids("headwear")) for (const face of ids("face")) for (const frame of frames) {
      const problems = flaws(compose(catalog, { hair, headwear, face }, frame));
      if (problems.length) wrong[`${hair}+${headwear}+${face}`] ??= problems.slice(0, 3);
    }
    expect(wrong).toEqual({});
  });

  it("line up for every top, bottom, and accessory in every frame", () => {
    const wrong = {};
    for (const top of ids("top")) for (const bottom of ids("bottom")) for (const accessory of ids("accessory")) for (const frame of frames) {
      const problems = flaws(compose(catalog, { top, bottom, accessory }, frame));
      if (problems.length) wrong[`${top}+${bottom}+${accessory}`] ??= problems.slice(0, 3);
    }
    expect(wrong).toEqual({});
  });

  it("line up for long hair and wide accessories together", () => {
    const wrong = {};
    for (const hair of ids("hair")) for (const top of ids("top")) for (const accessory of ids("accessory")) {
      const problems = flaws(compose(catalog, { hair, top, accessory }, { head: 1, armLeft: 1 }));
      if (problems.length) wrong[`${hair}+${top}+${accessory}`] ??= problems.slice(0, 3);
    }
    expect(wrong).toEqual({});
  });
});

describe("saved looks", () => {
  it("fall back to the default for anything unknown", () => {
    expect(normalizeLook(catalog, { hair: "bob", hair_color: "__proto__", top: "none", accessory: "none", headwear: 7, skin: "constructor" }))
      .toEqual({ ...DEFAULT_LOOK, hair: "bob", accessory: "none" });
  });
});
