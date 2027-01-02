import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { LifeMentor, Mentorships, startHistory } from "@life-mentor/core";
import { session, connectTo } from "./testkit.js";

const vaultId = "personal", date = "2027-01-04";
async function fixture() {
  const { kernel: base, root } = await session({ work: true });
  const kernel = new LifeMentor(base.config, { now: () => new Date(date + "T13:00Z") });
  const call = await connectTo(kernel, "mentor");
  const goal = await call("plan_apply", { request: { requestId: "goal-placement", vaultId, kind: "goal", title: "Interview", text: "Pass the interview", sourceDate: date }, approved: true });
  let count = 0;
  const id = () => "learning-" + ++count;
  async function room(title: string, body = "## Roadmap\n\n## Practice\n\n## Notes\n\nKeep this.") {
    const note = await call("write_apply", { request: { vaultId, operation: "create", route: "mentorship", title, body, requestId: id(), source: "fixture", sourceDate: date } });
    const get = () => call("learning_get", { vaultId, roomPath: note.path, lang: "tr" });
    const request = async (change: unknown) => ({ vaultId, roomPath: note.path, expectedSha256: (await get()).sha256, requestId: id(), date, change });
    const save = async (change: unknown) => call("learning_save", { request: await request(change), apply: true });
    const place = (track: string, answers: string[]) => save({ type: "place", track, answers, goalPath: goal.path, lang: "tr" });
    return { get, request, save, place, path: note.path };
  }
  const week = async (change: unknown) => call("week_save", { request: { vaultId, date, requestId: id(), expectedSha256: (await kernel.week(vaultId)).sha256 ?? undefined, change }, apply: true });
  return { room, week, call, goal, kernel, root };
}

it.each([["sql", "3", "0"], ["english", " Works ", "LED"]])("places %s learners by the first missing prerequisite with no mastery claims", async (track, one, two) => {
  const { room, goal, kernel, call } = await fixture();
  const beginner = await room("Beginning"), advanced = await room("Advanced", "## Yol haritası\n\n## Notlar\n\nKeep this.");
  const prompts = (await advanced.get()).diagnostics;
  expect(prompts).toHaveLength(2);
  expect(JSON.stringify(prompts)).not.toContain("accepted");
  await beginner.place(track, ["wrong", two]);
  await advanced.place(track, [one, two]);
  const a = (await beginner.get()).plan, b = (await advanced.get()).plan;
  expect(a.start).toBe(0);
  expect(b.start).toBe(2);
  expect(a.next.title).not.toBe(b.next.title);
  expect(b.verified).toBe(false);
  for (const s of b.stages) expect(s).toMatchObject({ goalPath: goal.path, prerequisite: expect.any(String), output: expect.any(String), minutes: expect.any(Number), criterion: expect.any(String), review: expect.any(String) });
  const read = await kernel.readNote(vaultId, advanced.path);
  expect(read.content).toContain("Keep this.");
  expect(read.content).toContain("## Yol haritası");
  expect((await new Mentorships(kernel).get(vaultId, advanced.path)).nextAction).toBe(b.next.output);
  expect((await call("mentor_today", { vaultId })).mentorships).toContainEqual(expect.objectContaining({ path: advanced.path, nextAction: b.next.output }));
  const unknown = await room("Unknown");
  await unknown.place(track, []);
  expect((await unknown.get()).plan).toMatchObject({ assessment: "unknown", start: 0, verified: false, results: [null, null] });
  const partial = await room("Partial");
  await partial.place(track, [one, ""]);
  expect((await partial.get()).plan).toMatchObject({ start: 1, results: [true, null] });
});

