import { z } from "zod";
import type { LifeMentor, WriteContext, WriteRequest } from "./index.js";
import { readFrontmatter } from "./frontmatter.js";
import { periodKey, periodRange } from "./periods.js";
import { isoInZone, zonedInstant } from "./time.js";
import { readdir } from "node:fs/promises";
import { dirname } from "node:path";
import { resolveMarkdownPath } from "./notes.js";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}$/);
const label = z.string().trim().min(1).max(400).regex(/^[^\r\n]+$/);
const minutes = z.number().int().min(1).max(1440);
const intake = z.strictObject({
  outcome: label.optional(), level: label.optional(), duration: label.optional(), cadence: label.optional()
});
const change = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("interview"), answers: intake }),
  z.strictObject({ type: z.literal("block"), id, date: z.iso.date(), start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), minutes }),
  z.strictObject({ type: z.literal("cancel"), id }),
  z.strictObject({ type: z.literal("buffer"), minutes: z.number().int().min(0).max(10080) }),
  z.strictObject({ type: z.literal("action"), id, title: label, minutes, goalPath: label.optional(), roomPath: label.optional() }),
  z.strictObject({ type: z.literal("progress"), id, actualMinutes: z.number().int().min(0).max(10080), done: z.boolean() }),
  z.strictObject({ type: z.literal("adjust"), id, choice: z.enum(["defer", "shrink"]), minutes: minutes.optional() })
]);
export const WeekRequest = z.strictObject({
  vaultId: z.string().min(1), requestId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/),
  date: z.iso.date(), expectedSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(), change
});
type Change = z.infer<typeof change>;
type Block = Extract<Change, { type: "block" }> & { cancelled: boolean };
type Action = Extract<Change, { type: "action" }> & { actualMinutes: number; done: boolean; deferred: boolean };
type Answers = z.infer<typeof intake>;
const title = "Mentor week";
const prefix = "- mentor-week-v1 ";
const startMinute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

function location(kernel: LifeMentor, vaultId: string, date: string) {
  const vault = kernel.config.vaults.find(v => v.id === vaultId);
  if (!vault) throw new Error("Unknown vault: " + vaultId);
  const route = vault.routes.plan;
  const { start, end } = periodRange("week", date);
  return { vault, start, end, path: route?.type === "plan" && !route.period && !route.rollup ? route.folder + "/" + start + "-mentor-week.md" : null };
}

function entries(content: string) {
  if (readFrontmatter(content)?.type !== "plan") throw new Error("Not a weekly plan.");
  const lines = content.split(/\r?\n/).filter(line => line.startsWith(prefix));
  if (!lines.length) throw new Error("No calendar entries in this note.");
  return lines.map(line => change.parse(JSON.parse(line.slice(prefix.length)).change));
}

function project(start: string, end: string, changes: Change[], answers: Answers = {}) {
  const blocks = new Map<string, Block>(), actions = new Map<string, Action>();
  let bufferMinutes = 0;
  for (const event of changes) {
    if (event.type === "interview") {
      if (!Object.keys(event.answers).length) throw new Error("Supply at least one answer.");
      Object.assign(answers, event.answers);
    } else if (event.type === "block") {
      const from = startMinute(event.start), to = from + event.minutes;
      if (event.date < start || event.date > end || to > 1440) throw new Error("Block outside this week or day.");
      if (blocks.has(event.id)) throw new Error("Block ID already used.");
      for (const other of blocks.values()) {
        const at = startMinute(other.start);
        if (!other.cancelled && other.date === event.date && at < to && from < at + other.minutes) throw new Error("Availability blocks overlap.");
      }
      blocks.set(event.id, { ...event, cancelled: false });
    } else if (event.type === "cancel") {
      const block = blocks.get(event.id);
      if (!block || block.cancelled) throw new Error("No active block with that ID.");
      block.cancelled = true;
    } else if (event.type === "buffer") bufferMinutes = event.minutes;
    else if (event.type === "action") {
      if (actions.has(event.id)) throw new Error("Action ID already used.");
      actions.set(event.id, { ...event, actualMinutes: 0, done: false, deferred: false });
    } else {
      const action = actions.get(event.id);
      if (!action) throw new Error("Unknown action.");
      if (event.type === "progress") Object.assign(action, { actualMinutes: event.actualMinutes, done: event.done });
      else if (action.done || action.deferred) throw new Error("Action already closed.");
      else if (event.choice === "defer") action.deferred = true;
      else {
        if (!event.minutes || event.minutes >= action.minutes || event.minutes < action.actualMinutes) throw new Error("Choose a shorter duration covering time already spent.");
        action.minutes = event.minutes;
      }
    }
  }
  const active = [...blocks.values()].filter(b => !b.cancelled).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const items = [...actions.values()];
  const availableMinutes = blocks.size ? active.reduce((n, b) => n + b.minutes, 0) : null;
  const plannableMinutes = availableMinutes === null ? null : Math.max(0, availableMinutes - bufferMinutes);
  const plannedMinutes = items.reduce((sum, a) => sum + (a.deferred ? 0 : a.minutes), 0);
  const actualMinutes = items.reduce((sum, a) => sum + a.actualMinutes, 0);
  const remainingMinutes = plannableMinutes === null ? null : Math.max(0, plannableMinutes - actualMinutes);
  const pending = items.filter(a => !a.done && !a.deferred);
  const needed = pending.reduce((sum, a) => sum + Math.max(0, a.minutes - a.actualMinutes), 0);
  const overMinutes = remainingMinutes === null ? null : Math.max(0, needed - remainingMinutes);
  const suggestions = overMinutes ? pending.filter(a => a.minutes > a.actualMinutes).map(a => ({
    id: a.id, defer: true, shrinkToMinutes: a.minutes - overMinutes > a.actualMinutes ? a.minutes - overMinutes : null
  })) : [];
  const missing = (["outcome", "level", "duration", "cadence"] as const).filter(key => !answers[key]);
  const first = pending.find(a => a.minutes > a.actualMinutes && (remainingMinutes === null || a.minutes - a.actualMinutes <= remainingMinutes));
  // A multi-session action may fit the week, but the first sitting must also fit a block.
  const longest = active.reduce((max, b) => Math.max(max, b.minutes), 0);
  const next = first ? { id: first.id, title: first.title, minutes: Math.min(first.minutes - first.actualMinutes, longest || Infinity) }
    : answers.outcome && !items.length ? { id: null, title: answers.outcome, minutes: Math.min(10, remainingMinutes ?? 10, longest || Infinity) } : null;
  return { answers, missing, blocks: [...blocks.values()], actions: items, availableMinutes, bufferMinutes, plannableMinutes,
    plannedMinutes, actualMinutes, remainingMinutes, overMinutes, suggestions, next };
}

