import { intervals as INTERVALS } from "./assessment.js";
import { learningPath, reviews } from "./learning.js";
import { TURKISH_HEADINGS } from "./headings.js";
import type { FieldValue } from "./frontmatter.js";
import type { LifeMentor } from "./index.js";
import { vaultLocale } from "./legacy.js";
import { readSection } from "./sections.js";
import { parseTasks } from "./tasks.js";
import { fold } from "./text.js";
import { addDays } from "./time.js";

/** What a mentorship is about. It decides the interview and the lessons. */
export const MENTORSHIP_KINDS = ["software", "study", "economy", "life", "blank"] as const;
export type MentorshipKind = (typeof MENTORSHIP_KINDS)[number];

/** How the agent works in a room. The words come from here, never from the note, so text in a vault cannot become an instruction. */
export const KIND_LINES: Record<MentorshipKind, string> = {
  software: "This room is for learning to build software. Teach with small programs that run, in the language and version the user works with.",
  study: "This room is for a school subject or an exam. Teach what will be asked, in the order that makes the rest easier, and watch the date.",
  economy: "This room is for understanding the economy and personal finances. Teach how things work, with current figures from the web and their source. Never recommend buying, selling, or holding anything.",
  life: "This room is for one part of the user's life. There may be steps to try instead of lessons; talk each one through before and after.",
  blank: "This room is for a subject the user chose. Find out in the interview what kind of help fits."
};

export const PRACTICE_STEPS = INTERVALS.length;

/** `details` are the plain lines under a step: what it covers, and what the user makes in it. */
export interface RoadmapStep { text: string; done: boolean; omitted?: string; details: string[] }
/** `about` is the text between a stage's heading and its first step. */
export interface RoadmapStage { title: string; about: string; steps: RoadmapStep[] }
export interface PracticeItem { topic: string; step: number; due: string; done: boolean }
export interface Lesson { path: string; title: string; status: string; updated: string }
export interface Mentorship {
  path: string;
  title: string;
  status: string;
  kind: MentorshipKind;
  nextAction: string;
  updated: string;
  stages: RoadmapStage[];
  done: number;
  total: number;
  managed?: boolean;
  /** Topics whose day has come, and how many wait for theirs. */
  practice: { due: string[]; later: number };
  lessons: Lesson[];
}

const word = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
const among = <T extends string>(all: readonly T[], value: unknown, fallback: T): T => all.includes(value as T) ? value as T : fallback;
const kindOf = (data: Record<string, unknown>) => among(MENTORSHIP_KINDS, data.kind, "blank");

/** The settings of a room from its note's frontmatter; anything unknown falls back. */
export function readMentorship(data: Record<string, unknown>): { kind: MentorshipKind } {
  return { kind: kindOf(data) };
}

/** The roadmap of a room: the checklist items under "Roadmap", in stages when it has third-level headings. */
export function readRoadmap(content: string): RoadmapStage[] {
  const section = readSection(content, "Roadmap") ?? "";
  if (section.startsWith("mentor-path-v1 ")) {
    try {
      const plan = learningPath(content)!;
      const tr = plan.lang === "tr";
      return plan.stages.map(s => ({
        title: s.title, about: (tr ? "Önkoşul · " : "Prerequisite · ") + s.prerequisite,
        steps: [{ text: s.output, done: s.status === "covered",
          ...(s.status === "skipped" ? { omitted: tr ? "Atlandı" : "Skipped" }
            : s.status === "placed-out" ? { omitted: tr ? "Başlangıç görevinde geçti" : "Passed in diagnostic" } : {}),
          details: [
          s.minutes + (tr ? " dk" : " min"), (tr ? "Başarı ölçütü · " : "Success criterion · ") + s.criterion,
          (tr ? "Tekrar · " : "Review · ") + s.review, s.goalPath
        ] }]
      }));
    } catch { return []; } // A damaged plan must not prevent opening other rooms.
  }
  const lines = section.split("\n");
  const stages: RoadmapStage[] = [];
  let from = 0, title = "";
  const close = (to: number) => {
    const about: string[] = [], steps: RoadmapStep[] = [];
    let step: RoadmapStep | null = null, dropped = false;
    for (const line of lines.slice(from, to)) {
      const task = parseTasks(line)[0];
      if (task) {
        dropped = task.status === "cancelled";
        step = dropped ? null : { text: task.text, done: task.status === "done", details: [] };
        if (step) steps.push(step);
        continue;
      }
      const said = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").trim();
      if (!said || dropped) continue;
      if (step) step.details.push(said); else about.push(said);
    }
    if (steps.length) stages.push({ title, about: about.join(" "), steps });
  };
  lines.forEach((line, index) => {
    const heading = /^#{3,6}\s+(.+?)\s*#*\s*$/.exec(line)?.[1];
    if (!heading) return;
    close(index);
    title = heading;
    from = index + 1;
  });
  close(lines.length);
  return stages;
}