it("reflows only pending estimates, charges booked time once and preserves history through explicit skips", async () => {
  const { room, week, kernel, goal } = await fixture();
  const sql = await room("SQL");
  await sql.place("sql", []);
  expect((await sql.get()).plan.next.allocation).toBeNull();
  for (const start of ["16:00", "18:00"]) await week({ type: "block", id: start.slice(0, 2), date, start, minutes: 45 });
  const initial = (await sql.get()).plan;
  await expect(sql.save({ type: "skip", id: initial.next.id })).rejects.toThrow();
  await expect(sql.save({ type: "cover", id: initial.stages[2].id })).rejects.toThrow(/current/);
  await sql.save({ type: "cover", id: initial.next.id });
  const before = await sql.get();
  expect(before.plan.stages[0].status).toBe("covered");
  expect(before.plan.stages[2].allocation).toBe(55);
  await week({ type: "cancel", id: "18" });
  const after = await sql.get();
  expect(after.sha256).toBe(before.sha256);
  expect(after.plan.stages[0]).toEqual(before.plan.stages[0]);
  expect(after.plan.stages[2].allocation).toBe(10);
  const next = after.plan.next;
  await week({ type: "action", id: next.id, roomPath: sql.path, goalPath: goal.path, title: next.output, minutes: 35 });
  const scheduled = (await sql.get()).plan;
  expect(scheduled.next.booked).toBe(true);
  expect(scheduled.stages[2].allocation).toBe(10);
  await sql.save({ type: "skip", id: next.id, confirmed: true });
  const end = (await sql.get()).plan;
  expect(end.stages[1].status).toBe("skipped");
  expect(end.next.id).toBe(initial.stages[2].id);
  expect(end.verified).toBe(false);
  expect(await new Mentorships(kernel).get(vaultId, sql.path)).toMatchObject({ total: 3, done: 1, nextAction: end.next.output });
  expect((await kernel.readNote(vaultId, goal.path)).sha256).toBe(goal.afterSha256);
});

it("preserves legacy plans and enforces preview, replay, permissions, stale writes and undo", async () => {
  const { room, goal, call, kernel, root } = await fixture();
  const legacy = await room("Legacy", "## Roadmap\n\n- [ ] Existing plan");
  await expect(legacy.place("sql", [])).rejects.toThrow(/empty roadmap/);
  const sql = await room("SQL");
  kernel.config.vaults[0]!.history = "git";
  expect(await startHistory(join(root, vaultId))).toBe(true);
  const request = await sql.request({ type: "place", goalPath: goal.path, track: "sql", lang: "en", answers: ["3"] });
  const preview = await call("learning_save", { request });
  expect(preview.proposal.start).toBe(1);
  expect((await sql.get()).plan).toBeNull();
  const apply = { request, apply: true };
  expect((await call("learning_save", apply)).afterSha256).toBe(preview.afterSha256);
  expect((await call("learning_save", apply)).replayed).toBe(true);
  const reader = await connectTo(kernel.restrictTo({ read: [vaultId], write: [] }));
  await expect(reader("learning_save", apply)).rejects.toThrow(/read-only/);
  const other = await connectTo(kernel.restrictTo({ read: ["work"], write: [] }));
  await expect(other("learning_get", { vaultId, roomPath: sql.path })).rejects.toThrow(/Unknown vault/);
  await expect(call("learning_save", { request: { ...request, requestId: "stale-request" }, apply: true })).rejects.toThrow(/changed/);
  await kernel.undo(request.requestId, { apply: true });
  expect((await sql.get()).empty).toBe(true);
  await writeFile(join(root, vaultId, "goals/hidden.md"), "---\ntype: goal\nai_access: restricted\n---\n# Hidden");
  await expect(sql.save({ type: "place", track: "english", lang: "en", answers: [], goalPath: "goals/hidden.md" })).rejects.toThrow(/restricted/);
});

it("supports goal-specific diagnostics without storing answer keys", async () => {
  const { room, goal, kernel } = await fixture();
  const topic = await room("Arithmetic");
  const stage = { prerequisite: "Numbers", output: "Two sums", criterion: "2/2", minutes: 15, review: "In 3 days" };
  const custom = { checks: [{ prompt: "17 + 8", accepted: ["25"] }], stages: [{ ...stage, title: "Addition" }, { ...stage, title: "Carry" }] };
  await topic.save({ type: "place", track: "custom", lang: "en", answers: ["25"], goalPath: goal.path, custom });
  expect((await topic.get()).plan.next.title).toBe("Carry");
  expect((await kernel.readNote(vaultId, topic.path)).content).not.toContain("accepted");
});
