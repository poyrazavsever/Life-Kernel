import { beforeAll, describe, expect, it, vi } from "vitest";

vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {} }));
let pieces, languageOf, indentAfter, moved, cable, untouched, createCutter;
beforeAll(async () => {
  ({ pieces, languageOf, indentAfter } = await import("../public/code.js"));
  ({ moved, cable, untouched } = await import("../public/hands.js"));
  ({ createCutter } = await import("../public/voice.js"));
});

describe("code in color", () => {
  it("keeps every character and tells the kinds apart", () => {
    const samples = { csharp: 'var s = $"a {b}"; // say "x"\nforeach (var x in List<int>()) Go(1.5m);', python: '"""a\nb"""\ndef f(x): # no\n    return x', sql: "SELECT 'it''s' FROM t -- all", javascript: "const a = `x\n${b}`; /* open", html: "<p class=\"a\">ş</p>", json: '{"a": "b"}', bash: "echo \"$HOME\" # x", css: ".a { color: #fff }", rust: "fn f<'a>(x: &'a str) {}" };
    for (const [language, source] of Object.entries(samples)) expect(pieces(source, language).map(([, text]) => text).join(""), language).toBe(source);
    const kinds = (source, language) => Object.fromEntries(pieces(source, language).filter(([kind]) => kind).map(([kind, text]) => [text, kind]));
    expect(kinds(samples.csharp, "csharp")).toMatchObject({ var: "word", foreach: "word", List: "type", Go: "call", '// say "x"': "comment", '$"a {b}"': "string", "1.5m": "number" });
    expect(kinds(samples.sql, "sql")).toMatchObject({ SELECT: "word", FROM: "word", "-- all": "comment" });
    expect(pieces("plain", "text")).toEqual([["", "plain"]]);
  });
  it("knows the short names and how far to go in", () => {
    expect([languageOf("cs"), languageOf("TS"), languageOf("brainfuck"), languageOf()]).toEqual(["csharp", "typescript", "text", "text"]);
    expect([indentAfter("  if (x) {", "    ", "csharp"), indentAfter("def f():", "    ", "python"), indentAfter("a:\n  b", "    ", "csharp")]).toEqual(["      ", "    ", "  "]);
  });
});

describe("exercises by hand", () => {
  it("move lines, draw a cable from end to end, and begin empty", () => {
    expect(moved(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(cable([0, 0], [100, 40])).toMatch(/^M0 0[HV\d-]+$/);
    expect(untouched({ type: "order", options: ["a", "b"] })).toEqual([0, 1]);
    expect(untouched({ type: "blanks", prompt: "x", code: "___ a ___" })).toEqual([null, null]);
  });
});

describe("cutting speech", () => {
  const frame = (level) => new Int16Array(1600).fill(Math.round(level * 32_767));
  const listen = (...parts) => { const sizes = [], cutter = createCutter((sound) => sizes.push([sound.length / 1600, sound.filter((sample) => Math.abs(sample) > 1000).length / 1600])); for (const [level, count] of parts) for (let time = 0; time < count; time += 1) cutter.add(frame(level)); cutter.end(); return sizes; };
  it("loses nothing that was said, and sends no silence", () => {
    expect(listen([0.001, 300])).toEqual([]);
    const sizes = listen([0.001, 30], [0.1, 25], [0.001, 20], [0.1, 40], [0.001, 2], [0.1, 5]);
    expect(sizes).toHaveLength(2);
    expect(sizes.map(([, loud]) => loud)).toEqual([25, 47 - 2]);
  });
  it("cuts a long stretch without a pause where it was quietest", () => {
    const sizes = listen([0.1, 190], [0.06, 1], [0.1, 120]);
    expect(sizes[0][0]).toBe(191);
    expect(sizes.reduce((sum, [, loud]) => sum + loud, 0)).toBe(311);
  });
});
