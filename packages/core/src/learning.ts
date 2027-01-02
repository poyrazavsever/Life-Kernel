import { createHash } from "node:crypto";
import { attempts, evidence, grade, mastery, prefix, type HomeworkLookup } from "./assessment.js";
import { z } from "zod";
import type { CalendarWeek, LifeMentor, WriteContext, WriteRequest } from "./index.js";
import { readFrontmatter } from "./frontmatter.js";
import { readSection } from "./sections.js";

const line = z.string().trim().min(1).max(240).regex(/^[^\r\n]+$/);
const path = z.string().min(1).max(400).regex(/^[^\r\n[\]|#]+\.md$/);
const stage = z.strictObject({
  title: line, prerequisite: line, output: line, minutes: z.number().int().min(1).max(1440),
  criterion: line, review: line
});
type Stage = z.infer<typeof stage>;
const check = z.strictObject({ prompt: line, accepted: z.array(line).min(1).max(8) });
const syllabus = z.strictObject({ stages: z.array(stage).min(2).max(6), checks: z.array(check).min(1).max(5) });
const track = z.enum(["sql", "english", "custom"]);
const lang = z.enum(["tr", "en"]);
const base = { vaultId: z.string().min(1), roomPath: path };
export const LearningQuery = z.strictObject({ ...base, lang: lang.optional() });
const stepId = z.string().regex(/^learn-[a-f0-9]{16}-[1-6]$/);
export const LearningRequest = z.strictObject({
  ...base, requestId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/),
  expectedSha256: z.string().regex(/^[a-f0-9]{64}$/), date: z.iso.date(),
  change: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("place"), goalPath: path, track, lang, answers: z.array(z.string().trim().max(240)).max(5), custom: syllabus.optional() }),
    z.strictObject({ type: z.literal("skip"), id: stepId, confirmed: z.literal(true) }),
    z.strictObject({ type: z.literal("attempt"), id: stepId, phase: z.enum(["independent", "retention"]), evidence }),
    z.strictObject({ type: z.literal("cover"), id: stepId })
  ])
});

