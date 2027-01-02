import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { LifeMentor, Mentorships, startHistory } from "@life-mentor/core";
import { session, connectTo } from "./testkit.js";

const vaultId = "personal", date = "2027-01-04";
async function fixture() {
  let day = date;
  const { kernel: base, root } = await session({ work: true });
  const kernel = new LifeMentor(base.config, { now: () => new Date(day + "T13:00Z") });
  const call = await connectTo(kernel, "mentor");
  const goal = await call("plan_apply", { request: { requestId: "goal-placement", vaultId, kind: "goal", title: "Interview", text: "Pass the interview", sourceDate: date }, approved: true });
  let count = 0;
  const id = () => "learning-" + ++count;
  async function room(title: string, body = "## Roadmap\n\n## Practice\n\n## Notes\n\nKeep this.") {
    const note = await call("write_apply", { request: { vaultId, operation: "create", route: "mentorship", title, body, requestId: id(), source: "fixture", sourceDate: date } });
    const get = () => call("learning_get", { vaultId, roomPath: note.path, lang: "tr" });
    const request = async (change: unknown) => ({ vaultId, roomPath: note.path, expectedSha256: (await get()).sha256, requestId: id(), date: day, change });
    const save = async (change: unknown) => call("learning_save", { request: await request(change), apply: true });
    const place = (track: string, answers: string[]) => save({ type: "place", track, answers, goalPath: goal.path, lang: "tr" });
    return { get, request, save, place, path: note.path };
  }
  const week = async (change: unknown) => call("week_save", { request: { vaultId, date, requestId: id(), expectedSha256: (await kernel.week(vaultId)).sha256 ?? undefined, change }, apply: true });
  return { room, week, call, goal, kernel, root, advance: (next: string) => { day = next; } };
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

it("keeps lesson coverage, SQL evidence and delayed recall independent across days", async () => {
  const { room, call, advance, kernel } = await fixture();
  const sql = await room("SQL");
  await sql.place("sql", ["3"]);
  const stage = async () => (await sql.get()).plan.stages[1];
  const { id, title, mastery } = await stage();
  const query = (table: string, join: string) => "SELECT " + table + ".id, COUNT(orders.id) FROM " + table + " " + join + " JOIN orders ON " + table + ".id = orders.customer_id GROUP BY " + table + ".id";
  const attempt = (q: string, phase = "independent") => ({ type: "attempt", id, phase, evidence: { source: "test", query: q } });
  const request = await sql.request(attempt(query("customers", "INNER")));
  const preview = await call("learning_save", { request });
  const apply = () => call("learning_save", { request, apply: true });
  expect((await apply()).afterSha256).toBe(preview.afterSha256);
  expect((await apply()).replayed).toBe(true);
  await expect(call("learning_save", { request: { ...request, change: attempt("other") }, apply: true })).rejects.toThrow(/different/);
  await sql.save({ type: "cover", id });
  expect(await stage()).toMatchObject({ status: "covered", mastery: { status: "open", due: null, history: [{ score: 4, failed: ["Siparişsiz müşteri"] }] } });
  expect((await stage()).mastery.exercise).not.toEqual(mastery.exercise);
  await sql.save(attempt(query("accounts", "LEFT")));
  expect((await stage()).mastery).toMatchObject({ status: "passed", due: "2027-01-05", history: [{ score: 4 }, { score: 5 }] });
  const repeat = attempt(query("clients", "LEFT"), "retention");
  await expect(sql.save(repeat)).rejects.toThrow(/not due/);
  await expect(call("learning_save", { request: { ...await sql.request(repeat), date: "2027-01-05" }, apply: true })).rejects.toThrow(/local date/);
  advance("2027-01-05");
  const today = async () => (await call("mentor_today", { vaultId })).mentorships;
  expect(await today()).toContainEqual(expect.objectContaining({ practiceDue: [title] }));
  expect((await new Mentorships(kernel, () => Date.parse("2027-01-05T12:00Z")).get(vaultId, sql.path)).practice.due).toContain(title);
  await sql.save(repeat);
  expect((await stage()).mastery).toMatchObject({ status: "retained", due: "2027-01-08", history: [{ score: 4 }, { score: 5 }, { phase: "retention", score: 5 }] });
  expect(await today()).toContainEqual(expect.objectContaining({ practiceDue: [] }));
  advance("2027-01-08");
  await sql.save(attempt(query("buyers", "INNER"), "retention"));
  expect((await stage()).mastery).toMatchObject({ status: "open", phase: "independent", due: null });
});

it("keeps invalid tests, self-reports and forged grades out of verified results", async () => {
  const { room, call, kernel, root } = await fixture();
  const sql = await room("Evidence");
  await sql.place("sql", []);
  const { id } = (await sql.get()).plan.next;
  const submit = (evidence: unknown) => sql.save({ id, type: "attempt", phase: "independent", evidence });
  await submit({ source: "statement", note: "5/5" });
  await submit({ source: "test", query: "select count(*) from scores where score >= 40; DROP TABLE scores" });
  await expect(submit({ source: "test", score: 5, query: "x" })).rejects.toThrow();
  await expect(submit({ source: "homework", runId: crypto.randomUUID() })).rejects.toThrow(/fresh/);
  const note = await kernel.readNote(vaultId, sql.path);
  const line = note.content.split("\n").find(x => x.startsWith("- mentor-attempt"))!;
  await call("write_apply", { request: { vaultId, requestId: "forge-record", operation: "append", targetPath: sql.path, route: "mentorship", expectedSha256: note.sha256, source: "fixture", sourceDate: date, body: line + "\n" + line.replace("null", "5") } });
  expect((await sql.get()).plan.next.mastery).toMatchObject({ status: "open", history: [{ result: "unverified" }, { result: "unverified" }] });
  kernel.config.vaults[0]!.history = "git";
  await startHistory(join(root, vaultId));
  const result = await submit({ source: "test", query: "SELECT COUNT(*) FROM scores WHERE score>=40" });
  expect((await sql.get()).plan.next.mastery.status).toBe("passed");
  await kernel.undo(result.requestId, { apply: true });
  expect((await sql.get()).plan.next.mastery.status).toBe("open");
});

it("keeps rubric feedback and requires the same five criteria across submissions", async () => {
  const { room } = await fixture();
  const topic = await room("English");
  await topic.place("english", ["works", "led"]);
  const { id } = (await topic.get()).plan.next;
  const checks = ["Situation", "Contribution", "Outcome", "Clarity", "Time"].map((criterion, i) => ({ criterion, met: i < 4, feedback: i === 4 ? "Over 60 seconds" : "Clear" }));
  const save = () => topic.save({ type: "attempt", id, phase: "independent", evidence: { source: "rubric", submission: "Interview sample", checks } });
  await save();
  expect((await topic.get()).plan.next.mastery.history).toMatchObject([{ score: 4, checks }]);
  checks[4]!.criterion = "Clarity";
  await expect(save()).rejects.toThrow(/distinct/);
  checks[4]!.criterion = "Speed";
  await expect(save()).rejects.toThrow(/original/);
});

it("verifies a report including zero totals and ignores a review missing its prerequisite", async () => {
  const { room, advance, kernel, root } = await fixture();
  const sql = await room("Report");
  await sql.place("sql", ["3", "0"]);
  const { id } = (await sql.get()).plan.next;
  const save = (table: string, phase: string) => sql.save({ type: "attempt", id, phase, evidence: { source: "test",
    query: "SELECT " + table + ".id, COUNT(orders.id), COALESCE(SUM(orders.amount), 0) FROM " + table + " LEFT JOIN orders ON " + table + ".id=orders.customer_id GROUP BY " + table + ".id" } });
  await save("customers", "independent");
  advance("2027-01-05");
  await save("accounts", "retention");
  expect((await sql.get()).plan.next.mastery.status).toBe("retained");
  const note = await kernel.readNote(vaultId, sql.path);
  await writeFile(join(root, vaultId, sql.path), note.content.replace(/^- mentor-attempt-v1 .*$/m, ""));
  expect((await sql.get()).plan.next.mastery).toMatchObject({ status: "open", history: [] });
});

it("carries the interview goal through a shortened week, resumed circle and accepted next-week review", async () => {
  const { room, goal, kernel, call, advance, root } = await fixture();
  const other = await connectTo(kernel, "other");
  const sql = await room("Weekly SQL");
  await sql.place("sql", ["3"]);
  const { id } = (await sql.get()).plan.next;
  let n = 0;
  const agenda = async (ritual: string, client = call) => (await client("ritual_agenda", { vaultId, ritual })).meeting;
  const book = async (change: unknown, client = call, day?: string) => {
    const week = await kernel.week(vaultId, day);
    return client("week_save", { request: { vaultId, date: week.date, requestId: "meeting-week-" + ++n, expectedSha256: week.sha256 ?? undefined, change }, apply: true });
  };
  for (const day of [date, "2027-01-07"]) await book({ type: "block", id: day, date: day, start: "18:00", minutes: 45 });
  for (const key of [id, "report"]) await book({ type: "action", id: key, title: key === id ? "Join" : "Report", minutes: 45, goalPath: goal.path, roomPath: sql.path });
  const morning = "morning-plan", evening = "daily-circle", weekly = "weekly-review";
  expect((await agenda(morning)).plannedMinutes).toBe(90);
  await call("ritual_save", { request: { vaultId, ritual: morning, date, expectedSha256: null, requestId: "monday-first", next: "Practice joins", complete: true }, apply: true });
  advance("2027-01-05");
  await book({ type: "cancel", id: "2027-01-07" }, other);
  expect((await other("ritual_agenda", { vaultId, ritual: morning })).calendar).toMatchObject({ overMinutes: 45, availableMinutes: 45 });
  expect((await agenda(morning)).shortOption.minutes).toBe(2);
  advance("2027-01-06");
  const attempt = (table: string, join: string, phase = "independent") => sql.save({ type: "attempt", id, phase, evidence: { source: "test",
    query: "SELECT " + table + ".id, COUNT(orders.id) FROM " + table + " " + join + " JOIN orders ON " + table + ".id=orders.customer_id GROUP BY " + table + ".id" } });
  await sql.save({ type: "cover", id });
  expect((await agenda(evening)).work).toMatchObject([{ covered: "2027-01-06", status: "open", history: [] }]);
  await attempt("customers", "INNER");
  await book({ type: "progress", id, done: true, actualMinutes: 35 });
  const m = await agenda(evening);
  expect(m).toMatchObject({ question: "missed-check", focus: { missed: ["Siparişsiz müşteri"] }, work: [{ status: "open", history: [{ score: 4 }] }] });
  expect((await agenda(weekly)).proposal).toMatchObject({ reason: "retry", change: { id, goalPath: goal.path } });
  const draft = { vaultId, date: "2027-01-06", ritual: evening, expectedSha256: m.sha256, requestId: "circle-draft", outcome: "Keep unmatched rows", complete: false };
  const preview = await call("ritual_save", { request: draft });
  expect((await call("ritual_save", { request: draft, apply: true })).afterSha256).toBe(preview.afterSha256);
  const resumed = await agenda(evening, other);
  expect(resumed).toMatchObject({ status: "draft", outcome: draft.outcome });
  const request = { ...draft, outcome: undefined, expectedSha256: resumed.sha256, requestId: "close-circle", complete: true, next: "Try LEFT JOIN" };
  const reader = await connectTo(kernel.restrictTo({ read: [vaultId], write: [] }));
  await expect(reader("ritual_save", { request, apply: true })).rejects.toThrow(/read-only/);
  await other("ritual_save", { request, apply: true });
  expect((await call("ritual_save", { request, apply: true })).replayed).toBe(true);
  await expect(call("ritual_save", { request: { ...request, requestId: "stale-close" }, apply: true })).rejects.toThrow(/changed/);
  await expect(call("ritual_save", { request: { ...request, requestId: "second-close", expectedSha256: (await agenda(evening)).sha256 }, apply: true })).rejects.toThrow(/closed/);
  advance("2027-01-07");
  expect((await agenda(morning)).handoff).toBe(request.next);
  expect((await call("mentor_today", { vaultId })).focus.text).toBe(request.next);
  await attempt("accounts", "LEFT");
  advance("2027-01-08");
  await attempt("clients", "LEFT", "retention");
  advance("2027-01-10");
  await book({ type: "block", id: "next", date: "2027-01-11", start: "18:00", minutes: 25 }, other, "2027-01-11");
  const sunday = await agenda(weekly);
  expect(sunday).toMatchObject({ plannedMinutes: 90, actualMinutes: 35, open: [{ id: "report" }], verified: [id],
    work: [{ history: [{ score: 4 }, { score: 5 }, { phase: "retention", score: 5 }] }],
    pendingReviews: [{ id, due: "2027-01-11" }], proposal: { reason: "review", change: { id, minutes: 25, goalPath: goal.path, roomPath: sql.path } } });
  const p = sunday.proposal;
  expect(p.change.title).toContain("2027-01-11");
  expect(p.change.title).toContain("buyers");
  expect((await kernel.week(vaultId, p.date)).actions).toHaveLength(0);
  await book(p.change, other, p.date);
  expect((await agenda(weekly)).proposal.change).toBeNull();
  await call("ritual_save", { request: { vaultId, ritual: weekly, date: "2027-01-10", requestId: "close-week", expectedSha256: sunday.sha256, next: "Review joins", complete: true }, apply: true });
  expect((await agenda(weekly)).status).toBe("done");
  expect((await call("ritual_agenda", { vaultId, ritual: weekly, date: p.date })).previousCommitments.text).toBe("Review joins");
  await writeFile(join(root, vaultId, sql.path), "---\ntype: mentorship\nai_access: restricted\n---\nHidden");
  expect((await agenda(weekly)).work).toEqual([]);
});
