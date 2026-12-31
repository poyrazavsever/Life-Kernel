import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { startHistory } from "./history.js";
import { LifeMentor, type LifeMentorConfig } from "./index.js";
import { OwnerLibrary, parsePatch } from "./library.js";

const note = (title: string, extra = "", body = "Text.") => `---\nid: x\ntype: goal\nstatus: active\narea: health\n${extra}---\n\n# ${title}\n\n${body}\n`;

async function setup(history = true) {
  const root = await mkdtemp(join(tmpdir(), "life-mentor-library-")), vault = join(root, "vault");
  await mkdir(join(vault, "goals"), { recursive: true });
  await mkdir(join(vault, "areas"));
  await mkdir(join(vault, "_templates"));
  await writeFile(join(vault, "goals/run.md"), note("Run", "updated: \"2026-09-01\"\n", "## Why\n\nFeel better."), "utf8");
  await writeFile(join(vault, "goals/diary.md"), note("Diary needle", "ai_access: none\n", "See [[run]]."), "utf8");
  await writeFile(join(vault, "goals/money.md"), note("Money", "ai_access: restricted\n"), "utf8");
  await writeFile(join(vault, "areas/2026-09-01-health.md"), note("Body and mind").replace("type: goal", "type: area"), "utf8");
  await writeFile(join(vault, "_templates/Goal.md"), note("Template"), "utf8");
  await writeFile(join(vault, "AGENTS.md"), "# Agents\n", "utf8");
  if (history) expect(await startHistory(vault)).toBe(true);
  const config: LifeMentorConfig = { version: 1, stateDir: join(root, "state"), timezone: "UTC", vaults: [
    { id: "me", kind: "personal", path: vault, mode: "read-write", ...(history ? { history: "git" as const } : {}), routes: { goal: { folder: "goals", type: "goal", status: "active", area: "health", policy: "auto" } } },
    { id: "other", kind: "work", path: join(root, "missing"), mode: "read-only", routes: {} }
  ] };
  const kernel = new LifeMentor(config);
  const why = async (requestId: string, body: string) => {
    const { sha256, path } = await kernel.readNote("me", "goals/run.md");
    await kernel.applyWrite({ requestId, vaultId: "me", operation: "update_section", route: "goal", targetPath: path, section: "Why", expectedSha256: sha256, body, source: "chat", sourceDate: "2026-10-01" }, { client: { id: "c1", name: "Claude Code" } });
  };
  return { vault, kernel, library: new OwnerLibrary(kernel), why };
}

