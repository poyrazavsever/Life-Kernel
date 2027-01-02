import { z } from "zod";
import type { LifeMentor } from "./index.js";
import type { learningPath } from "./learning.js";
import { addDays } from "./time.js";

export const intervals = [1, 3, 7, 16, 35];
const text = z.string().trim().min(1).max(240).regex(/^[^\r\n]+$/);
const check = z.strictObject({ criterion: text, met: z.boolean(), feedback: text });
export const evidence = z.discriminatedUnion("source", [
  z.strictObject({ source: z.literal("test"), query: z.string().trim().min(1).max(600) }),
  z.strictObject({ source: z.literal("rubric"), submission: text, checks: z.array(check).length(5) }),
  z.strictObject({ source: z.literal("statement"), note: text }),
  z.strictObject({ source: z.literal("homework"), runId: z.uuid() })
]);
type Evidence = z.infer<typeof evidence>;
type Plan = NonNullable<ReturnType<typeof learningPath>>;
type Phase = "independent" | "retention";
export type HomeworkLookup = (runId: string, vault: string, room: string, stage: string) => { command: string; score: number | null } | undefined;
export interface Attempt {
  requestId: string; date: string; id: string; phase: Phase; source: Evidence["source"];
  previous: string | null; exercise: string; score: number | null; result: "passed" | "failed" | "unverified";
  failed?: string[]; command?: string; runId?: string; note?: string;
  submission?: string; checks?: z.infer<typeof check>[];
}
export const prefix = "- mentor-attempt-v1 ";

// Only issued outcomes count. A pasted note or a generic append cannot award credit.
export async function attempts(kernel: LifeMentor, vault: string, room: string, content: string) {
  const events = new Map<string, Attempt>();
  const latest = new Map<string, string>();
  for (const line of content.split(/\r?\n/)) {
    if (!line.startsWith(prefix)) continue;
    let event: Attempt;
    try { event = JSON.parse(line.slice(prefix.length)); } catch { continue; }
    if (typeof event?.requestId !== "string" || events.has(event.requestId)) continue;
    const receipt = await kernel.assessmentReceipt(vault, room, event.requestId);
    if (receipt?.body !== line || event.previous !== (latest.get(event.id) ?? null)) continue;
    events.set(event.requestId, event);
    latest.set(event.id, event.requestId);
  }
  return [...events.values()];
}

function customerTable(round: number) {
  return ["customers", "accounts", "clients", "buyers"][round % 4]!;
}

function task(plan: Plan, index: number, round: number) {
  const tr = plan.lang === "tr", threshold = 40 + round * 7;
  if (plan.track !== "sql") {
    const variations = tr ? ["yeni bir örnek", "ters bir durum", "farklı bir hedef kitle"] : ["a new example", "a counterexample", "a different audience"];
    return plan.stages[index]!.output + " · " + variations[round % variations.length] + " · " + (round + 1);
  }
  if (!index) return "scores(score) · " + (tr ? threshold + " ve üzeri puanların sayısını döndür." : "Count scores at or above " + threshold + ".");
  const table = customerTable(round);
  return table + "(id), orders(id, customer_id, amount) · " + (tr
    ? "Her kayıt için id ve sipariş sayısı" + (index === 2 ? ", ardından toplam tutar" : "") + ". Siparişi olmayanları sıfırla göster."
    : "Return each id and order count" + (index === 2 ? ", then total amount" : "") + ". Include missing orders as zero.");
}