function course(subject: "sql" | "english", locale: "tr" | "en"): z.infer<typeof syllabus> {
  const tr = locale === "tr";
  const make = (title: string, prerequisite: string, output: string, minutes: number, criterion: string, review: string) =>
    ({ title, prerequisite, output, minutes, criterion, review });
  if (subject === "sql") return {
    checks: [
      { prompt: tr ? "Puanlar 40, 60, 60, 90. SELECT COUNT(*) FROM scores WHERE score >= 60 hangi sayıyı verir?" : "Scores are 40, 60, 60, 90. What number does SELECT COUNT(*) FROM scores WHERE score >= 60 return?", accepted: ["3"] },
      { prompt: tr ? "A'nın iki, B'nin sıfır siparişi var. Müşterileri siparişlerle LEFT JOIN yapıp müşteri bazında COUNT(orders.id) al. B için sonuç kaç?" : "A has two orders and B has none. LEFT JOIN customers to orders and group by customer. What is COUNT(orders.id) for B?", accepted: ["0"] }
    ],
    stages: tr ? [
      make("Satırları filtrele", "Tablo ve sütun", "Sınır değeri içeren bir WHERE sorgusu", 20, "Eşiğin altı, eşit ve üstü için 3/3 doğru sonuç", "1 gün sonra farklı eşikle yeniden yaz"),
      make("Eksik eşleşmeleri koru", "WHERE ve COUNT", "Siparişsiz müşterileri de listeleyen sorgu", 35, "Sıfır, bir ve iki siparişli müşteride 3/3 doğru sayı", "3 gün sonra tabloları değiştirerek tekrarla"),
      make("Mülakat raporu", "LEFT JOIN ve GROUP BY", "Müşteri başına sipariş sayısı ve toplam tutar raporu", 60, "Her müşteri tek satır, boş toplam sıfır, iki siparişin toplamı doğru", "7 gün sonra başka bir şemada açıklayarak çöz")
    ] : [
      make("Filter rows", "Tables and columns", "A WHERE query including the boundary", 20, "3/3 cases below, at and above the threshold", "Rewrite with another threshold after 1 day"),
      make("Keep unmatched rows", "WHERE and COUNT", "A query including customers without orders", 35, "3/3 counts for customers with zero, one and two orders", "Repeat with different tables after 3 days"),
      make("Interview report", "LEFT JOIN and GROUP BY", "Order count and total value by customer", 60, "One row each, empty totals zero, two orders summed correctly", "Explain a solution on a new schema after 7 days")
    ]
  };
  return {
    checks: [
      { prompt: tr ? "Boşluğu work fiiliyle doldur. She ___ on the support team every day." : "Complete with work. She ___ on the support team every day.", accepted: ["works"] },
      { prompt: tr ? "Boşluğu lead fiiliyle doldur. Last year I ___ a team of five." : "Complete with lead. Last year I ___ a team of five.", accepted: ["led"] }
    ],
    stages: tr ? [
      make("Görevini tanıt", "Kişi zamirleri", "Kendin ve bir ekip arkadaşın için dört İngilizce cümle", 15, "Dört cümlede de özne ve fiil uyumlu", "1 gün sonra farklı bir rolü anlat"),
      make("Geçmiş deneyim", "Geniş zamanda görev anlatımı", "Son projeni beş cümlede anlat", 25, "Beş fiilden en az dördü doğru geçmiş zamanda, en az biri düzensiz", "3 gün sonra başka bir proje anlat"),
      make("İngilizce mülakat", "Geçmiş zaman ve rol tanımı", "60 saniyelik örnek olay yanıtı", 40, "Durum, kendi katkın ve ölçülebilir sonuç 60 saniyede açık", "7 gün sonra yeni bir soruya notsuz cevap ver")
    ] : [
      make("Introduce your role", "Personal pronouns", "Four sentences about you and a teammate", 15, "Correct subject and verb agreement in all four", "Describe another role after 1 day"),
      make("Past experience", "Present tense role description", "Five sentences about your last project", 25, "At least 4/5 past verbs correct, including an irregular verb", "Retell another project after 3 days"),
      make("Interview in English", "Past tense and role descriptions", "A 60-second example answer", 40, "State the situation, your contribution and a measurable result within 60 seconds", "Answer a new question without notes after 7 days")
    ]
  };
}

const marker = "mentor-path-v1 ";
const history = "- mentor-step-v1 ";
const header = z.object({ goalPath: path, track, lang, date: z.iso.date(), key: z.string().regex(/^[a-f0-9]{16}$/),
  results: z.array(z.boolean().nullable()).min(1).max(5) });
const progress = z.object({ id: stepId, date: z.iso.date(), type: z.enum(["skip", "cover"]) });
const labels = {
  tr: ["Önkoşul", "Çıktı", "Dakika", "Başarı ölçütü", "Tekrar"],
  en: ["Prerequisite", "Output", "Minutes", "Success criterion", "Review"]
};
const initial = (results: Array<boolean | null>) => {
  const gap = results.findIndex(value => value !== true);
  return gap < 0 ? results.length : gap;
};
function render(meta: z.infer<typeof header>, stages: Stage[]) {
  const lines = [marker + JSON.stringify(meta), "[[" + meta.goalPath + "]]"];
  for (const item of stages) {
    lines.push("", "### " + item.title);
    const values = [item.prerequisite, item.output, item.minutes, item.criterion, item.review];
    labels[meta.lang].forEach((label, i) => lines.push("- " + label + " · " + values[i]));
  }
  return lines.join("\n");
}

