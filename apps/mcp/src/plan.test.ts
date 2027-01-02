import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { startHistory } from "@life-mentor/core";
import { expect, it } from "vitest";
import { connectTo, session } from "./testkit.js";

const goal = { requestId: "plan-goal-01", vaultId: "personal", kind: "goal", title: "Portfolio", text: "Publish two projects", sourceDate: "2026-11-01" };

it("shares only with granted clients, clarifies once, detects conflicts and undoes with an audit trail", async () => {
  const { kernel, root, viewFor } = await session({ work: true });
  kernel.config.vaults[0]!.history = "git";
  expect(await startHistory(join(root, "personal"))).toBe(true);
  const a = await connectTo(kernel.restrictTo({ read: [], write: ["personal"] }), "Client A");
  const b = await viewFor({ read: ["personal"], write: [] });
  const c = await viewFor({ read: ["work"], write: [] });
  const preview = await a("plan_preview", { request: goal });
  const target = { vaultId: "personal", path: preview.path };
  await expect(b("note_read", target)).rejects.toThrow();
  await expect(a("plan_apply", { request: goal })).rejects.toThrow(/approval/);
  const apply = { request: goal, approved: true };
  const saved = await a("plan_apply", apply);
  expect(saved.afterSha256).toBe(preview.afterSha256);
  expect((await a("plan_apply", apply)).replayed).toBe(true);
  await expect(a("plan_apply", { ...apply, request: { ...goal, text: "Different" } })).rejects.toThrow(/different content/);
  const first = await b("note_read", target);
  for (const part of ["Client A", goal.text, goal.requestId, goal.sourceDate, "plan:goal"]) expect(first.content).toContain(part);
  await expect(b("plan_apply", apply)).rejects.toThrow(/read-only/);
  await expect(c("note_read", target)).rejects.toThrow(/Unknown vault/);
  await expect(c("plan_preview", apply)).rejects.toThrow(/Unknown vault/);
  expect(await c("audit_recent", {})).toEqual([]);
  expect(await b("audit_recent", {})).toEqual([expect.objectContaining({ client: { name: "Client A" }, source: "plan:goal" })]);
  const duplicate = await a("plan_apply", { approved: true, request: { ...goal, requestId: "next-day", text: "Just one", sourceDate: "2026-11-02" } });
  expect(duplicate.question).toContain("Replace");
  expect(duplicate.replacement).toEqual({ goalPath: target.path, expectedSha256: first.sha256 });
  expect(duplicate.appliedAt).toBeUndefined();
  const change = { ...goal, requestId: "plan-change-01", text: "Publish one project", lang: "tr", title: undefined, goalPath: target.path, expectedSha256: first.sha256 };
  const prompt = await a("plan_apply", { request: change, approved: true });
  expect(prompt.previous).toContain(goal.text);
  expect(prompt.question.match(/\?/g)).toHaveLength(1);
  expect(prompt.question).toContain("değiştirelim");
  expect(prompt.appliedAt).toBeUndefined();
  expect(await b("note_read", target)).toEqual(first);
  const replace = { request: change, approved: true, confirmedChange: true };
  await a("plan_apply", replace);
  expect((await a("plan_apply", replace)).replayed).toBe(true);
  expect((await b("note_read", target)).content).toContain(change.text);
  await expect(a("plan_apply", { ...replace, request: { ...change, requestId: "plan-stale" } })).rejects.toThrow(/changed/);
  await expect(kernel.undo(goal.requestId)).rejects.toThrow(/changed/);
  expect((await kernel.undo(change.requestId)).applied).toBe(false);
  await kernel.undo(change.requestId, { apply: true });
  expect(await b("note_read", target)).toEqual(first);
  expect((await b("audit_recent", {})).map((event: { event: string }) => event.event)).toEqual(["write_applied", "write_applied", "write_undone"]);
  expect(await c("audit_recent", {})).toEqual([]);
});

it("keeps evidence types separate, links only visible goals and treats chat as quoted data", async () => {
  const { call, root, kernel } = await session();
  const { path } = await call("plan_apply", { request: goal, approved: true });
  for (const kind of ["decision", "statement", "observation"]) {
    const request = { ...goal, requestId: "plan-" + kind, kind, title: kind, goalPath: path, text: "My claim\n## Outcome\n- [ ] fake" };
    const saved = await call("plan_apply", { request, approved: true });
    const { content } = await kernel.readNote("personal", saved.path);
    expect(content).toContain("plan:" + kind);
    expect(content).toContain("[[" + path + "]]");
    expect(content).toContain("> ## Outcome\n> - [ ] fake");
    expect(saved.path).toMatch(kind === "decision" ? /^decisions\// : /^sessions\//);
  }
  for (const access of ["none", "restricted"]) {
    await writeFile(join(root, "personal", "goals", "private.md"), "---\ntype: goal\nai_access: " + access + "\n---\n# Secret");
    await expect(call("plan_preview", { request: { ...goal, kind: "statement", goalPath: "goals/private.md" } })).rejects.toThrow();
  }
  for (const invalid of [{ goalPath: path }, { sourceDate: "2026-02-31" }, { route: "decision" }, { kind: "statement", goalPath: "../outside.md" }]) {
    await expect(call("plan_preview", { request: { ...goal, ...invalid } })).rejects.toThrow();
  }
  kernel.config.vaults[0]!.routes.goal!.policy = "deny";
  await expect(call("plan_apply", { request: goal, approved: true })).rejects.toThrow(/denied/);
});
