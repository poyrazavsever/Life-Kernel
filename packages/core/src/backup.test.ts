import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { Backups, parseRemote, restoreBackup } from "./backup.js";
import { git, IDENTITY } from "./history.js";
import { LifeMentor, type LifeMentorConfig } from "./index.js";

const note = (body: string) => `---\nid: l\ntype: project\nstatus: active\n---\n\n# Launch\n\n## Next\n\n${body}\n\n## Later\n\nRest.\n`;
const offline = (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "life-mentor-backup-")), vault = join(root, "vault"), copy = join(root, "copy");
  await mkdir(join(vault, "projects"), { recursive: true });
  await mkdir(join(vault, ".life-mentor"));
  await writeFile(join(vault, ".life-mentor/vault.json"), '{"layoutVersion":4}\n');
  await writeFile(join(vault, "projects/launch.md"), note("Write copy."));
  const config: LifeMentorConfig = {
    version: 1, stateDir: join(root, "state"), timezone: "Europe/Istanbul", agent: { runner: "codex", command: "/opt/codex", dailyTurns: 80 },
    vaults: [{ id: "work", kind: "work", path: vault, mode: "read-write", history: "git", routes: { project: { folder: "projects", type: "project", status: "active", area: "p", policy: "auto" } } }]
  };
  const clock = { now: Date.parse("2026-12-28T08:00:00Z") }, notify = vi.fn(async () => undefined);
  const kernel = new LifeMentor(config), backups = new Backups(kernel, { fetch: offline, now: () => new Date(clock.now), notify });
  /** Someone else changes the copy. */
  const elsewhere = async (change: (folder: string) => Promise<unknown>) => {
    const folder = await mkdtemp(join(root, "other-"));
    await git(root, ["clone", "--quiet", copy, folder]);
    await change(folder);
    await git(folder, ["add", "--all"]);
    await git(folder, [...IDENTITY, "commit", "--quiet", "-m", "elsewhere"]);
    await git(folder, ["push", "--quiet", "origin", "HEAD:main"]);
  };
  const inCopy = (path: string) => git(copy, ["show", `main:${path}`]);
  return { root, vault, copy, kernel, backups, clock, notify, elsewhere, inCopy };
}

describe("parseRemote", () => {
  it("reads GitHub names and addresses as one SSH address", () => {
    for (const address of ["me/notes", "https://github.com/me/notes", "https://github.com/me/notes.git", "git@github.com:me/notes.git"]) expect(parseRemote(address)).toEqual({ url: "git@github.com:me/notes.git", kind: "ssh", host: "github.com", github: "me/notes" });
    expect(parseRemote("git@git.example.com:me/notes.git")).toMatchObject({ kind: "ssh", host: "git.example.com" });
    expect(parseRemote("ssh://git@git.example.com:2222/me/notes.git")).toMatchObject({ kind: "ssh", host: "git.example.com" });
    expect(parseRemote("https://git.example.com/me/notes.git")).toMatchObject({ kind: "https" });
  });
  it("refuses other transports, options, and stored passwords", () => {
    for (const address of ["ext::sh -c id", "ext::id", "-oProxyCommand=id", "git@-oProxyCommand=id:x", "ssh://-oProxyCommand=id/x", "http://git.example.com/x", "notes", "me/..", "https://me:secret@git.example.com/x.git"]) expect(() => parseRemote(address), address).toThrow();
  });
});

