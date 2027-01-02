import { currentFocus } from "./agenda.js";
import { attempts, mastery } from "./assessment.js";
import { inventory, withInventory } from "./inventory.js";
import { learningPath } from "./learning.js";
import type { CalendarWeek, LifeMentor } from "./index.js";

/** Small, read-only projection. A lesson alone never marks a skill as retained. */
export async function overview(kernel: LifeMentor, vaultId: string, date: string, week: CalendarWeek | null) {
  const vault = kernel.config.vaults.find(v => v.id === vaultId);
  if (!vault) throw new Error("Unknown vault.");
  const [rows, focus] = await withInventory(kernel, vaultId, () =>
    Promise.all([inventory(kernel, vault), currentFocus(kernel, vaultId, date)]));
  const active = rows.filter(r => !["done","archived","closed","cancelled","dropped"].includes(String(r.data.status)));
  const goals = active.filter(r => r.data.type === "goal").map(({ path, title }) => ({ path, title }));
  const goalPaths = new Set(goals.map(g => g.path));
  const rooms = [];
  for (const row of active.filter(r => r.data.type === "mentorship")) {
    let plan;
    try { plan = learningPath(row.content); } catch { continue; }
    if (plan && !goalPaths.has(plan.goalPath)) continue;
    const events = plan ? (await attempts(kernel, vaultId, row.path, row.content)).filter(e => e.date <= date) : [];
    const stages = plan?.stages.map((stage, i) => {
      const state = mastery(plan, i, events, date);
      const last = state.history.at(-1);
      return { id: stage.id, title: stage.title, lesson: stage.status, minutes: stage.minutes,
        status: state.status, due: state.due, latest: last ? { date: last.date, source: last.source,
          score: last.score, missed: last.failed ?? last.checks?.filter(c => !c.met).map(c => c.criterion) ?? [] } : null };
    }) ?? [];
    rooms.push({ path: row.path, title: row.title, goalPath: plan?.goalPath, stages });
  }
  const visible = new Set(rooms.map(r => r.path));
  const actions = week?.actions.filter(a => (!a.goalPath || goalPaths.has(a.goalPath)) && (!a.roomPath || visible.has(a.roomPath)));
  return { date, goals, rooms, focus: focus && { source: focus.source, text: focus.text.split("\n")[0]!.slice(0, 240) },
    week: week && { start: week.start,
      blocks: week.blocks.filter(b => !b.cancelled).map(({ date, minutes }) => ({ date, minutes })),
      remaining: week.remainingMinutes, planned: week.plannedMinutes,
      actual: week.actualMinutes, available: week.plannableMinutes, outcome: week.answers.outcome,
      actions: actions?.filter(a => !a.done && !a.deferred).map(({ id, title, minutes, actualMinutes, goalPath, roomPath }) =>
        ({ id, title, minutes, actualMinutes, goalPath, roomPath })) } };
}
