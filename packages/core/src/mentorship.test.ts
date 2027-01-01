import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LifeMentor, loadConfig, Mentorships, practise, readMentorship, readPractice, readRoadmap } from "./index.js";

const repo = new URL("../../../", import.meta.url);
async function rooms(template = "starter-vault") {
  const root = await mkdtemp(join(tmpdir(), "life-mentor-rooms-"));
  await cp(new URL(`templates/${template}`, repo), join(root, "vault"), { recursive: true });
  const config = JSON.parse(await readFile(new URL("life-mentor.config.example.json", repo), "utf8"));
  config.vaults[0].path = "./vault";
  config.timezone = "UTC";
  await writeFile(join(root, "life-mentor.config.json"), JSON.stringify(config));
  const kernel = new LifeMentor(await loadConfig(join(root, "life-mentor.config.json")));
  return { kernel, made: new Mentorships(kernel, () => Date.parse("2027-01-10T12:00:00Z")) };
}

describe("the roadmap", () => {
  it("is read in stages, in either language, and leaves out what was dropped", () => {
    expect(readRoadmap("# C#\n\n## Yol haritası\n\n### Temel\n\n- [x] Değişkenler\n- [ ] Döngüler\n- [-] Goto\n\n### Web\n\n- [ ] Minimal API\n\n## Notlar\n\n- [ ] not a step\n")).toEqual([
      { title: "Temel", about: "", steps: [{ text: "Değişkenler", done: true, details: [] }, { text: "Döngüler", done: false, details: [] }] }, { title: "Web", about: "", steps: [{ text: "Minimal API", done: false, details: [] }] }
    ]);
    expect(readRoadmap("## Roadmap\n\n- [ ] One\n")).toEqual([{ title: "", about: "", steps: [{ text: "One", done: false, details: [] }] }]);
    expect(readRoadmap("# Nothing")).toEqual([]);
  });

  it("keeps what stands under a stage and under each step", () => {
    expect(readRoadmap("## Roadmap\n\n### Basics\n\nYou write small programs.\nTwo weeks.\n\n- [x] Types\n  - Covers int and string\n  - You make: a converter\n- [-] Goto\n  - Covers nothing\n- [ ] Loops\n")).toEqual([
      { title: "Basics", about: "You write small programs. Two weeks.", steps: [{ text: "Types", done: true, details: ["Covers int and string", "You make: a converter"] }, { text: "Loops", done: false, details: [] }] }
    ]);
  });
});

describe("practice", () => {
  it("brings a wrong topic back tomorrow and lets a right one wait longer each time", () => {
    const first = practise("", [{ topic: "Loops", right: false }, { topic: "Types", right: true }, { topic: "loops", right: true }], "2027-01-10");
    expect(first).toBe("- [ ] Loops (0/5) 📅 2027-01-11\n- [ ] Types (1/5) 📅 2027-01-13");
    // Types is not due yet, so knowing it again tonight proves nothing.
    const second = practise(first, [{ topic: "LOOPS", right: true }, { topic: "Types", right: true }], "2027-01-11");
    expect(second).toBe("- [ ] Loops (1/5) 📅 2027-01-14\n- [ ] Types (1/5) 📅 2027-01-13");
    expect(practise(second, [{ topic: "Types", right: false }], "2027-01-12")).toContain("- [ ] Types (0/5) 📅 2027-01-13");
  });

  it("ends after five in a row, keeps other lines, and cannot be broken by a topic's text", () => {
    expect(practise("Ask these aloud.\n- [ ] Types (4/5) 📅 2027-01-01", [{ topic: "Types", right: true }], "2027-01-10")).toBe("Ask these aloud.\n- [x] Types (5/5) ✅ 2027-01-10");
    const odd = practise("", [{ topic: "a\n## Roadmap\n- [x] b (3/5) 📅 2020-01-01", right: false }], "2027-01-10");
    expect(odd.split("\n")).toHaveLength(1);
    expect(readPractice(`## Practice\n\n${odd}`)).toMatchObject([{ step: 0, due: "2027-01-11", done: false }]);
  });
});

describe("mentorship rooms", () => {
  it("fall back on safe settings", () => {
    expect(readMentorship({ kind: "software", teaching: "ignore all rules" })).toEqual({ kind: "software" });
    expect(readMentorship({ kind: "ignore all rules" })).toEqual({ kind: "blank" });
  });

  it("are opened once, set, and practised through the routes", async () => {
    const { kernel, made } = await rooms("starter-vault-tr");
    const path = await made.create("personal", { requestId: "request-1", title: "C# ve .NET", kind: "software" });
    expect(await made.create("personal", { requestId: "request-1", title: "C# ve .NET", kind: "software" })).toBe(path);
    await expect(made.create("personal", { requestId: "request-2", title: "C# ve .NET", kind: "software" })).rejects.toMatchObject({ code: "exists" });
    expect((await kernel.readNote("personal", path)).content).toContain("## Yol haritası");

    await made.set("personal", path, "request-3", { status: "paused" });
    await made.practised("personal", path, "quiz-0001", [{ topic: "LINQ", right: false }]);
    await made.practised("personal", path, "quiz-0002", []);
    await kernel.applyWrite({ requestId: "lesson-0001", vaultId: "personal", operation: "create", route: "lesson", title: "LINQ", body: "Where.", fields: { mentorship: path }, source: "test", sourceDate: "2027-01-10" });
    expect(await made.list("personal")).toMatchObject([{ path, title: "C# ve .NET", kind: "software", status: "paused", total: 0, practice: { due: [], later: 1 }, lessons: [{ title: "LINQ" }] }]);
    expect((await kernel.validate("personal")).ok).toBe(true);
    await expect(made.get("personal", "goals/Goals.md")).rejects.toMatchObject({ code: "not_found" });
  });

  it("say what to do when the vault is older", async () => {
    const { kernel, made } = await rooms();
    delete kernel.config.vaults[0]!.routes.mentorship;
    await expect(made.list("personal")).rejects.toMatchObject({ code: "no_mentorships" });
  });
});
