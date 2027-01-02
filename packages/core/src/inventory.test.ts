import { mkdir, mkdtemp, rename, rm, stat, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { LifeMentor, todaySummary, type LifeMentorConfig } from "./index.js";

const roots: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "inventory-"));
  roots.push(root);
  const path = join(root, "vault");
  await mkdir(path);
  const config: LifeMentorConfig = {
    version: 1, stateDir: join(root,"state"), timezone: "UTC",
    vaults: [{ id: "v", kind: "personal", mode: "read-write", path, routes: {} }]
  };
  const now = () => new Date("2027-01-06T09:00Z");
  const kernel = new LifeMentor(config, { now });
  const direct = new LifeMentor(config, { now, indexed: false });
  const view = kernel.restrictTo({ read: ["v"], write: [] });
  const compare = async () => {
    for (const k of [kernel,view]) {
      expect(await k.search("çalışma", "v")).toEqual(await direct.search("çalışma", "v"));
      expect(await k.listNotes("v")).toEqual(await direct.listNotes("v"));
      expect(await k.openTasks()).toEqual(await direct.openTasks());
      expect(await todaySummary(k, "v")).toEqual(await todaySummary(direct, "v"));
    }
  };
  return { kernel, view, root, path, compare };
}
const note = (text: string, access = "context") => "---\ntype: note\nai_access: "+access+"\ntags: [one]\n---\n# Çalışma\n- [ ] "+text+" 📅 2027-01-06\n";

it("refreshes edits with restored mtime, replacements, permissions, deleted and new paths across clients", async () => {
  const { kernel, path, view, compare } = await setup();
  const file = join(path,"work.md");
  await writeFile(file, note("first"));
  await compare();
  const before = await stat(file);
  await writeFile(file, note("later"));
  await utimes(file,before.atime,before.mtime);
  expect((await todaySummary(view, "v")).dueToday[0]?.text).toBe("later");
  await compare();
  await writeFile(join(path,"temp"),note("private", "restricted"));
  await rename(join(path,"temp"),file);
  expect(await kernel.search("private")).toEqual([]);
  expect(await kernel.search("private", "v", 20, true)).toHaveLength(1);
  expect(await view.search("private")).toEqual([]);
  await compare();
  await writeFile(file,note("excluded","none"));
  expect(await kernel.search("excluded","v",20,true)).toEqual([]);
  await rename(file, join(path,"changed.md"));
  await writeFile(file,note("fresh"));
  await compare();
  await rm(file);
  expect(await view.openTasks()).toEqual([]);
  await compare();
});

it("drops a warmed directory replaced by a symlink and respects new ignores", async () => {
  const { kernel, root, path, compare } = await setup();
  const folder = join(path,"folder");
  await mkdir(folder);
  await writeFile(join(folder,"one.md"),note("visible"));
  expect(await kernel.search("visible")).toHaveLength(1);
  kernel.config.vaults[0]!.ignore = ["folder"];
  expect(await kernel.search("visible")).toEqual([]);
  kernel.config.vaults[0]!.ignore = [];
  expect(await kernel.search("visible")).toHaveLength(1);
  await rename(folder,join(root,"moved"));
  await symlink(join(root,"moved"),folder,process.platform === "win32" ? "junction" : "dir");
  expect(await kernel.search("visible")).toEqual([]);
  await compare();
});

it("rebuilds a corrupted entry from Markdown and isolates mutable results", async () => {
  const { kernel, path } = await setup();
  const file = join(path,"one.md");
  await writeFile(file,note("original"));
  const [row] = await kernel.listNotes("v");
  (row!.frontmatter.tags as string[]).push("altered");
  expect((await kernel.listNotes("v"))[0]?.frontmatter.tags).toEqual(["one"]);
  const get = Map.prototype.get;
  let injected = false;
  const spy = vi.spyOn(Map.prototype, "get").mockImplementation(function(this: Map<unknown,unknown>, key: unknown) {
    const value = get.call(this,key);
    if (key === file && value?.stamp) {
      injected = true;
      return { ...value, content: "corrupted", folded: "corrupted" };
    }
    return value;
  });
  const hits = await kernel.search("original");
  spy.mockRestore();
  expect(injected).toBe(true);
  expect(hits[0]?.excerpt).toContain("original");
  expect(await kernel.search("corrupted")).toEqual([]);
});
