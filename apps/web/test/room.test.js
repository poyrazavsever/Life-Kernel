import { describe, expect, it } from "vitest";
import { bind, follow, light, news, nextMeeting, shelve } from "../public/library.js";
import { inline, parseMarkdown, plain } from "../public/markdown.js";

const book = (path, extra = {}) => ({ path, title: path, type: "note", area: "life", status: "active", updated: "2026-12-01", touched: 1, ...extra });
const tags = (nodes) => nodes.flatMap((node) => typeof node === "string" ? [] : [node.tag, ...tags(node.children)]);

describe("shelves", () => {
  it("bind daily notes into one volume per folder and month", () => {
    const items = bind([book("daily/2026-12-01.md", { type: "daily" }), book("daily/2026-12-03.md", { type: "daily", touched: 9 }), book("daily/2026-11-30.md", { type: "daily" }), book("inbox/2026-12-01.md"), book("goals/2026-12-01-run.md"), book("daily/Daily.md")]);
    expect(items.map(({ kind, key }) => `${kind} ${key}`).sort()).toEqual(["book daily/Daily.md", "book goals/2026-12-01-run.md", "volume daily/2026-11", "volume daily/2026-12", "volume inbox/2026-12"]);
    const december = items.find(({ key }) => key === "daily/2026-12");
    expect(december.days.map(({ path }) => path)).toEqual(["daily/2026-12-03.md", "daily/2026-12-01.md"]);
    expect(december).toMatchObject({ type: "daily", touched: 9, updated: "2026-12-03" });
  });

  it("keep one shelf per area, latest first, closed last, and the system shelf at the end", () => {
    const shelves = shelve(bind([book("a.md", { area: "system" }), book("b.md", { status: "done", updated: "2026-12-09" }), book("c.md"), book("d.md", { updated: "2026-12-05" }), book("e.md", { area: "garden" }), book("f.md", { area: "" })]));
    expect(shelves.map(({ area }) => area)).toEqual(["life", "garden", "system", ""]);
    expect(shelves[0].items.map(({ key }) => key)).toEqual(["d.md", "c.md", "b.md"]);
  });

  it("notice new and changed books, and follow links by path or name", () => {
    const old = [book("a.md"), book("b.md")], now = [book("a.md"), book("b.md", { touched: 2 }), book("goals/Run.md")];
    expect(news(old, now).map(({ book: { path }, isNew }) => [path, isNew])).toEqual([["b.md", false], ["goals/Run.md", true]]);
    expect(follow(now, "run")?.path).toBe("goals/Run.md");
    expect(follow(now, "goals/Run")?.path).toBe("goals/Run.md");
    expect(follow(now, "nothing")).toBeUndefined();
  });

  it("show the meeting that matters now and the light of the hour", () => {
    const at = (id, state, dueAt) => ({ id, state, dueAt });
    const missed = at("morning-plan", "overdue", "2026-12-27T08:00:00+03:00"), tonight = at("daily-circle", "upcoming", "2026-12-27T21:00:00+03:00"), sunday = at("weekly-review", "upcoming", "2026-12-28T18:00:00+03:00");
    expect(nextMeeting([missed, tonight, sunday], "2026-12-27")).toBe(tonight);
    expect(nextMeeting([missed, sunday], "2026-12-27")).toBe(missed);
    expect(nextMeeting([missed, { ...tonight, state: "due" }], "2026-12-27")).toMatchObject({ id: "daily-circle" });
    expect(nextMeeting([sunday], "2026-12-27")).toBe(sunday);
    expect(nextMeeting([], "2026-12-27")).toBeUndefined();
    expect([3, 7, 12, 19, 23].map(light)).toEqual(["night", "dawn", "day", "dusk", "night"]);
  });
});

describe("Markdown", () => {
  it("reads the blocks notes use", () => {
    const blocks = parseMarkdown("# Title\n\nOne\ntwo.\n\n- [x] done\n- [ ] open\n  - deeper\n\n3. third\n4. fourth\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n> [!note] Heads up\n> text\n\n```js\n<b>\n```\n\n---\n<!-- hidden -->");
    expect(blocks.map(({ tag }) => tag)).toEqual(["h1", "p", "ul", "ol", "table", "blockquote", "pre", "hr"]);
    expect(blocks[1].children).toEqual(["One two."]);
    expect(blocks[2].children.map(({ done }) => done)).toEqual([true, false]);
    expect(tags(blocks[2].children)).toEqual(["li", "li", "ul", "li"]);
    expect(blocks[3].start).toBe(3);
    expect(blocks[6].children[0].children).toEqual(["<b>"]);
  });

  it("never yields live HTML, remote images, or links to unsafe addresses", () => {
    expect(inline("<img src=x onerror=alert(1)>")).toEqual(["<img src=x onerror=alert(1)>"]);
    expect(inline("[click](javascript:alert(1))").every((node) => typeof node === "string" || node.tag !== "a")).toBe(true);
    expect(inline("[a](data:text/html,x)")).toEqual(["a"]);
    expect(inline("![cat](https://evil.example/pixel.png)")).toEqual(["[cat]"]);
    expect(inline("[ok](https://example.com)")).toEqual([{ tag: "a", href: "https://example.com", children: ["ok"] }]);
  });

  it("reads links between books and emphasis, and leaves snake_case alone", () => {
    expect(inline("[[goals/Run#Why|my run]] and [[Plan]]")).toEqual([{ tag: "book", target: "goals/Run", children: ["my run"] }, " and ", { tag: "book", target: "Plan", children: ["Plan"] }]);
    expect(tags(inline("**bold** *em* _em_ ~~old~~ `code`"))).toEqual(["strong", "em", "em", "s", "code"]);
    expect(inline("next_action and 2 * 3 * 4")).toEqual(["next_action and 2 * 3 * 4"]);
    expect(plain("> - [ ] **Finish** the [[Plan|plan]]")).toBe("Finish the plan");
  });

  it("stays quick on text made to be slow", () => {
    const started = performance.now();
    for (const evil of ["*".repeat(20_000), "[".repeat(20_000), "`".repeat(20_000), "> ".repeat(5_000), "- ".repeat(10_000), "_a".repeat(10_000), "**a".repeat(8_000), "| - ".repeat(8_000)]) parseMarkdown(evil);
    expect(performance.now() - started).toBeLessThan(3_000);
  });
});