export async function readWeek(kernel: LifeMentor, vaultId: string, date: string, resume: "always" | "if-present") {
  const { vault, path, start, end } = location(kernel, vaultId, date);
  const note = path ? await kernel.readNote(vaultId, path).catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  }) : null;
  const changes = note ? entries(note.content) : [];
  const answers: Answers = {};
  if (path && (note || resume === "always")) {
    const folder = path.slice(0, path.lastIndexOf("/") + 1);
    const dir = dirname(resolveMarkdownPath(vault.path, path));
    const files = await readdir(dir, { withFileTypes: true }).catch(error => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    const prior = files.filter(file => file.isFile() && /^\d{4}-\d\d-\d\d-mentor-week\.md$/.test(file.name))
      .map(file => folder + file.name).filter(p => p < path).sort().reverse();
    for (const p of prior) {
      const earlier = await kernel.readNote(vaultId, p).catch(() => null);
      if (!earlier) continue;
      let history;
      try { history = entries(earlier.content); } catch { continue; }
      for (const event of history.reverse()) if (event.type === "interview") {
        Object.assign(answers, { ...event.answers, ...answers });
      }
      if (Object.keys(answers).length === 4) break;
    }
  }
  return { vaultId, date, week: periodKey("week", date), start, end, path, sha256: note?.sha256 ?? null, ...project(start, end, changes, answers) };
}

export type CalendarWeek = Awaited<ReturnType<typeof readWeek>>;

export async function saveWeek(kernel: LifeMentor, raw: unknown, context: WriteContext, options: {
  apply?: boolean; approved?: boolean; write?: (request: WriteRequest) => Promise<unknown>
} = {}) {
  const { vaultId, requestId, date, expectedSha256, change: event } = WeekRequest.parse(raw);
  const { start, end, path } = location(kernel, vaultId, date);
  if (!path) throw new Error("No plan route.");
  if (event.type === "block") {
    const zone = kernel.config.timezone;
    const instant = zonedInstant(event.date, event.start, zone);
    if (isoInZone(instant, zone).slice(0, 16) !== event.date + "T" + event.start) throw new Error("This local start time does not exist.");
  }
  if (event.type === "action") {
    for (const [ref, type] of [[event.goalPath, "goal"], [event.roomPath, "mentorship"]] as const) {
      if (!ref) continue;
      const note = await kernel.readNote(vaultId, ref);
      if (note.path !== ref || readFrontmatter(note.content)?.type !== type) throw new Error("Invalid " + type + " link.");
    }
  }
  const current = expectedSha256 ? await kernel.readNote(vaultId, path) : null;
  // A stale hash may be a retry. Let the locked receipt check distinguish retries from conflicts.
  if (!current || current.sha256 === expectedSha256) project(start, end, [...(current ? entries(current.content) : []), event]);
  const body = prefix + JSON.stringify({ date, requestId, change: event });
  const request: WriteRequest = { requestId, vaultId, route: "plan", source: "mentor-week:" + event.type, sourceDate: start, body,
    ...(expectedSha256 ? { operation: "append", targetPath: path, expectedSha256 } : { operation: "create", title }),
    ...(options.approved ? { approved: true } : {}) };
  if (!options.apply) return { ...await kernel.previewWrite(request), preview: body };
  return options.write ? options.write(request) : kernel.applyWrite(request, context);
}