/** Parse only the versioned section. A legacy roadmap remains entirely under its author's control. */
export function learningPath(content: string) {
  const section = readSection(content, "Roadmap");
  if (!section?.startsWith(marker)) return null;
  const [first, ...parts] = section.split(/\r?\n### /);
  const meta = header.parse(JSON.parse(first!.split("\n")[0]!.slice(marker.length)));
  if (parts.length !== meta.results.length + 1) throw new Error("Incomplete learning path.");
  const start = initial(meta.results);
  const events = content.split(/\r?\n/).filter(l => l.startsWith(history)).map(l => progress.parse(JSON.parse(l.slice(history.length))));
  const stages = parts.map((part, i) => {
    const [title, ...lines] = part.trim().split(/\r?\n/);
    const [prerequisite, output, minutes, criterion, review] = labels[meta.lang].map((label, n) => {
      const prefix = "- " + label + " · ";
      return lines[n]?.startsWith(prefix) ? lines[n].slice(prefix.length) : undefined;
    });
    const item = stage.parse({ title, prerequisite, output, minutes: Number(minutes), criterion, review });
    const id = "learn-" + meta.key + "-" + (i + 1);
    const event = events.find(e => e.id === id);
    const status = i < start ? "placed-out" : event?.type === "skip" ? "skipped" : event ? "covered" : "pending";
    return { ...item, id, goalPath: meta.goalPath, status, closedOn: event?.date ?? (i < start ? meta.date : null) };
  });
  return { ...meta, stages, start, assessment: meta.results.every(v => v === null) ? "unknown" : "diagnostic", verified: false };
}

export function learningSchedule(plan: NonNullable<ReturnType<typeof learningPath>>, week: CalendarWeek | null, roomPath: string) {
  const actions = week?.actions ?? [];
  const committed = actions.reduce((n, a) => n + (a.done || a.deferred ? 0 : Math.max(0, a.minutes - a.actualMinutes)), 0);
  const available = week?.remainingMinutes == null ? null : Math.max(0, week.remainingMinutes - committed);
  let left = available;
  const stages = plan.stages.map(item => {
    if (item.status !== "pending") return item;
    const existing = actions.find(a => a.id === item.id && a.roomPath === roomPath && a.goalPath === item.goalPath);
    const allocation = existing ? (existing.deferred ? 0 : existing.minutes) : left === null ? null : Math.min(left, item.minutes);
    if (!existing && left !== null) left -= allocation!;
    return { ...item, allocation, booked: !!existing };
  });
  return { ...plan, stages, available, next: stages.find(s => s.status === "pending") ?? null };
}

async function roomNote(kernel: LifeMentor, vaultId: string, roomPath: string) {
  const note = await kernel.readNote(vaultId, roomPath);
  if (note.path !== roomPath || readFrontmatter(note.content)?.type !== "mentorship") throw new Error("Choose a readable mentorship room.");
  return note;
}
async function goalNote(kernel: LifeMentor, vaultId: string, goalPath: string) {
  const note = await kernel.readNote(vaultId, goalPath);
  if (note.path !== goalPath || readFrontmatter(note.content)?.type !== "goal") throw new Error("Choose a readable goal.");
}

export async function reviews(kernel: LifeMentor, vault: string, path: string, content: string, date: string) {
  if (!content.includes(prefix)) return [];
  const plan = learningPath(content);
  if (!plan) return [];
  const events = await attempts(kernel, vault, path, content);
  return plan.stages.flatMap((s, i) => {
    const { due } = mastery(plan, i, events, date);
    return due ? [{ due, topic: s.title }] : [];
  });
}

export async function learningGet(kernel: LifeMentor, raw: unknown) {
  const { vaultId, roomPath, lang = "en" } = LearningQuery.parse(raw);
  const note = await roomNote(kernel, vaultId, roomPath);
  const plan = learningPath(note.content);
  if (plan) await goalNote(kernel, vaultId, plan.goalPath);
  const week = await kernel.week(vaultId);
  const scheduled = plan && learningSchedule(plan, week, roomPath);
  const events = plan ? await attempts(kernel, vaultId, roomPath, note.content) : [];
  const stages = scheduled?.stages.map((s,i) => ({ ...s, mastery: mastery(scheduled, i, events, week.date) })) ?? [];
  const empty = readSection(note.content, "Roadmap") === "";
  return { roomPath, sha256: note.sha256, date: week.date, weekSha256: week.sha256, empty,
    plan: scheduled ? { ...scheduled, stages, verified: stages.every(s => s.mastery.status === "retained"), next: stages.find(s => s.status === "pending") ?? null } : null,
    diagnostics: empty ? (["sql", "english"] as const).map(track => ({ track, prompts: course(track, lang).checks.map(c => c.prompt) })) : [] };
}

export async function saveLearning(kernel: LifeMentor, raw: unknown, context: WriteContext, options: {
  apply?: boolean; approved?: boolean; lookup?: HomeworkLookup; write?: (request: WriteRequest, assessment?: WriteContext["assessment"]) => Promise<unknown>
} = {}) {
  const parsed = LearningRequest.parse(raw);
  const { vaultId, requestId, expectedSha256, roomPath, date, change } = parsed;
  const note = await roomNote(kernel, vaultId, roomPath);
  const route = Object.entries(kernel.config.vaults.find(v => v.id === vaultId)!.routes).find(([, r]) => r.type === "mentorship")?.[0];
  if (!route) throw new Error("Missing mentorship route.");
  const common = { vaultId, requestId, expectedSha256, targetPath: roomPath, sourceDate: date, source: "learning:" + change.type, route, approved: !!options.approved };
  let request: WriteRequest;
  let assessment: WriteContext["assessment"];
  if (change.type === "attempt") {
    const hash = createHash("sha256").update(JSON.stringify(parsed)).digest("hex");
    assessment = await kernel.assessmentReceipt(vaultId, roomPath, requestId, true);
    if (assessment && assessment.hash !== hash) throw new Error("requestId was already used with different content.");
    if (!assessment) {
      if (note.sha256 !== expectedSha256) throw new Error("The room changed. Refresh before submitting.");
      const plan = learningPath(note.content);
      const index = plan?.stages.findIndex(s => s.id === change.id) ?? -1;
      if (!plan || index < 0 || (plan.stages[index]!.status === "pending" && plan.stages.find(s => s.status === "pending")?.id !== change.id)) throw new Error("Only the current or a previous stage can be assessed.");
      await goalNote(kernel, vaultId, plan.goalPath);
      if (date !== (await kernel.week(vaultId)).date) throw new Error("Use the current local date.");
      const events = await attempts(kernel, vaultId, roomPath, note.content);
      const outcome = await grade(plan, index, events, { requestId, id: change.id, date, phase: change.phase }, change.evidence, options.lookup, vaultId, roomPath);
      assessment = { hash, body: prefix + JSON.stringify(outcome) };
    }
    request = { ...common, operation: "append", body: assessment.body };
  } else if (change.type === "place") {
    await goalNote(kernel, vaultId, change.goalPath);
    if (note.sha256 === expectedSha256 && readSection(note.content, "Roadmap") !== "") throw new Error("Only an empty roadmap can be initialized.");
    const spec = change.track === "custom" ? change.custom : course(change.track, change.lang);
    if (!spec || spec.checks.length + 1 !== spec.stages.length || change.answers.length > spec.checks.length) throw new Error("Supply one diagnostic per stage before the final task.");
    const normalize = (s: string) => s.trim().normalize("NFC").toLowerCase();
    const results = spec.checks.map(({ accepted }, i) => change.answers[i] ? accepted.some(a => normalize(a) === normalize(change.answers[i]!)) : null);
    const key = createHash("sha256").update(JSON.stringify([roomPath, requestId, change])).digest("hex").slice(0, 16);
    const body = render({ key, goalPath: change.goalPath, date, lang: change.lang, track: change.track, results }, spec.stages);
    request = { ...common, operation: "update_section", section: "Roadmap", body };
  } else {
    if (note.sha256 === expectedSha256) {
      const plan = learningPath(note.content);
      if (!plan || plan.stages.find(s => s.status === "pending")?.id !== change.id) throw new Error("Only the current stage can change.");
      await goalNote(kernel, vaultId, plan.goalPath);
    }
    const body = history + JSON.stringify({ date, requestId, type: change.type, id: change.id });
    request = { ...common, operation: "append", body };
  }
  if (!options.apply) {
    const preview = await kernel.previewWrite(request);
    const proposal = change.type === "place" ? learningPath("## Roadmap\n\n" + request.body) : null;
    return { ...preview, preview: request.body, proposal: proposal ? learningSchedule(proposal, await kernel.week(vaultId), roomPath) : null };
  }
  return options.write ? options.write(request, assessment) : kernel.applyWrite(request, assessment ? { ...context, assessment } : context);
}
