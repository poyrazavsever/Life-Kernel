import { z } from "zod";
import type { CalendarWeek, LifeMentor, WriteContext, WriteRequest } from "./index.js";
import { attempts, mastery } from "./assessment.js";
import { learningPath } from "./learning.js";
import { readFrontmatter } from "./frontmatter.js";
import { addDays } from "./time.js";
import { periodRange } from "./periods.js";

export const MeetingKind = z.enum(["morning-plan", "daily-circle", "weekly-review"]);
type Kind = z.infer<typeof MeetingKind>;
const line = z.string().trim().min(1).max(500).regex(/^[^\r\n]+$/);
const entry = z.strictObject({
  ritual: MeetingKind, date: z.iso.date(), outcome: line.optional(), next: line.optional(), complete: z.boolean()
});
export const MeetingRequest = entry.extend({
  vaultId: z.string().min(1), requestId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/),
  expectedSha256: z.string().regex(/^[a-f0-9]{64}$/).nullable()
});
const prefix = "- mentor-meeting-v1 ";
const fields = { "morning-plan": "morning_plan", "daily-circle": "circle", "weekly-review": "status" };

export function meetingRecord(content: string, ritual: Kind) {
  let outcome = "", next = "";
  for (const row of content.split(/\r?\n/)) {
    if (!row.startsWith(prefix)) continue;
    let value: unknown;
    try { value = JSON.parse(row.slice(prefix.length)); } catch { continue; }
    const parsed = entry.safeParse(value);
    if (!parsed.success || parsed.data.ritual !== ritual) continue;
    outcome = parsed.data.outcome ?? outcome;
    next = parsed.data.next ?? next;
  }
  const marker = readFrontmatter(content)?.[fields[ritual]];
  const status = marker === (ritual === "weekly-review" ? "complete" : "done") ? "done"
    : marker === "skipped" ? "skipped" : outcome || next ? "draft" : "new";
  return { status, outcome, next };
}

const target = (kernel: LifeMentor, vault: string, ritual: Kind, date: string) =>
  ritual === "weekly-review" ? kernel.periodNote(vault, { period: "week", date }) : kernel.dailyNote(vault, date);

export async function saveMeeting(kernel: LifeMentor, raw: unknown, context: WriteContext, options: {
  apply?: boolean; approved?: boolean; write?: (request: WriteRequest) => Promise<unknown>
} = {}) {
  const { vaultId, requestId, expectedSha256, ...event } = MeetingRequest.parse(raw);
  const { ritual, date, complete, outcome, next } = event;
  const note = await target(kernel, vaultId, ritual, date);
  // Construct the same request on retry, even if the original write created or closed the note.
  if ((note.exists ? note.sha256 : null) === expectedSha256) {
    const record = meetingRecord(note.exists ? note.content : "", ritual);
    if (["done", "skipped"].includes(record.status)) throw new Error("Meeting already closed.");
    if (!complete && !outcome && !next) throw new Error("Supply a result or next step.");
    if (complete && !(next || record.next)) throw new Error("Choose a next step before closing.");
  }
  const request: WriteRequest = {
    vaultId, requestId, route: note.route, source: "meeting:" + ritual, sourceDate: date, approved: !!options.approved,
    body: prefix + JSON.stringify(event),
    ...(complete ? { fields: { [fields[ritual]]: ritual === "weekly-review" ? "complete" : "done" } } : {}),
    ...(expectedSha256 ? { operation: "append", expectedSha256, targetPath: note.path } : { operation: "create", title: note.key })
  };
  if (!options.apply) return kernel.previewWrite(request);
  return options.write ? options.write(request) : kernel.applyWrite(request, context);
}

async function learningWork(kernel: LifeMentor, vault: string, start: string, date: string) {
  const rooms = await kernel.listNotes(vault, { type: "mentorship", limit: 500 });
  const work = [];
  for (const room of rooms) {
    const note = await kernel.readNote(vault, room.path).catch(() => null);
    if (!note?.content.includes("mentor-path-v1 ")) continue;
    let plan;
    try { plan = learningPath(note.content); } catch { continue; }
    if (!plan || !await kernel.readNote(vault, plan.goalPath).catch(() => null)) continue;
    const events = (await attempts(kernel, vault, room.path, note.content)).filter(e => e.date <= date);
    for (const [index, stage] of plan.stages.entries()) {
      const state = mastery(plan, index, events, date);
      const history = state.history.filter(e => e.date >= start);
      const last = state.history.filter(e => e.score !== null).at(-1);
      const covered = stage.status === "covered" && stage.closedOn && stage.closedOn >= start && stage.closedOn <= date ? stage.closedOn : null;
      if (!covered && !history.length && !state.due && last?.result !== "failed") continue;
      const missed = last?.failed ?? last?.checks?.filter(c => !c.met).map(c => c.criterion) ?? [];
      work.push({ covered, id: stage.id, title: stage.title, goalPath: plan.goalPath, roomPath: room.path, minutes: stage.minutes,
        status: state.status, due: state.due, exercise: state.exercise, missed, latest: last ? { date: last.date, source: last.source, score: last.score } : null,
        history: history.map(({ date, source, score, result, phase }) => ({ date, source, score, result, phase })) });
    }
  }
  return work.sort((a,b) => (b.history.at(-1)?.date ?? "").localeCompare(a.history.at(-1)?.date ?? ""));
}