describe("the owner's library", () => {
  it("lists every note with its lock, names shelves after area notes, and rereads only what changed", async () => {
    const { vault, library } = await setup(false);
    const first = await library.books("me");
    expect(first.books.map(({ path, locked }) => [path, locked])).toEqual([["areas/2026-09-01-health.md", undefined], ["goals/diary.md", "none"], ["goals/money.md", "restricted"], ["goals/run.md", undefined]]);
    expect(first.books.at(-1)).toMatchObject({ title: "Run", type: "goal", area: "health", status: "active", updated: "2026-09-01" });
    expect(first.areas).toEqual({ health: "Body and mind" });
    expect((await library.books("me")).version).toBe(first.version);
    await writeFile(join(vault, "goals/new.md"), note("New"), "utf8");
    await rm(join(vault, "goals/money.md"));
    const second = await library.books("me");
    expect(second.version).not.toBe(first.version);
    expect(second.books.map(({ title }) => title)).toEqual(["Body and mind", "Diary needle", "New", "Run"]);
  });

  it("knows which notes are linked, by path or by name, and notices a new link", async () => {
    const { vault, library } = await setup(false);
    expect((await library.web("me")).links).toEqual([["goals/diary.md", "goals/run.md"]]);
    await writeFile(join(vault, "goals/money.md"), note("Money", "ai_access: restricted\n", "[[goals/Run.md|run]], [[run#Why]], [[money]], [[nowhere]]"), "utf8");
    expect((await library.web("me")).links).toEqual([["goals/diary.md", "goals/run.md"], ["goals/money.md", "goals/run.md"]]);
  });

  it("opens a note with its text, writer, and the notes that mention it, and nothing outside the shelves", async () => {
    const { kernel, library, why } = await setup();
    await why("library-0001", "Sleep better.");
    const open = await library.open("me", "goals/run.md");
    expect(open.body).toContain("Sleep better.");
    expect(open.body).not.toContain("type: goal");
    expect(open.lastWrite).toMatchObject({ by: "Claude Code", source: "chat" });
    expect(open.links.map(({ path }) => path)).toEqual(["goals/diary.md"]);
    // The owner may open what agents cannot; agents still cannot.
    expect((await library.open("me", "goals/diary.md")).locked).toBe("none");
    await expect(kernel.readNote("me", "goals/diary.md", true)).rejects.toThrow(/excluded/);
    for (const path of ["../state/audit.jsonl", "../secret.md", "/etc/hosts.md", "goals/../goals/run.md", "_templates/Goal.md", "AGENTS.md", "goals/none.md"]) await expect(library.open("me", path), path).rejects.toThrow();
  });

  it("searches locked notes for the owner and marks them", async () => {
    const { kernel, library } = await setup(false);
    expect(await library.search("me", "needle")).toMatchObject([{ path: "goals/diary.md", locked: "none" }]);
    expect(await library.search("me", "feel better")).toMatchObject([{ path: "goals/run.md", excerpt: "Feel better." }]);
    expect(await library.search("me", "  ")).toEqual([]);
    expect(await kernel.search("needle", "me", 20, true)).toEqual([]);
  });

  it("shows what a change did, offers undo only for the latest one, and records the undo", async () => {
    const { vault, kernel, library, why } = await setup();
    await kernel.applyWrite({ requestId: "library-0010", vaultId: "me", operation: "create", route: "goal", title: "Swim", body: "Twice a week.", source: "chat", sourceDate: "2026-10-01" });
    await why("library-0011", "First.");
    await why("library-0012", "Second.");
    const before = await library.changes("me");
    expect(before.history).toBe(true);
    expect(before.changes.map(({ requestId, kind, undoable }) => [requestId, kind, undoable])).toEqual([["library-0012", "update_section", true], ["library-0011", "update_section", false], ["library-0010", "create", true]]);
    const lines = (await library.change("me", "library-0012")).diff!;
    expect(lines.filter(({ kind }) => kind !== "same")).toEqual(expect.arrayContaining([{ kind: "remove", text: "First." }, { kind: "add", text: "Second." }]));
    expect((await library.change("me", "library-0010")).diff!.every(({ kind }) => kind === "add")).toBe(true);

    await kernel.undo("library-0012", { apply: true });
    expect(await readFile(join(vault, "goals/run.md"), "utf8")).toContain("First.");
    const after = await library.changes("me", { path: "goals/run.md" });
    expect(after.changes.map(({ kind, by, undone, undoable }) => ({ kind, by, undone, undoable }))).toEqual([
      { kind: "undo", by: "", undone: undefined, undoable: false }, { kind: "update_section", by: "Claude Code", undone: true, undoable: false }, { kind: "update_section", by: "Claude Code", undone: undefined, undoable: true }
    ]);
    expect((await library.change("me", "library-0012", true)).diff!.filter(({ kind }) => kind === "add")).toContainEqual({ kind: "add", text: "First." });
    await expect(library.change("me", "library-9999")).rejects.toThrow(/No change/);
  });

  it("pages through long histories and says when a vault keeps none", async () => {
    const { library, why } = await setup(false);
    for (let index = 0; index < 32; index += 1) await why(`library-page-${index}`, `Version ${index}.`);
    const first = await library.changes("me");
    expect(first).toMatchObject({ history: false, next: expect.any(Number) });
    expect(first.changes).toHaveLength(30);
    expect(first.changes.every(({ undoable }) => !undoable)).toBe(true);
    const second = await library.changes("me", { before: first.next! });
    expect(second.changes.map(({ requestId }) => requestId)).toEqual(["library-page-1", "library-page-0"]);
    expect(second.next).toBeUndefined();
    expect((await library.change("me", "library-page-3")).diff).toBeNull();
  });
});

describe("patches", () => {
  it("keep lines that look like patch headers", () => {
    expect(parsePatch("diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n one\n---- dashes\n+++ plus\n\\ No newline at end of file\n@@ -9 +9 @@\n-a\n")).toEqual([
      { kind: "same", text: "one" }, { kind: "remove", text: "--- dashes" }, { kind: "add", text: "++ plus" }, { kind: "gap", text: "" }, { kind: "remove", text: "a" }
    ]);
  });
});
