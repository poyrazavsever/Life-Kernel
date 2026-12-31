import { describe, expect, it } from "vitest";
import { CATEGORIES, COLORS, HAIR_COLORS, SKINS } from "../public/companion.js";
import { sampleSpeech, STRINGS } from "../public/strings.js";

const middle = { warmth: 3, directness: 3, humor: 3, talkativeness: 3, accountability: 3, outlook: 3, curiosity: 3, initiative: 3, structure: 3, pace: 3 };
const shape = (value) => typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)])) : "text";

describe("studio texts", () => {
  it("say the same things in both languages and name every colour", () => {
    expect(shape(STRINGS.tr)).toEqual(shape(STRINGS.en));
    for (const id of [...Object.keys(COLORS), ...Object.keys(HAIR_COLORS), ...Object.keys(SKINS)]) expect(STRINGS.en.colors, id).toHaveProperty(id);
    expect(Object.keys(STRINGS.en.categories)).toEqual(CATEGORIES);
  });

  it("change the example when any slider moves", () => {
    for (const language of ["en", "tr"]) for (const slider of Object.keys(middle)) {
      expect(sampleSpeech(language, { ...middle, [slider]: 5 }), `${language} ${slider}`).not.toBe(sampleSpeech(language, middle));
    }
  });
});
