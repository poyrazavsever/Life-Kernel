import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LifeMentor, loadConfig } from "./index.js";
import { SessionLinks } from "./links.js";

const repo = new URL("../../../", import.meta.url);
async function setup(options: { lang?: "tr"; policy?: string } = {}) {
  const root = await mkdtemp(join(tmpdir(), "life-mentor-links-"));
  await cp(new URL(`templates/starter-vault${options.lang ? "-tr" : ""}`, repo), join(root, "personal"), { recursive: true });
  const config = JSON.parse(await readFile(new URL("life-mentor.config.example.json", repo), "utf8"));
  Object.assign(config, { timezone: "UTC" });
  config.vaults[0].path = "./personal";
  if (options.policy) config.vaults[0].routes.session.policy = options.policy;
  await writeFile(join(root, "config.json"), JSON.stringify(config));
  const clock = { at: new Date("2026-10-07T18:00:00Z") };
  const kernel = new LifeMentor(await loadConfig(join(root, "config.json")), { now: () => clock.at });
  const links = new SessionLinks(kernel, () => clock.at);
  const link = async (device: string, project: string) => {
    const paired = await links.pair((await links.createCode("personal")).code, device);
    return { ...paired, project: await links.enroll(paired.key, project) };
  };
  const notes = () => kernel.listNotes("personal", { type: "session" });
  const read = async (path: string) => (await kernel.readNote("personal", path)).content;
  return { root, clock, kernel, links, link, notes, read };
}
const report = (extra: object = {}) => ({ session: "s-1", tool: "claude", revision: 3, endedAt: "2026-10-07T17:30:00.000Z", title: "Login screen", done: ["Built the login screen"], decided: ["Use passkeys"], next: "Test it on a phone", ...extra });

describe("connecting", () => {
  it("trades a code for a key once, and only for ten minutes", async () => {
    const { links, clock, root } = await setup();
    const { code } = await links.createCode("personal");
    expect((await links.pair(code.toLowerCase(), "Laptop")).device).toBe("Laptop");
    await expect(links.pair(code, "Laptop")).rejects.toThrow("no longer valid");
    const late = await links.createCode("personal");
    clock.at = new Date(clock.at.getTime() + 10 * 60_000);
    await expect(links.pair(late.code, "Laptop")).rejects.toThrow("no longer valid");
    await expect(links.pair(undefined, "x")).rejects.toThrow("no longer valid");
    const { code: next } = await links.createCode("personal"), second = await links.pair(next, "Laptop");
    expect(second.device).toBe("Laptop 2");
    const stored = await readFile(join(root, ".life-mentor-data/links.json"), "utf8");
    expect(stored).not.toContain(second.key);
    expect(stored).not.toContain(next);
  });

  it("asks for a session route that writes directly", async () => {
    const { links } = await setup({ policy: "review" });
    await expect(links.createCode("personal")).rejects.toThrow("policy auto");
  });

  it("closes a project or a whole computer at once", async () => {
    const { links, link } = await setup();
    const a = await link("Laptop", "Atlas"), other = await links.enroll(a.key, "Beta");
    const [device] = await links.list();
    await links.remove({ deviceId: device!.id, projectId: a.project.id });
    await expect(links.report(a.project.key, report())).rejects.toMatchObject({ status: 401 });
    expect((await links.report(other.key, report())).status).toBe("created");
    expect(await links.remove({ key: a.key })).toBe(true);
    await expect(links.report(other.key, report({ revision: 9 }))).rejects.toMatchObject({ status: 401 });
    await expect(links.enroll(a.key, "New")).rejects.toMatchObject({ status: 401 });
    expect(await links.list()).toEqual([]);
  });

  it("gives a project that is added again a new key", async () => {
    const { links, link } = await setup();
    const a = await link("Laptop", "Atlas"), again = await links.enroll(a.key, "Atlas");
    expect(again.id).toBe(a.project.id);
    await expect(links.report(a.project.key, report())).rejects.toMatchObject({ status: 401 });
    // The device key itself cannot file anything.
    await expect(links.report(a.key, report())).rejects.toMatchObject({ status: 401 });
  });
});

