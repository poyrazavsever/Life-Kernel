import { readFile } from "node:fs/promises";
import { capacityOn, currentFocus } from "./agenda.js";
import { inboxLines } from "./capture.js";
import { readFrontmatter } from "./frontmatter.js";
import { reviews } from "./learning.js";
import { practiceItem, readRoadmap } from "./mentorship.js";
import { accessFromMetadata, noteTitle, resolveMarkdownPath, vaultNotes } from "./notes.js";
import { readSection, sectionLines } from "./sections.js";
import { compareTasks, parseTasks, type Task } from "./tasks.js";
import type { CalendarWeek, LifeMentor, RitualReport } from "./index.js";
import { TEXT, type NotificationsConfig } from "./nudges.js";
import type { RitualState } from "./rituals.js";

type Locale = NotificationsConfig["locale"];

export interface TodaySummary {
  calendar?: CalendarWeek;
  date: string;
  focus: { text: string; source: string } | null;
  dueToday: Array<{ text: string; path: string }>;
  overdue: Array<{ text: string; path: string; due: string }>;
  capacity: { plannableMinutes: number; bufferPercent: number; source: string } | null;
  mentorships: Array<{ title: string; path: string; nextAction: string | null; practiceDue: string[] }>;
  inbox: number;
  rituals: RitualReport["rituals"];
}

const STATES: Record<Locale, Record<RitualState, string>> = {
  en: { "not-scheduled": "not scheduled", upcoming: "upcoming", due: "due now", overdue: "overdue", done: "done", skipped: "skipped" },
  tr: { "not-scheduled": "planlı değil", upcoming: "yaklaşıyor", due: "zamanı geldi", overdue: "gecikti", done: "yapıldı", skipped: "atlandı" }
};
const WORDS: Record<Locale, { focus: string; noFocus: string; due: string; overdue: string; inbox: (n: number) => string; rituals: string }> = {
  en: { focus: "Focus", noFocus: "No focus chosen yet.", due: "Due today", overdue: "Overdue", inbox: (n) => `${n} item${n === 1 ? "" : "s"} in the inbox`, rituals: "Rituals" },
  tr: { focus: "Odak", noFocus: "Henüz odak seçilmedi.", due: "Bugün", overdue: "Gecikmiş", inbox: (n) => `Inbox'ta ${n} öğe`, rituals: "Ritüeller" }
};

/** One inventory pass for tasks, inbox and mentorships, without assembling two meeting agendas. */
export async function todaySummary(kernel: LifeMentor, vaultId: string): Promise<TodaySummary> {
  const { date, rituals } = await kernel.ritualStatus(vaultId);
  const vault = kernel.config.vaults.find(v => v.id === vaultId)!;
  const [focus, hours, files, calendar] = await Promise.all([
    currentFocus(kernel, vaultId, date), capacityOn(kernel, vaultId, date), vaultNotes(vault), kernel.weekSummary(vaultId, date)
  ]);
  const route = vault.routes.inbox;
  const prefix = route && route.folder.replace(/^\/+|\/+$/g, "") + "/";
  let inbox = 0, inboxNotes = 0;
  const tasks: Array<Task & { path: string; due: string }> = [];
  const mentorships: TodaySummary["mentorships"] = [];
  for (const { path } of files) {
    const content = await readFile(resolveMarkdownPath(vault.path, path), "utf8");
    const data = readFrontmatter(content);
    const access = accessFromMetadata(content, data);
    if (access === "none" || access === "restricted") continue;

    if (route && prefix && path.startsWith(prefix) && data?.status === route.status && inboxNotes < 50) {
      inboxNotes++;
      inbox += inboxLines(content).length;
    }
    const room = data?.type === "mentorship";
    if (room && data.status && data.status !== "active") continue;
    const practice = room ? sectionLines(content, "Practice") : null;
    const practiceDue: string[] = [];
    for (const task of parseTasks(content)) {
      if (task.status === "done" || task.status === "cancelled" || (task.due && task.due > date)) continue;
      const line = practice?.get(task.line);
      const item = line && practiceItem(line);
      if (item) practiceDue.push(item.topic);
      else if (task.due) tasks.push({ ...task, path, due: task.due });
    }
    if (room) {
      const nextAction = readSection(content, "Roadmap")?.startsWith("mentor-path-v1 ")
        ? readRoadmap(content).flatMap(s => s.steps).find(s => !s.done && !s.omitted)?.text ?? null
        : typeof data.next_action === "string" ? data.next_action.trim() || null : null;
      for (const item of await reviews(kernel, vaultId, path, content, date)) if (item.due <= date) practiceDue.push(item.topic);
      mentorships.push({ path, title: noteTitle(content, path), nextAction, practiceDue });
    }
  }

  mentorships.sort((a, b) => b.practiceDue.length - a.practiceDue.length || a.path.localeCompare(b.path));
  const due = tasks.sort(compareTasks).slice(0, 100);
  const firstLine = (text: string) => text.split("\n").map(line => line.replace(/^[-*]\s+/, "").trim()).find(Boolean) ?? text;
  return {
    date, rituals, inbox, mentorships, ...(calendar ? { calendar } : {}),
    focus: focus ? { text: firstLine(focus.text), source: focus.source } : null,
    capacity: hours ? { plannableMinutes: Math.round(hours.plannable * 60), bufferPercent: hours.bufferPercent, source: hours.source } : null,
    dueToday: due.filter(task => task.due === date).map(({ text, path }) => ({ text, path })),
    overdue: due.filter(task => task.due < date).map(({ text, path, due }) => ({ text, path, due }))
  };
}