// Restrict the exercise to a single projection and at most one join over tiny in-memory tables.
async function sql(query: string, index: number, round: number, tr: boolean) {
  const q = query.toLowerCase().replace(/\s+/g, " ").replace(/score *(>=|<=|[=<>]) */g, "score $1 ").replace(/;$/, "");
  const table = customerTable(round);
  const [projection, from, extra] = q.split(" from ");
  const filter = /^scores where score (?:>=|>|=|<|<=) \d{1,7}$/;
  const join = /^(\w+) (?:left (?:outer )?|inner )?join orders on \1\.id ?= ?orders\.customer_id group by \1\.id$/;
  const columns = projection?.slice(7).replaceAll(", ", ",").split(/,(?!0\))/);
  const allowed = [table + ".id", "count(*)", "count(score)", "count(orders.id)", "sum(orders.amount)", "coalesce(sum(orders.amount),0)"];
  if (extra !== undefined || !from || !projection?.startsWith("select ") ||
      !columns || columns.length > 3 || !columns.every(c => allowed.includes(c)) || new Set(columns).size !== columns.length ||
      !(index ? join.exec(from)?.[1] === table : filter.test(from))) return { score: null };
  try {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    try {
      db.exec("CREATE TABLE scores(score INTEGER); CREATE TABLE " + table + "(id INTEGER); CREATE TABLE orders(id INTEGER, customer_id INTEGER, amount INTEGER)");
      const statement = db.prepare(q);
      const failed: string[] = [];
      const cut = 40 + round * 7;
      const labels = index ? (tr ? ["Tek sipariş", "İki sipariş", "Aynı tutar", "Birden çok müşteri", "Siparişsiz müşteri"] :
        ["One order", "Two orders", "Equal amounts", "Multiple customers", "No orders"]) :
        (tr ? ["Altında", "Üstünde", "Karma", "Boş tablo", "Sınır"] : ["Below", "Above", "Mixed", "Empty", "Boundary"]);
      for (const [i, label] of labels.entries()) {
        db.exec("DELETE FROM scores; DELETE FROM orders; DELETE FROM " + table);
        const values = [[cut - 1], [cut + 1, cut + 2], [cut - 2, cut + 3], [], [cut, cut]][i]!;
        for (const n of values) db.prepare("INSERT INTO scores VALUES (?)").run(n);
        const expected: number[][] = [];
        if (!index) expected.push([values.filter(n => n >= cut).length]);
        else {
          const customers = [[[2]], [[1, 3]], [[2, 2]], [[5], [2, 3]], [[], [4]]][i]!;
          let order = 0;
          for (const [j, amounts] of customers.entries()) {
            const id = round * 10 + j + 1;
            db.prepare("INSERT INTO " + table + " VALUES (?)").run(id);
            for (const amount of amounts) db.prepare("INSERT INTO orders VALUES (?, ?, ?)").run(++order, id, amount + round);
            expected.push([id, amounts.length, ...(index === 2 ? [amounts.reduce((sum, n) => sum + n + round, 0)] : [])]);
          }
        }
        const actual = statement.all().map(row => Object.values(row)).sort((a,b) => Number(a[0]) - Number(b[0]));
        if (JSON.stringify(actual) !== JSON.stringify(expected)) failed.push(label);
      }
      return { score: 5 - failed.length, failed };
    } finally { db.close(); }
  } catch { return { score: null }; }
}

export function mastery(plan: Plan, index: number, events: Attempt[], today: string) {
  const stage = plan.stages[index]!;
  const history = events.filter(e => e.id === stage.id);
  const graded = history.filter(e => e.score !== null);
  let streak = 0;
  for (const e of graded) streak = e.result === "failed" ? 0 : e.phase === "independent" ? 1 : streak + 1;
  const last = graded.at(-1);
  const due = last && streak && streak <= intervals.length ? addDays(last.date, intervals[streak - 1]!) : null;
  return { history, required: 5, status: streak > 1 ? "retained" : streak ? "passed" : "open", due,
    phase: due ? (due <= today ? "retention" : null) : streak ? null : "independent",
    source: streak ? last?.source : undefined, exercise: task(plan, index, graded.length), round: graded.length };
}

export async function grade(plan: Plan, index: number, events: Attempt[], input: {
  requestId: string; id: string; date: string; phase: Phase
}, data: Evidence, lookup: HomeworkLookup | undefined, vault: string, room: string): Promise<Attempt> {
  const state = mastery(plan, index, events, input.date);
  if (input.phase !== state.phase) throw new Error("This attempt is not due.");
  if (state.source && data.source !== state.source && data.source !== "statement") throw new Error("Repeat the same assessment method.");
  const event: Attempt = { ...input, previous: state.history.at(-1)?.requestId ?? null, exercise: state.exercise, source: data.source, score: null, result: "unverified" };
  if (data.source === "test") {
    if (plan.track !== "sql") throw new Error("Use a rubric or an allowed homework test.");
    Object.assign(event, await sql(data.query, index, state.round, plan.lang === "tr"));
  } else if (data.source === "rubric") {
    const criteria = data.checks.map(c => c.criterion.toLowerCase());
    if (new Set(criteria).size !== 5) throw new Error("Five distinct criteria required.");
    const previous = state.history.find(e => e.checks);
    if (previous?.checks?.some(c => !criteria.includes(c.criterion.toLowerCase()))) throw new Error("Reuse the original rubric.");
    Object.assign(event, data, { score: data.checks.filter(c => c.met).length });
  } else if (data.source === "statement") event.note = data.note;
  else {
    const result = lookup?.(data.runId, vault, room, input.id);
    if (!result || events.some(e => e.runId === data.runId)) throw new Error("A fresh allowed run for this stage is required.");
    Object.assign(event, result, { runId: data.runId });
  }
  if (event.score !== null) event.result = event.score === 5 ? "passed" : "failed";
  return event;
}
