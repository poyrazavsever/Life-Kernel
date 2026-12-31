/** What the vault is for. The choice shapes the interview, the shelves offered first, and what meetings cover. */
export const PURPOSES = ["life", "goals", "career", "learning", "health", "money", "habits", "creating"] as const;
export type Purpose = (typeof PURPOSES)[number];

/** The known purposes in a frontmatter value; anything else is ignored. */
export function readPurposes(value: unknown): Purpose[] {
  const given = Array.isArray(value) ? value.map(String) : typeof value === "string" ? value.split(/[,\s]+/) : [];
  return PURPOSES.filter((purpose) => given.includes(purpose));
}

export const COMPANION_NOTE = "companion/Companion.md";
export const SLIDERS = ["warmth", "directness", "humor", "talkativeness", "accountability", "outlook", "curiosity", "initiative", "structure", "pace"] as const;
export type Slider = (typeof SLIDERS)[number];

/** How each slider sounds at its low end (1-2) and high end (4-5). The middle, 3, needs no instruction. */
const VOICE: Record<Slider, [low: string, high: string]> = {
  warmth: ["Keep a calm, professional distance.", "Be warm and familiar, like a close friend."],
  directness: ["Raise problems gently and as questions.", "Say what you see plainly, without softening it."],
  humor: ["Stay serious; do not joke.", "Use light humor when the mood allows, never about a setback."],
  talkativeness: ["Answer in one or two sentences.", "Take your time and explain your thinking."],
  accountability: ["Leave follow-up to the user.", "Ask about earlier commitments once, by name and date."],
  outlook: ["Stay practical: next steps, times, and numbers.", "Connect the day to meaning, values, and the longer view."],
  curiosity: ["Ask only what you need for the matter at hand.", "Be very curious: follow an answer several questions deep before you move on."],
  initiative: ["Wait to be asked before you suggest something new.", "Bring up by yourself what you notice: links between notes, risks, and chances."],
  structure: ["Let the conversation wander; do not organize it for the user.", "Keep to a clear order: numbered steps, and a short summary when a topic ends."],
  pace: ["Go slowly: one small step at a time, and check that it landed.", "Move fast: skip what the user already knows, and set a demanding pace."]
};

export interface Companion { name: string | null; settings: Record<Slider, number>; voice: string[] }

/**
 * The companion from its note's frontmatter. The voice lines come from this table, not from the note, so text in
 * a vault can never become an instruction. A missing or invalid slider counts as the middle.
 */
export function readCompanion(data: Record<string, unknown>): Companion {
  const settings = Object.fromEntries(SLIDERS.map((slider) => {
    const value = Number(data[slider] === "" || data[slider] === null ? Number.NaN : data[slider]);
    return [slider, Number.isInteger(value) && value >= 1 && value <= 5 ? value : 3];
  })) as Record<Slider, number>;
  const voice = SLIDERS.flatMap((slider) => {
    const value = settings[slider];
    if (value === 3) return [];
    const line = VOICE[slider][value < 3 ? 0 : 1];
    return [value === 1 || value === 5 ? `${line} (strongly)` : line];
  });
  const name = typeof data.name === "string" ? data.name.replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40) : "";
  return { name: name || null, settings, voice };
}