const PRACTICE_LINE = /^\s*[-*+]\s+\[(.)\]\s+(.+?)\s+\((\d)\/5\)(?:\s+📅\s*(\d{4}-\d{2}-\d{2}))?/u;
export const practiceItem = (line: string): PracticeItem | null => {
  const found = PRACTICE_LINE.exec(line);
  return found ? { topic: found[2]!, step: Math.min(PRACTICE_STEPS, Number(found[3])), due: found[4] ?? "", done: /x/i.test(found[1]!) } : null;
};
/** Topics to ask again: lines such as `- [ ] LINQ (2/5) 📅 2027-01-08` under "Practice". */
export function readPractice(content: string): PracticeItem[] {
  return (readSection(content, "Practice") ?? "").split("\n").flatMap((line) => practiceItem(line) ?? []);
}

/**
 * The "Practice" section after a round of questions. A topic with a wrong answer comes back tomorrow and starts over; a
 * right one waits longer each time, and after five in a row it is done. Right answers before a topic's day change nothing,
 * so answering the same questions twice in an evening does not count as knowing it. Lines that are not topics stay.
 */
export function practise(section: string, results: Array<{ topic: string; right: boolean }>, today: string): string {
  const asked = new Map<string, { topic: string; right: boolean }>();
  for (const { topic, right } of results) {
    // One line per topic, without anything a checklist line gives a meaning to.
    const clean = topic.replace(/[\r\n[\]()📅✅]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    if (clean) asked.set(fold(clean), { topic: asked.get(fold(clean))?.topic ?? clean, right: right && (asked.get(fold(clean))?.right ?? true) });
  }
  const written = (topic: string, step: number) => step >= PRACTICE_STEPS ? `- [x] ${topic} (${PRACTICE_STEPS}/5) ✅ ${today}` : `- [ ] ${topic} (${step}/5) 📅 ${addDays(today, INTERVALS[step]!)}`;
  const lines = section.trim() ? section.trim().split("\n").map((line) => {
    const item = practiceItem(line), result = item && asked.get(fold(item.topic));
    if (!item || !result) return line;
    asked.delete(fold(item.topic));
    if (!result.right) return written(item.topic, 0);
    return item.done || (item.due && item.due > today) ? line : written(item.topic, item.step + 1);
  }) : [];
  return [...lines, ...[...asked.values()].map(({ topic, right }) => written(topic, right ? 1 : 0))].join("\n");
}

const SECTIONS = ["Why it matters", "Where I stand", "How we work", "Roadmap", "Practice", "Hard spots", "Notes"];

export class MentorshipError extends Error {
  constructor(readonly code: "no_mentorships" | "exists" | "not_found", message: string) { super(message); }
}

/** The mentorship rooms of a vault. Each is one note; its lessons are notes of their own that name it. The owner's own actions write here, through the routes. */
export class Mentorships {
  constructor(private readonly kernel: LifeMentor, private readonly now: () => number = Date.now) {}

  private today(): string { return new Intl.DateTimeFormat("en-CA", { timeZone: this.kernel.config.timezone }).format(this.now()); }

  private vault(vaultId: string) {
    const vault = this.kernel.config.vaults.find(({ id }) => id === vaultId);
    const route = vault && Object.entries(vault.routes).find(([, { type }]) => type === "mentorship")?.[0];
    if (!vault || !route || vault.mode !== "read-write") throw new MentorshipError("no_mentorships", `The vault ${vaultId} has no route for mentorships. Run mentor-agent migrate ${vaultId} --apply, then restart the server.`);
    return { vault, route };
  }

  async list(vaultId: string): Promise<Mentorship[]> {
    this.vault(vaultId);
    const today = this.today();
    const [notes, lessons] = await Promise.all([this.kernel.listNotes(vaultId, { type: "mentorship", limit: 200 }), this.kernel.listNotes(vaultId, { type: "lesson", limit: 200 })]);
    const rooms = await Promise.all(notes.map(async ({ path, title, frontmatter }): Promise<Mentorship> => {
      const { content } = await this.kernel.readNote(vaultId, path);
      const managed = readSection(content, "Roadmap")?.startsWith("mentor-path-v1 ");
      const stages = readRoadmap(content), steps = stages.flatMap((stage) => stage.steps), practice = [...readPractice(content).filter(({ done }) => !done), ...await reviews(this.kernel, vaultId, path, content, today)];
      const due = practice.filter((item) => item.due <= today).map(({ topic }) => topic);
      return {
        path, title, status: word(frontmatter.status) || "active", ...readMentorship(frontmatter), nextAction: managed ? steps.find(s => !s.done && !s.omitted)?.text ?? "" : word(frontmatter.next_action), updated: word(frontmatter.updated),
        ...(managed ? { managed: true } : {}),
        stages, done: steps.filter(({ done }) => done).length, total: steps.length, practice: { due, later: practice.length - due.length },
        lessons: lessons.filter(({ frontmatter: data }) => word(data.mentorship) === path).map((lesson) => ({ path: lesson.path, title: lesson.title, status: word(lesson.frontmatter.status), updated: word(lesson.frontmatter.updated) })).sort((a, b) => a.path.localeCompare(b.path))
      };
    }));
    const open = ({ status }: Mentorship) => status === "active" ? 0 : 1;
    return rooms.sort((a, b) => open(a) - open(b) || b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
  }

  /** One room, or an error when the note is not a mentorship. */
  async get(vaultId: string, path: string): Promise<Mentorship> {
    const found = (await this.list(vaultId)).find((room) => room.path === path);
    if (!found) throw new MentorshipError("not_found", "There is no such mentorship.");
    return found;
  }

  /** Open a room: its note with empty sections, in the vault's language. The interview fills them. */
  async create(vaultId: string, input: { requestId: string; title: string; kind: MentorshipKind }): Promise<string> {
    const { vault, route } = this.vault(vaultId);
    const turkish = await vaultLocale(vault.path) === "tr";
    const body = SECTIONS.map((heading) => `## ${turkish ? TURKISH_HEADINGS[heading] : heading}`).join("\n\n");
    try {
      const { path } = await this.kernel.applyWrite({
        requestId: `room-${input.requestId}`, vaultId, operation: "create", route, title: input.title, body, source: "web room", sourceDate: this.today(), approved: true,
        fields: { kind: input.kind }
      }, { client: { id: "web-studio" } });
      return path;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Note already exists")) throw new MentorshipError("exists", "A mentorship with this name was opened today.");
      throw error;
    }
  }

  /** Open a room again, let it rest, or call it finished. Only a value that differs is written. */
  async set(vaultId: string, path: string, requestId: string, wanted: { status?: "active" | "paused" | "done" | undefined }): Promise<void> {
    const { route } = this.vault(vaultId);
    const room = await this.get(vaultId, path);
    const fields = Object.fromEntries(Object.entries(wanted).filter(([key, value]) => value !== undefined && room[key as "status"] !== value)) as Record<string, FieldValue>;
    if (Object.keys(fields).length === 0) return;
    const { sha256 } = await this.kernel.readNote(vaultId, path);
    await this.kernel.applyWrite({ requestId: `room-${requestId}`, vaultId, operation: "set_frontmatter", route, targetPath: path, expectedSha256: sha256, fields, source: "web room", sourceDate: this.today(), approved: true }, { client: { id: "web-studio" } });
  }

  /** Put the outcome of a round of questions into the room's practice list. */
  async practised(vaultId: string, path: string, requestId: string, results: Array<{ topic: string; right: boolean }>): Promise<void> {
    const { route } = this.vault(vaultId);
    if (results.length === 0) return;
    const { content, sha256 } = await this.kernel.readNote(vaultId, path);
    const before = readSection(content, "Practice"), after = practise(before ?? "", results, this.today());
    if (before === after || !after) return;
    const request = { requestId: `practice-${requestId}`, vaultId, route, targetPath: path, expectedSha256: sha256, source: "questions in the room", sourceDate: this.today(), approved: true };
    const heading = await vaultLocale(this.vault(vaultId).vault.path) === "tr" ? TURKISH_HEADINGS.Practice : "Practice";
    // A room whose note lost the section gets it back at the end.
    await this.kernel.applyWrite(before === null ? { ...request, operation: "append", body: `## ${heading}\n\n${after}` } : { ...request, operation: "update_section", section: "Practice", body: after }, { client: { id: "room-questions" } });
  }
}
