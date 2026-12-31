import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dressed, normalizeLook, OUTFITS } from "../public/companion.js";

const catalog = JSON.parse(readFileSync(new URL("../public/parts.json", import.meta.url), "utf8"));

describe("mentorship rooms", () => {
  it("dress the companion only in parts that are drawn, and leave its skin and hair alone", () => {
    const own = normalizeLook(catalog, { skin: "deep", hair: "afro", hair_color: "silver" });
    for (const outfit of Object.keys(OUTFITS)) {
      const look = dressed(own, outfit);
      expect(normalizeLook(catalog, look), outfit).toEqual(look);
      expect(look).toMatchObject({ skin: "deep", hair: "afro", hair_color: "silver" });
    }
    expect(dressed(own, "own")).toEqual(own);
    expect(dressed(own, "unknown")).toEqual(own);
  });
});