async function recommendation(kernel: LifeMentor, vault: string, end: string, work: Awaited<ReturnType<typeof learningWork>>, open: CalendarWeek["actions"]) {
  const date = addDays(end, 1);
  const following = await kernel.week(vault, date).catch(() => null);
  if (!following?.path) return null;
  const booked = new Set(following.actions.map(a => a.id));
  const free = following.remainingMinutes === null ? null : Math.max(0, following.remainingMinutes -
    following.actions.reduce((sum,a) => sum + (a.done || a.deferred ? 0 : Math.max(0, a.minutes - a.actualMinutes)), 0));
  const eligible = work.filter(s => !booked.has(s.id));
  const skill = eligible.find(s => s.status === "open" && s.latest) ??
    eligible.filter(s => s.due && s.due <= following.end).sort((a,b) => a.due!.localeCompare(b.due!))[0];
  const action = open.find(a => !booked.has(a.id) && !work.some(s => s.id === a.id && s.due));
  const item = skill ?? action;
  if (!item) return null;
  const requested = skill ? skill.minutes : Math.max(0, item.minutes - (action?.actualMinutes ?? 0));
  // A commitment with no remaining estimate needs a fresh estimate from the user.
  const title = skill ? [skill.title, skill.due, ...skill.missed, skill.exercise].filter(Boolean).join(" · ").slice(0, 400) : item.title;
  const minutes = Math.min(requested, free ?? requested);
  return { date, sha256: following.sha256, free, requested, reason: skill ? skill.due ? "review" : "retry" : "unfinished",
    due: skill?.due ?? null, exercise: skill?.exercise ?? null, missed: skill?.missed ?? [],
    change: minutes ? { type: "action", id: item.id, title, minutes, goalPath: item.goalPath, roomPath: item.roomPath } : null };
}

export async function meetingAgenda(kernel: LifeMentor, vault: string, ritual: Kind, date: string, calendar: CalendarWeek | null, first: string | null) {
  const note = await target(kernel, vault, ritual, date).catch(() => null);
  if (!note) return null;
  const record = meetingRecord(note.exists ? note.content : "", ritual);
  const { start, end } = periodRange("week", date);
  const previous = await kernel.dailyNote(vault, addDays(date, -1)).catch(() => null);
  const handoff = previous?.exists ? meetingRecord(previous.content, "daily-circle") : null;
  const work = await learningWork(kernel, vault, start, date);
  const open = calendar?.actions.filter(a => !a.done && !a.deferred) ?? [];
  const focus = work.find(s => s.latest && s.status === "open");
  const completed = calendar?.actions.filter(a => a.done) ?? [];
  const catchUp = ritual !== "weekly-review" && first && first < date && handoff?.status !== "done" && record.status === "new";
  return { ...record, path: note.path, sha256: note.exists ? note.sha256 : null,
    handoff: handoff?.status === "done" ? handoff.next : "", shortOption: catchUp ? { minutes: 2, date: addDays(date, -1) } : null,
    plannedMinutes: calendar?.plannedMinutes ?? null, actualMinutes: calendar?.actualMinutes ?? null, open, completed,
    work, verified: work.filter(s => s.status === "retained").map(s => s.id),
    pendingReviews: work.filter(s => s.due).map(s => ({ id: s.id, due: s.due })),
    question: record.next ? "confirm" : ritual === "weekly-review" ? "next-week" : ritual === "morning-plan" ? "first-step"
      : focus ? "missed-check" : "tomorrow",
    focus: focus ? { title: focus.title, missed: focus.missed, exercise: focus.exercise } : null,
    proposal: ritual === "weekly-review" && (record.status === "new" || record.status === "draft") ? await recommendation(kernel, vault, end, work, open) : null };
}