export function formatRituals(rituals: RitualReport["rituals"], locale: Locale): string[] {
  return rituals.filter((status) => status.state !== "not-scheduled").map((status) => {
    const time = status.dueAt && status.state !== "done" && status.state !== "skipped" ? ` (${status.dueAt.slice(11, 16)})` : "";
    return `• ${TEXT[locale][status.id].title}: ${STATES[locale][status.state]}${time}`;
  });
}

export function formatNext(week: CalendarWeek, locale: Locale): string {
  const next = week.next;
  if (!next) return "";
  if (next.id) return next.title + " · " + next.minutes + (locale === "tr" ? " dk" : " min");
  if (next.minutes === 0) return locale === "tr" ? "Bir çalışma aralığı seç." : "Choose a time block.";
  return locale === "tr" ? `${next.minutes} dk içinde “${next.title}” için bir başarı ölçütü yaz.`
    : `Spend ${next.minutes} min writing one success criterion for “${next.title}”.`;
}

export function formatToday(summary: TodaySummary, locale: Locale = "en"): string {
  const words = WORDS[locale];
  const lines = [summary.date, summary.focus ? `${words.focus}: ${summary.focus.text}` : words.noFocus];
  if (summary.capacity) {
    const minutes = summary.capacity.plannableMinutes;
    lines.push(locale === "tr" ? `Planlanabilir süre: ${minutes} dk` : `Plannable time: ${minutes} min`);
  }
  if (summary.calendar) {
    const w = summary.calendar, tr = locale === "tr";
    lines.push(tr ? `Bu hafta · müsait ${w.availableMinutes ?? "?"} · tampon ${w.bufferMinutes} · plan ${w.plannedMinutes} · gerçekleşen ${w.actualMinutes} · kalan ${w.remainingMinutes ?? "?"} dk`
      : `Week · available ${w.availableMinutes ?? "?"} · buffer ${w.bufferMinutes} · planned ${w.plannedMinutes} · actual ${w.actualMinutes} · remaining ${w.remainingMinutes ?? "?"} min`);
    if (w.overMinutes) lines.push(tr ? `${w.overMinutes} dk fazla. Bir işi ertele veya kısalt.` : `${w.overMinutes} min over. Defer or shorten an action.`);
    if (w.next) lines.push(formatNext(w, locale));
  }
  if (summary.mentorships.length) {
    lines.push("", locale === "tr" ? "Mentorluklar:" : "Mentorships:");
    for (const room of summary.mentorships) {
      lines.push(`• ${room.title}${room.nextAction ? " — " + room.nextAction : ""}`);
      if (room.practiceDue.length) lines.push(`  ${locale === "tr" ? "Tekrar" : "Practice due"}: ${room.practiceDue.join(", ")}`);
    }
  }
  if (summary.dueToday.length) lines.push("", `${words.due}:`, ...summary.dueToday.map((task) => `• ${task.text}`));
  if (summary.overdue.length) lines.push("", `${words.overdue}:`, ...summary.overdue.map((task) => `• ${task.text} (${task.due})`));
  if (summary.inbox) lines.push("", words.inbox(summary.inbox));
  const rituals = formatRituals(summary.rituals, locale);
  if (rituals.length) lines.push("", `${words.rituals}:`, ...rituals);
  return lines.join("\n");
}