describe("Backups", () => {
  it("copies every change, also edits made in an editor, and leaves out secrets and editor state", async () => {
    const { vault, backups, inCopy, copy, kernel } = await setup();
    await writeFile(join(vault, ".env"), "SECRET=1\n");
    await expect(backups.connect("work", copy)).resolves.toMatchObject({ connected: true, pushedCommit: expect.any(String) });
    expect(await inCopy("projects/launch.md")).toContain("Write copy.");
    await writeFile(join(vault, "by-hand.md"), "# By hand\n");
    const read = await kernel.readNote("work", "projects/launch.md");
    await kernel.applyWrite({ requestId: "backup-0001", vaultId: "work", operation: "update_section", route: "project", targetPath: read.path, section: "Next", expectedSha256: read.sha256, body: "Ship it.", source: "agent", sourceDate: "2026-12-28" });
    expect((await backups.sync("work"))).not.toHaveProperty("problem");
    expect(await inCopy("by-hand.md")).toBe("# By hand\n");
    expect(await inCopy("projects/launch.md")).toContain("Ship it.");
    expect(await git(copy, ["ls-tree", "-r", "--name-only", "main"])).not.toContain(".env");
    const settings = await inCopy(".life-mentor/settings.json");
    expect(JSON.parse(settings)).toMatchObject({ timezone: "Europe/Istanbul", vault: { id: "work" }, agent: { runner: "codex" } });
    expect(settings).not.toMatch(/\/opt\/codex|"path"/);
    // Nothing new, nothing committed.
    const head = await git(vault, ["rev-parse", "HEAD"]);
    await backups.sync("work");
    expect(await git(vault, ["rev-parse", "HEAD"])).toBe(head);
  });

  it("stops, tells the owner once, and overwrites nothing when the copy has its own changes", async () => {
    const { vault, backups, copy, elsewhere, inCopy, notify } = await setup();
    await backups.connect("work", copy);
    await elsewhere((folder) => writeFile(join(folder, "projects/launch.md"), note("From the laptop.")));
    await writeFile(join(vault, "projects/launch.md"), note("From here."));
    await writeFile(join(vault, "new.md"), "# New\n");
    const { problem } = await backups.sync("work") as { problem: unknown };
    expect(problem).toMatchObject({ code: "diverged", commits: 1, conflicts: ["projects/launch.md"] });
    await backups.sync("work");
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await inCopy("projects/launch.md")).toContain("From the laptop.");
    expect(await readFile(join(vault, "projects/launch.md"), "utf8")).toContain("From here.");
  });

  it.each([["here", "From here."], ["backup", "From the laptop."]] as const)("brings both sides together, keeping %s where they clash", async (keep, kept) => {
    const { vault, backups, copy, elsewhere, inCopy } = await setup();
    await writeFile(join(vault, "gone-there.md"), "# One\n");
    await writeFile(join(vault, "gone-here.md"), "# Two\n");
    await backups.connect("work", copy);
    await elsewhere(async (folder) => { await writeFile(join(folder, "projects/launch.md"), note("From the laptop.")); await writeFile(join(folder, "theirs.md"), "# Theirs\n"); await rm(join(folder, "gone-there.md")); await writeFile(join(folder, "gone-here.md"), "# Two, changed there\n"); });
    await writeFile(join(vault, "projects/launch.md"), note("From here."));
    await writeFile(join(vault, "gone-there.md"), "# One, changed here\n");
    await rm(join(vault, "gone-here.md"));
    const { problem } = await backups.sync("work") as { problem: { commit: string } };
    await expect(backups.resolve("work", keep, "0".repeat(40))).rejects.toMatchObject({ code: "changed" });
    expect(await backups.resolve("work", keep, problem.commit)).not.toHaveProperty("problem");
    for (const read of [(path: string) => readFile(join(vault, path), "utf8"), inCopy]) {
      expect(await read("projects/launch.md")).toContain(kept);
      expect(await read("theirs.md")).toBe("# Theirs\n");
      expect(await read("gone-there.md")).toBe("# One, changed here\n");
      expect(await read("gone-here.md")).toBe("# Two, changed there\n");
    }
    // Both versions stay in the history.
    expect(await git(vault, ["log", "-p", "-m", "--format=", "--", "projects/launch.md"])).toMatch(/From here\.[\s\S]*From the laptop\.|From the laptop\.[\s\S]*From here\./);
  });

  it("refuses a public repository, one that holds something else, and a vault inside another repository", async () => {
    const { root, vault, copy, kernel, backups } = await setup();
    const open = new Backups(kernel, { fetch: (async (url: string) => Response.json(String(url).endsWith("/meta") ? { ssh_keys: ["ssh-ed25519 AAAA"] } : { private: false })) as unknown as typeof fetch });
    await expect(open.connect("work", "me/notes")).rejects.toMatchObject({ code: "public" });
    const other = join(root, "other");
    await mkdir(other);
    await git(other, ["init", "--quiet", "-b", "main"]);
    await git(other, [...IDENTITY, "commit", "--quiet", "--allow-empty", "-m", "other"]);
    await expect(backups.connect("work", other)).rejects.toMatchObject({ code: "unrelated" });
    expect(await backups.status("work")).toEqual({ vaultId: "work", connected: false });
    await rm(join(vault, ".git"), { recursive: true });
    await git(root, ["init", "--quiet"]);
    await expect(backups.connect("work", copy)).rejects.toMatchObject({ code: "invalid" });
  });

  it("keeps quiet about a short outage and speaks up after a day", async () => {
    const { root, backups, copy, clock, notify, vault } = await setup();
    await backups.connect("work", copy);
    await rm(copy, { recursive: true });
    await writeFile(join(vault, "new.md"), "# New\n");
    expect(await backups.sync("work")).toMatchObject({ problem: { code: expect.stringMatching(/denied|failed/) } });
    const calls = notify.mock.calls.length;
    clock.now += 25 * 60 * 60_000;
    await backups.sync("work");
    expect(notify.mock.calls.length).toBe(Math.max(1, calls));
    expect(await backups.disconnect("work")).toBe(true);
    expect(await backups.disconnect("work")).toBe(false);
    expect(root).toBeTruthy();
  });
});

describe("restoreBackup", () => {
  it("brings the vault and its settings back on a blank machine, and only into an empty folder", async () => {
    const { root, vault, copy, backups } = await setup();
    await backups.connect("work", copy);
    await expect(restoreBackup({ address: copy, target: vault, stateDir: join(root, "new") })).rejects.toThrow(/not empty/);
    const target = join(root, "blank/vault");
    const restored = await restoreBackup({ address: copy, target, stateDir: join(root, "new"), fetch: offline });
    expect(restored.settings).toMatchObject({ vault: { id: "work" } });
    expect(await readFile(join(target, "projects/launch.md"), "utf8")).toBe(await readFile(join(vault, "projects/launch.md"), "utf8"));
    expect(await git(target, ["log", "--format=%H"])).toBe(await git(vault, ["log", "--format=%H"]));
    expect((await git(target, ["remote"])).trim()).toBe("");
  });
  it("leaves nothing behind when the repository is not a vault", async () => {
    const { root } = await setup(), other = join(root, "other"), target = join(root, "blank");
    await mkdir(other);
    await git(other, ["init", "--quiet", "-b", "main"]);
    await git(other, [...IDENTITY, "commit", "--quiet", "--allow-empty", "-m", "other"]);
    await expect(restoreBackup({ address: other, target, stateDir: join(root, "new") })).rejects.toThrow(/not a Life Mentor Agent vault/);
    await expect(readFile(target)).rejects.toMatchObject({ code: "ENOENT" });
  });
});
