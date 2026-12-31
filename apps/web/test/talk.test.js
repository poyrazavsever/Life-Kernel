import { describe, expect, it } from "vitest";
import { byAge, countWords, doing, events, firstWords, sizeText } from "../public/library.js";

describe("the answer stream", () => {
  it("reads events that arrive in pieces and skips heartbeats", () => {
    const first = events('data: {"type":"text","text":"a"}\n\n:\n\ndata: {"ty');
    expect(first.events).toEqual([{ type: "text", text: "a" }]);
    expect(events(`${first.rest}pe":"end"}\n\n`)).toEqual({ rest: "", events: [{ type: "end" }] });
  });
  it("says what the companion is doing", () => {
    expect(["", "web_search", "vault_search", "note_read", "write_preview", "skill_get"].map(doing)).toEqual(["thinking", "browsing", "searching", "reading", "writing", "reading"]);
  });
});

describe("the list of conversations", () => {
  it("groups them by calendar day, latest first", () => {
    const now = new Date(2026, 11, 30, 0, 30), at = (day, hour) => ({ updatedAt: new Date(2026, 11, day, hour).toISOString() });
    const talks = [at(30, 0), at(29, 23), at(28, 9), at(23, 9), at(1, 9)];
    expect(byAge(talks, now).map(([group, of]) => [group, of.length])).toEqual([["today", 1], ["yesterday", 1], ["week", 2], ["older", 1]]);
    expect(byAge([], now)).toEqual([]);
  });
  it("names the size of a file", () => {
    expect([12, 340_000, 1_240_000].map((size) => sizeText(size, "en"))).toEqual(["1 KB", "340 KB", "1.2 MB"]);
  });
});

describe("an answer written word by word", () => {
  const answer = "Good evening, **Deniz the great**.\n\n- See [[Week Themes]], and [the plan](a b.md).\n- Run `npm test now` *soon*\n\n1. [ ] draw";
  it("ends as it was sent, and only ever grows", () => {
    const count = countWords(answer);
    expect(firstWords(answer, count)).toBe(answer);
    expect(firstWords(answer, count + 5)).toBe(answer);
    expect(firstWords(answer, 0)).toBe("");
    for (let at = 1; at < count; at += 1) expect(answer.startsWith(firstWords(answer, at).replace(/(\*\*|`)$/, ""))).toBe(true);
  });
  it("never shows half a link or a loose sign", () => {
    for (let at = 1; at <= countWords(answer); at += 1) {
      const shown = firstWords(answer, at);
      expect(shown.match(/\*\*/g)?.length ?? 0, shown).toSatisfy((signs) => signs % 2 === 0);
      expect(shown.match(/`/g)?.length ?? 0, shown).toSatisfy((signs) => signs % 2 === 0);
      if (shown.includes("[[")) expect(shown).toContain("[[Week Themes]]");
      if (shown.includes("[the")) expect(shown).toContain("[the plan](a b.md)");
    }
  });
  it("copes with text that is no Markdown at all", () => {
    for (const odd of ["", "   ", "[", "[[", "a [b", "x](y", "**", "\n\n"]) expect(firstWords(odd, countWords(odd))).toBe(odd);
    expect(countWords("[ [ [ ".repeat(5000))).toBeGreaterThan(0);
  });
});
