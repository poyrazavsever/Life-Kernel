import { createHash } from "node:crypto";
import type { BundleNote, ContextBundle, LifeMentor, VaultConfig } from "./index.js";
import { inventory } from "./inventory.js";
import { attempts, mastery } from "./assessment.js";
import { learningPath } from "./learning.js";

const label = (value: unknown) => typeof value === "string" ? value : undefined;

/** Extract only the linked line and its preceding plan quotation. A session may cover many goals. */
function linkedLines(content: string, goalPath: string) {
  const lines = content.split(/\r?\n/);
  const target = goalPath.replace(/\.md$/i, "");
  const selected: string[] = [];
  for (const [i, line] of lines.entries()) {
    if (!line.includes("[[")) continue;
    if (![...line.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)].some(m => m[1]!.trim().replace(/\.md$/i, "") === target)) continue;
    let start = i;
    if (/^(decision|observation|statement) · \d{4}-\d{2}-\d{2} · /.test(line)) {
      if (!lines[i-1]?.trim()) start--;
      while (start > 0 && lines[start-1]?.startsWith("> ")) start--;
    }
    selected.push(lines.slice(Math.max(0,start),i+1).join("\n"));
  }
  return selected.join("\n");
}

/** A focused bundle never falls back to the general profile, rituals or unrelated daily notes. */
export async function goalContext(kernel: LifeMentor, vault: VaultConfig, goalPath: string, date: string, budget: number, restricted: boolean): Promise<ContextBundle> {
  const rows = await inventory(kernel, vault, restricted);
  const goal = rows.find(row => row.path === goalPath && row.data.type === "goal");
  if (!goal) throw new Error("Choose the exact path of a readable goal.");
  const notes: BundleNote[] = [];
  let totalChars = 0;
  const sourceDate = (row: typeof goal) => label(row.data.source_date) ?? label(row.data.updated) ?? label(row.data.created);
  const add = (row: typeof goal, text: string, at = sourceDate(row)) => {
    const content = text.slice(0, budget - totalChars);
    if (!content) return;
    notes.push({ path: row.path, sourceDate: at, source: label(row.data.source), content,
      sha256: createHash("sha256").update(row.content).digest("hex"), truncated: content.length < text.length });
    totalChars += content.length;
  };
  add(goal, goal.content);
  const week = await kernel.weekSummary(vault.id, date);
  const plan = week && rows.find(row => row.path === week.path);
  if (week && plan && createHash("sha256").update(plan.content).digest("hex") === week.sha256) {
    const actions = week.actions.filter(a => a.goalPath === goalPath);
    if (actions.length) add(plan, JSON.stringify(actions), week.start);
  }
  const related = rows.filter(row => row !== goal && row.data.type !== "plan" && row.content.includes("[["))
    .sort((a,b) => (sourceDate(b) ?? "").localeCompare(sourceDate(a) ?? "") || a.path.localeCompare(b.path));
  for (const row of related) {
    if (totalChars >= budget || notes.length >= 32) break;
    const excerpt = linkedLines(row.content, goalPath);
    if (!excerpt) continue;
    if (row.data.type === "mentorship") {
      let path;
      try { path = learningPath(row.content); } catch { continue; }
      if (path) {
        if (path.goalPath !== goalPath) continue;
        const events = (await attempts(kernel, vault.id, row.path, row.content)).filter(e => e.date <= date);
        const stages = path.stages.map((s,i) => {
          const { status, due, history } = mastery(path, i, events, date);
          const latest = history.at(-1);
          return { title: s.title, lesson: s.status, status, due, latest: latest && { date: latest.date, source: latest.source, score: latest.score } };
        });
        add(row, JSON.stringify({ stages, next: path.stages.find(s => s.status === "pending")?.output }), path.date);
        continue;
      }
    }
    add(row, excerpt);
  }
  return { vaultId: vault.id, goalPath, date, notes, totalChars, skipped: [] };
}
