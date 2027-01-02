import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { LifeMentor, formatToday, startHistory, todaySummary } from "@life-mentor/core";
import { connectTo, session } from "./testkit.js";

const vaultId = "personal", date = "2026-12-28";
async function setup() {
  const { kernel: base, root } = await session({ work: true });
  const kernel = new LifeMentor(base.config, { now: () => new Date(date + "T08:00:00Z") });
  const a = await connectTo(kernel, "A"), b = await connectTo(kernel, "B");
  const week = () => b("week_get", { vaultId, lang: "tr" });
  let counter = 0;
  const request = async (change: unknown) => ({
    vaultId, date, requestId: "week-test-" + ++counter, change, expectedSha256: (await week()).sha256 ?? undefined
  });
  const save = async (change: unknown) => a("week_save", { request: await request(change), apply: true });
  return { root, kernel, a, b, week, request, save };
}

const block = { type: "block", id: "mon", date, start: "18:00", minutes: 45 };
it("resumes partial interviews across clients and local weeks without copying time or assuming proficiency", async () => {
  const { kernel, a, b, week, save } = await setup();
  expect((await week()).availableMinutes).toBeNull();
  await save({ type: "interview", answers: { outcome: "Backend interview", level: "Beginner" } });
  expect((await week()).missing).toEqual(["duration", "cadence"]);
  const before = await week();
  await b("week_save", { request: { vaultId, date, requestId: "week-more", expectedSha256: before.sha256, change: { type: "interview", answers: { duration: "3 months", cadence: "weekly" } } }, apply: true });
  expect((await week()).firstStep).toContain("başarı ölçütü");
  expect((await a("week_get", { vaultId })).missing).toEqual([]);
  await save(block);
  const now = () => new Date("2027-01-03T22:00:00Z");
  const west = await new LifeMentor({ ...kernel.config, timezone: "America/New_York" }, { now }).week(vaultId);
  const east = await new LifeMentor({ ...kernel.config, timezone: "Europe/Istanbul" }, { now }).week(vaultId);
  expect(west).toMatchObject({ week: "2026-W53", availableMinutes: 45 });
  expect(east).toMatchObject({ week: "2027-W01", start: "2027-01-04", answers: west.answers, availableMinutes: null, missing: [] });
});

it("counts one action once across a goal, room, today and meetings, keeping both options open", async () => {
  const { kernel, a, b, save, week, root } = await setup();
  const goal = await a("plan_apply", { request: { vaultId, requestId: "calendar-goal", sourceDate: date, kind: "goal", title: "Career", text: "Interview" }, approved: true });
  const roomPath = "mentorships/sql.md";
  await writeFile(join(root, "personal", roomPath), "---\ntype: mentorship\nstatus: active\nai_access: context\n---\n# SQL");
  await save(block);
  await save({ ...block, id: "thu", date: "2026-12-31" });
  await save({ type: "action", id: "join", title: "Write a JOIN", minutes: 90, goalPath: goal.path, roomPath });
  expect(await week()).toMatchObject({ availableMinutes: 90, plannedMinutes: 90, overMinutes: 0 });
  expect((await week()).next).toMatchObject({ id: "join", minutes: 45 });
  await save({ type: "cancel", id: "thu" });
  for (const view of [await week(), (await a("mentor_today", { vaultId })).calendar,
    ...await Promise.all(["daily-circle", "weekly-review", "morning-plan"].map(async ritual => (await b("ritual_agenda", { vaultId, ritual })).calendar))]) {
    expect(view).toMatchObject({ remainingMinutes: 45, plannedMinutes: 90, overMinutes: 45, actualMinutes: 0,
      actions: [{ id: "join", roomPath, goalPath: goal.path, deferred: false }], suggestions: [{ id: "join", defer: true, shrinkToMinutes: 45 }] });
  }
  expect(formatToday(await todaySummary(kernel, vaultId), "tr")).toContain("45 dk fazla");
  await save({ type: "adjust", id: "join", choice: "shrink", minutes: 45 });
  await save({ type: "buffer", minutes: 5 });
  await save({ type: "progress", id: "join", actualMinutes: 15, done: false });
  expect(await week()).toMatchObject({ availableMinutes: 45, bufferMinutes: 5, plannedMinutes: 45, actualMinutes: 15, remainingMinutes: 25, overMinutes: 5 });
  await save({ type: "adjust", id: "join", choice: "defer" });
  expect(await week()).toMatchObject({ plannedMinutes: 0, actualMinutes: 15, overMinutes: 0, actions: [{ deferred: true }] });
  expect((await kernel.readNote(vaultId, goal.path)).sha256).toBe(goal.afterSha256);
});

it("rejects conflicts, overlaps, private links, cross-week and invalid changes and preserves audited undo", async () => {
  const { kernel, root, a, request, save, week } = await setup();
  kernel.config.vaults[0]!.history = "git";
  expect(await startHistory(join(root, "personal"))).toBe(true);
  const initial = await request(block);
  const preview = await a("week_save", { request: initial });
  expect(preview.preview).toContain("18:00");
  expect((await week()).sha256).toBeNull();
  const apply = (input: unknown) => a("week_save", { request: input, apply: true });
  await apply(initial);
  expect((await apply(initial)).replayed).toBe(true);
  const stale = await request({ type: "buffer", minutes: 5 });
  await save({ type: "buffer", minutes: 10 });
  await expect(apply(stale)).rejects.toThrow(/changed/);
  for (const invalid of [{ ...block, id: "overlap", start: "18:15" }, { ...block, date: "2027-01-04", id: "future" },
    { ...block, id: "late", start: "23:30" }, { type: "cancel", id: "missing" }, { type: "buffer", minutes: -1 }]) await expect(save(invalid)).rejects.toThrow();
  await writeFile(join(root, "personal/goals/hidden.md"), "---\ntype: goal\nai_access: restricted\n---\n# Hidden");
  await expect(save({ type: "action", id: "hidden", title: "Read", minutes: 1, goalPath: "goals/hidden.md" })).rejects.toThrow(/restricted/);
  const denied = await connectTo(kernel.restrictTo({ read: ["work"], write: [] }));
  await expect(denied("week_get", { vaultId })).rejects.toThrow(/Unknown vault/);
  const reader = await connectTo(kernel.restrictTo({ read: [vaultId], write: [] }));
  await expect(reader("week_save", { request: initial, apply: true })).rejects.toThrow(/read-only/);
  const cancel = await request({ type: "cancel", id: "mon" });
  await apply(cancel);
  expect((await apply(cancel)).replayed).toBe(true);
  expect((await week()).availableMinutes).toBe(0);
  expect(await kernel.recentAudit()).toHaveLength(3);
  await kernel.undo(cancel.requestId, { apply: true });
  expect((await week()).availableMinutes).toBe(45);
});

it("rejects nonexistent local starts and keeps the ISO week stable across daylight saving", async () => {
  const { kernel } = await session();
  kernel.config.timezone = "America/New_York";
  const call = await connectTo(kernel);
  const sunday = "2026-03-08";
  const request = { vaultId, date: sunday, requestId: "week-dst-test", change: { ...block, date: sunday, start: "02:30" } };
  await expect(call("week_save", { request, apply: true })).rejects.toThrow(/does not exist/);
  request.change.start = "03:30";
  await call("week_save", { request, apply: true });
  expect(await kernel.week(vaultId, sunday)).toMatchObject({ start: "2026-03-02", availableMinutes: 45 });
  expect((await kernel.week(vaultId, "2026-03-09")).availableMinutes).toBeNull();
});