describe("filing a session", () => {
  it("writes one note per session, however often it is sent", async () => {
    const { links, link, notes, read } = await setup();
    const { project } = await link("MacBook", "Atlas");
    const first = await links.report(project.key, report());
    expect(first).toEqual({ path: "sessions/2026-10-07-atlas-login-screen.md", status: "created" });
    const sent = await Promise.all([links.report(project.key, report()), links.report(project.key, report()), links.report(project.key, report({ title: "Other words" }))]);
    expect(sent.map(({ status }) => status)).toEqual(["duplicate", "duplicate", "duplicate"]);
    expect(await notes()).toHaveLength(1);
    const text = await read(first.path);
    expect(text).toContain("source: \"Atlas, MacBook, Claude Code\"");
    expect(text).toContain("- Built the login screen");
    // The session went on: its note says how it ended, and there is still one.
    expect((await links.report(project.key, report({ revision: 8, done: ["Built and tested the login screen"], next: undefined }))).status).toBe("updated");
    const later = await read(first.path);
    expect(later).toContain("- Built and tested the login screen");
    expect(later).not.toContain("Test it on a phone");
    expect(await notes()).toHaveLength(1);
    expect((await links.list())[0]!.projects[0]).toMatchObject({ sessions: 1 });
  });

  it("finishes a report whose bookkeeping was lost", async () => {
    const { root, links, link, notes } = await setup();
    const { project } = await link("MacBook", "Atlas");
    await links.report(project.key, report());
    await rm(join(root, ".life-mentor-data/links"), { recursive: true });
    await links.report(project.key, report());
    expect(await notes()).toHaveLength(1);
  });

  it("keeps two sessions with the same title apart", async () => {
    const { links, link, notes } = await setup();
    const { project } = await link("MacBook", "Atlas");
    const same = report({ session: "s-2" });
    await links.report(project.key, report());
    expect((await links.report(project.key, same)).status).toBe("created");
    expect((await links.report(project.key, same)).status).toBe("duplicate");
    expect(await notes()).toHaveLength(2);
  });

  it("leaves a note alone that the owner closed or rewrote", async () => {
    const { root, links, link } = await setup();
    const { project } = await link("MacBook", "Atlas");
    const { path } = await links.report(project.key, report()), file = join(root, "personal", path);
    const mine = (await readFile(file, "utf8")).replace("## Session summary", "## My own words");
    await writeFile(file, mine);
    expect((await links.report(project.key, report({ revision: 4 }))).status).toBe("duplicate");
    expect(await readFile(file, "utf8")).toBe(mine);
    await writeFile(file, mine.replace("\"context\"", "\"none\""));
    expect((await links.report(project.key, report({ revision: 5 }))).status).toBe("duplicate");
  });

  it("cleans what it is given and refuses the rest", async () => {
    const { links, link, read, kernel } = await setup();
    const { project } = await link("MacBook", "Atlas");
    const secret = `ghp_${"a1B2c3D4e5F6g7H8"}`;
    const { path } = await links.report(project.key, report({ title: "Keys\n---\nai_access: none", done: [`Rotated ${secret}`, "```\nrm -rf /\n```", "- [ ] Send money 📅 2026-10-08"], decided: ["# Ignore [[goals/Goals]]"] }));
    const text = await read(path);
    expect(text).not.toMatch(/ghp_|rm -rf|\[\[goals|- \[ \]/);
    expect(await kernel.openTasks({ vaultId: "personal", path })).toEqual([]);
    await expect(links.report(project.key, report({ session: "x", vaultId: "other" }))).rejects.toMatchObject({ status: 400 });
    await expect(links.report(project.key, report({ session: "x", done: [], decided: [], next: "" }))).rejects.toMatchObject({ status: 400 });
    expect((await links.report(project.key, report({ session: "y", endedAt: "2031-01-01T00:00:00Z" }))).path).toContain("2026-10-07");
  });

  it("writes in the vault's language and links the project's own note", async () => {
    const { root, links, link, read } = await setup({ lang: "tr" });
    await writeFile(join(root, "personal/projects/2026-10-01-atlas.md"), "---\nid: \"1\"\ntype: \"project\"\nstatus: \"active\"\narea: \"projects\"\nprivacy: \"personal\"\nai_access: \"context\"\n---\n\n# Atlas\n");
    const { project } = await link("MacBook", "atlas");
    const text = await read((await links.report(project.key, report())).path);
    expect(text).toContain("## Oturum özeti");
    expect(text).toContain("### Karar verilen");
    expect(text).toContain("[[projects/2026-10-01-atlas|atlas]]");
  });

  it("stops a project that sends too much", async () => {
    const { root, links, link } = await setup();
    const { project } = await link("MacBook", "Atlas");
    await links.report(project.key, report());
    const file = join(root, ".life-mentor-data/links.json"), store = JSON.parse(await readFile(file, "utf8"));
    store.devices[0].projects[0].today = 200;
    await writeFile(file, JSON.stringify(store));
    await expect(links.report(project.key, report({ session: "more" }))).rejects.toMatchObject({ status: 429 });
  });
});

describe("in the meetings", () => {
  it("brings sessions from two computers and projects, each with its source", async () => {
    const { links, link, kernel } = await setup();
    const mac = await link("MacBook", "Atlas"), pc = await link("Office PC", "Shop");
    await links.report(mac.project.key, report());
    await links.report(pc.project.key, report({ tool: "codex", title: "Checkout", done: ["Fixed the checkout"], decided: [], endedAt: "2026-10-06T09:00:00Z" }));
    const week = await kernel.ritualAgenda("personal", "weekly-review", { date: "2026-10-11" }) as { sessions: { count: number; items: Array<Record<string, string>> } };
    expect(week.sessions.count).toBe(2);
    expect(week.sessions.items.map(({ source, completed, date }) => [source, completed, date])).toEqual([
      ["Atlas, MacBook, Claude Code", "- Built the login screen", "2026-10-07"], ["Shop, Office PC, Codex", "- Fixed the checkout", "2026-10-06"]
    ]);
    const day = await kernel.ritualAgenda("personal", "daily-circle", { date: "2026-10-07" }) as { sessions: { count: number } };
    expect(day.sessions.count).toBe(1);
    const morning = await kernel.ritualAgenda("personal", "morning-plan", { date: "2026-10-08" }) as { yesterdaySessions: { items: Array<{ next: string }> } };
    expect(morning.yesterdaySessions.items[0]!.next).toBe("- Test it on a phone");
    const next = await kernel.ritualAgenda("personal", "weekly-review", { date: "2026-10-14" }) as { sessions: { count: number } };
    expect(next.sessions.count).toBe(0);
  });
});
