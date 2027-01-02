import { beforeAll, describe, expect, it, vi } from "vitest";

// The pages ask the browser for its settings as they load.
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {} }));
vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
let actsOf, nextStep;
beforeAll(async () => { ({ actsOf } = await import("../public/subject.js")); ({ nextStep } = await import("../public/mentorship.js")); });

const room = (change) => ({ kind: "software", total: 5, practice: { due: [], later: 0 }, ...change });
describe("a mentorship room", () => {
  it("offers only the interview until there is a roadmap", () => expect(actsOf(room({ total: 0 }))).toEqual(["interview"]));
  it("puts what is due before the next lesson", () => {
    expect(actsOf(room())).toEqual(["lesson", "drill", "homework", "exam", "next"]);
    expect(actsOf(room({ practice: { due: ["Joins"], later: 1 } }))).toEqual(["practice", "lesson", "drill", "homework", "exam", "next"]);
    expect(actsOf(room({ kind: "life", practice: { due: [], later: 2 } }))).toEqual(["lesson", "drill", "exam", "practice", "next"]);
  });
  it("keeps skipped and placed-out stages out of the lesson queue", () => {
    const stages = [{ steps: [{ done: false, omitted: "Skipped" }, { done: false, omitted: "Passed in diagnostic" }] }];
    expect(nextStep(stages)).toBeNull();
    expect(actsOf(room({ managed: true, stages }))).not.toContain("lesson");
  });
  it("goes on at the first step that is not done", () => {
    expect(nextStep([{ steps: [{ done: true }] }, { steps: [{ done: true }, { done: false }] }])).toEqual([1, 1]);
    expect(nextStep([{ steps: [{ done: true }] }])).toBeNull();
  });
});
