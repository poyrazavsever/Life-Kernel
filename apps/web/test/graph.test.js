import { describe, expect, it } from "vitest";
import { float, graph } from "../public/graph.js";

const book = (path, area = "life") => ({ path, title: path, type: "goal", area, status: "active", updated: "2026-09-01", touched: 1 });

describe("the note map", () => {
  it("joins linked books once, binds the days of a month, and leaves out what is not there", () => {
    const web = graph([book("a.md"), book("b.md"), book("daily/2026-09-01.md"), book("daily/2026-09-02.md")],
      [["a.md", "b.md"], ["b.md", "a.md"], ["a.md", "a.md"], ["daily/2026-09-01.md", "a.md"], ["daily/2026-09-02.md", "a.md"], ["daily/2026-09-01.md", "daily/2026-09-02.md"], ["a.md", "gone.md"]]);
    expect(web.nodes.map(({ key }) => key)).toEqual(["a.md", "b.md", "daily/2026-09"]);
    expect(web.edges).toHaveLength(2);
    expect(web.find("daily/2026-09-02.md")).toBe(2);
    expect(web.nodes[0].near.sort()).toEqual([1, 2]);
  });

  it("puts linked books closer than strangers, keeps all apart, and draws the same map every time", () => {
    const books = Array.from({ length: 40 }, (_, at) => book(`${at}.md`, at % 2 ? "life" : "work")), links = Array.from({ length: 19 }, (_, at) => [`${at}.md`, `${at + 1}.md`]);
    const lay = () => { const web = graph(books, links), places = float(web); places.run(); return { web, places }; };
    const { web, places } = lay(), far = (a, b) => Math.hypot(places.x[a] - places.x[b], places.y[a] - places.y[b]);
    const mean = (pairs) => pairs.reduce((sum, [a, b]) => sum + far(a, b), 0) / pairs.length, all = books.flatMap((_, a) => books.slice(a + 1).map((__, b) => [a, a + 1 + b]));
    expect(places.settled()).toBe(true);
    expect(mean(web.edges)).toBeLessThan(mean(all) * 0.6);
    expect(Math.min(...all.map(([a, b]) => far(a, b)))).toBeGreaterThan(12);
    expect([...lay().places.x]).toEqual([...places.x]);
  });

  it("stays quick with a thousand books", () => {
    const books = Array.from({ length: 1000 }, (_, at) => book(`${at}.md`, `area-${at % 8}`)), links = Array.from({ length: 2500 }, (_, at) => [`${at % 1000}.md`, `${(at * 37 + 11) % 1000}.md`]);
    const places = float(graph(books, links)), began = performance.now();
    places.run();
    expect([...places.x, ...places.y].every(Number.isFinite)).toBe(true);
    // 320 steps; a frame has room for one when a step takes a few milliseconds.
    expect((performance.now() - began) / 320).toBeLessThan(12);
  });
});
