export { overview } from "./overview.js";
import { goalContext } from "./goal-context.js";
import { initializeInventory, inventory, withInventory } from "./inventory.js";
import { MeetingKind, meetingAgenda } from "./meeting.js";
export { MeetingKind, MeetingRequest, saveMeeting } from "./meeting.js";
import { readWeek } from "./calendar.js";
export { LearningRequest, LearningQuery, learningGet, saveLearning } from "./learning.js";
export { WeekRequest, saveWeek, type CalendarWeek } from "./calendar.js";
import { ExistingGoal } from "./plan.js";
export { PlanApproval, PlanSchema, savePlan } from "./plan.js";
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { parseEnv } from "node:util";
import { z } from "zod";
import { detectEol, frontmatterBlock, frontmatterEnd, readFrontmatter, setFrontmatter, type FieldValue } from "./frontmatter.js";
import { PERIODS, periodKey, periodRange, type Period } from "./periods.js";
import { type VaultGrants } from "./access.js";
import { buildAgenda } from "./agenda.js";
import { periodInsights, type Insights } from "./insights.js";
import { replaceFile, withFileLock } from "./files.js";
import { commitPaths, contentBefore, requestCommit, type HistoryResult } from "./history.js";
import { ritualCalendar } from "./ics.js";
import { aliasEnv, defaultStateDir, vaultMetaDir } from "./legacy.js";
import { AgentSchema } from "./agent.js";
import { SpeechSchema } from "./speech.js";
import { NotificationsSchema } from "./nudges.js";
import { evaluateRituals, parseQuietHours, RITUAL_FIELDS, RITUAL_IDS, type Outcome, type QuietHours, type RitualId, type RitualStatus } from "./rituals.js";
import { rankNotes, type Candidate } from "./ranking.js";
import { COMPANION_NOTE, readCompanion, readPurposes, SLIDERS, type Companion, type Purpose } from "./companion.js";
import { aiAccessFor, isInside, markdownFiles, resolveMarkdownPath } from "./notes.js";
import { replaceSection } from "./sections.js";
import { fold } from "./text.js";
import { parseTasks, compareTasks, type Task } from "./tasks.js";
import { isoInZone } from "./time.js";

export { periodKey, periodRange, PERIODS, type Period } from "./periods.js";
export { parseTasks, type Task, type TaskPriority, type TaskStatus } from "./tasks.js";
export { readFrontmatter, setFrontmatter, type FieldValue } from "./frontmatter.js";
export { startHistory } from "./history.js";
export { BACKUP_SETTINGS, BackupError, backupKey, Backups, parseRemote, restoreBackup, type BackupProblem, type BackupView, type Remote, type RestoredSettings } from "./backup.js";
export { installSpeech, setSpeech, SOFTWARE_TERMS, SpeechSchema, type SpeechConfig } from "./speech.js";
export { AgentSchema, agentEnv, agentModels, checkAgent, findAgent, RUNNER_NAMES, RUNNERS, setAgent, type AgentCheck, type AgentConfig, type AgentModel, type Runner } from "./agent.js";
export { replaceFile } from "./files.js";
export { applyWaiting } from "./pending.js";
export { fold } from "./text.js";
export { noteTitle } from "./notes.js";
export { OwnerLibrary, type Book, type Change, type ChangeDetail } from "./library.js";
export { resolveMarkdownPath } from "./notes.js";
export { readSection, replaceSection } from "./sections.js";
export type { Insights, RitualConsistency } from "./insights.js";
export { BriefsSchema, briefAgenda, defaultCreateMessage, prepareBrief, type BriefsConfig, type BriefResult, type CreateMessage } from "./briefs.js";
export { createAgentToken, findAgentToken, grantScopes, grantsFromScopes, listAgentTokens, parseVaultGrants, revokeAgentToken, type AgentToken, type VaultGrants } from "./access.js";
export { capture, inboxItems, type CaptureResult, type InboxNote } from "./capture.js";
export { actionLink, actionSecret, verifyAction, NUDGE_ACTIONS, type NudgeAction } from "./actions.js";
export { COMPANION_NOTE, PURPOSES, readCompanion, readPurposes, SLIDERS, teachingLines, type Companion, type Purpose, type Slider } from "./companion.js";
export { TURKISH_HEADINGS } from "./headings.js";
export { KIND_LINES, MENTORSHIP_KINDS, MentorshipError, Mentorships, PRACTICE_STEPS, practise, readMentorship, readPractice, readRoadmap, type Lesson, type Mentorship, type MentorshipKind } from "./mentorship.js";
export { currentScopes, defaultConfigPath, defaultStateDir, VAULT_META_DIR, vaultLocale, vaultMetaDir } from "./legacy.js";
export { HOMEWORK_LIMITS, homeworkCommand, LINK_TOOLS, plainName, withoutSecrets, type HomeworkResult, type HomeworkTask, type LinkTool, type SessionReport } from "./link-client.js";
export { LinkError, SessionLinks, type LinkView, type ReportResult } from "./links.js";
export { pollTelegram, telegramChats } from "./telegram.js";
export { formatNext, formatRituals, formatToday, todaySummary, type TodaySummary } from "./today.js";
export { RITUAL_FIELDS, RITUAL_IDS, type QuietHours, type RitualId, type RitualState, type RitualStatus } from "./rituals.js";
export { ChannelSchema, createChannel, desktopCommand, type Channel, type ChannelConfig, type ChannelDeps, type NudgeMessage } from "./channels.js";
export { applyNudgeAction, performLinkedAction, decideNudges, loadNudgeState, notificationsVault, NotificationsSchema, nudgeMessage, pauseNudges, sendNotice, sendTestNotification, skipRitual, snoozeRitual, tick, type NotificationsConfig, type NudgeState, type TickResult } from "./nudges.js";

/** Keys no route may change: identity, provenance, and access. Lowering ai_access stays a human action. */
export const PROTECTED_FIELDS = ["id", "type", "created", "updated", "source", "source_date", "privacy", "ai_access"] as const;
const FIELD_NAME = /^[a-z][a-z0-9_]{0,63}$/;

const RouteSchema = z.object({
  folder: z.string().min(1),
  type: z.string().min(1),
  status: z.string().min(1),
  area: z.string().min(1),
  moc: z.string().optional(),
  policy: z.enum(["auto", "review", "deny"]).default("review"),
  /** One note per period, named by its period key. Routes of type `daily` default to `day`. */
  period: z.enum(PERIODS).optional(),
  /**
   * A rollup route takes short, linked outcomes from other vaults: `create` and `set_frontmatter` only, a body
   * of at most 600 characters, and a link to the detailed record (a wikilink, a URL, or `vault:path.md`).
   */
  rollup: z.boolean().optional(),
  /** `restricted`: notes created here are left out of reads and searches unless the request asks for them. */
  aiAccess: z.enum(["context", "restricted"]).optional(),
  /** Frontmatter keys that `create` and `set_frontmatter` may set on this route (default none). */
  fields: z.array(z.string().regex(FIELD_NAME).refine((key) => !(PROTECTED_FIELDS as readonly string[]).includes(key), { error: ({ input }) => `${String(input)} is a protected field and cannot be writable.` })).optional()
});

export type RoutePolicy = z.infer<typeof RouteSchema>["policy"];
export type RouteConfig = z.infer<typeof RouteSchema>;

const VaultSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-_]*$/),
  kind: z.enum(["personal", "project", "research", "startup", "work"]),
  path: z.string().min(1),
  mode: z.enum(["read-only", "read-write"]),
  routes: z.record(z.string(), RouteSchema).default({}),
  bundle: z.array(z.string().min(1)).optional(),
  /** The note whose frontmatter holds the planning method and ritual schedule (default `system/Method.md`). */
  methodNote: z.string().min(1).optional(),
  /** `git`: commit every applied write in the vault's repository, which makes `undo` possible. */
  history: z.enum(["git"]).optional(),
  /** Folders that search, listing, and task queries skip (default `_templates`). Validation still checks them. */
  ignore: z.array(z.string().min(1)).optional()
});

function isValidTimeZone(value: string): boolean {
  try { new Intl.DateTimeFormat("en-CA", { timeZone: value }); return true; } catch { return false; }
}

const ConfigSchema = z.object({
  version: z.literal(1),
  /** Defaults to `.life-mentor-data` beside the config. */
  stateDir: z.string().optional(),
  timezone: z.string().refine(isValidTimeZone, "Unknown IANA time zone.").default(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
  vaults: z.array(VaultSchema).min(1),
  /** Ritual reminders; absent means none are sent. */
  notifications: NotificationsSchema.optional(),
  /** The agent that answers in the library room; absent means conversations happen only in connected AI apps. */
  agent: AgentSchema.optional(),
  /** Speech recognition on this computer; absent means the browser does it. */
  speech: SpeechSchema.optional()
});

function FieldValueSchema() {
  const text = z.string().max(500).refine((value) => !/[\r\n]/.test(value), "Frontmatter values must be a single line.");
  const scalar = z.union([text, z.number().finite()]);
  return z.union([scalar, z.boolean(), z.null(), z.array(scalar).max(50)]);
}

export const WriteRequestSchema = z.object({
  requestId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/, "requestId must be 8-128 characters: letters, digits, dot, underscore, or hyphen."),
  vaultId: z.string().min(1),
  operation: z.enum(["create", "append", "update_section", "set_frontmatter"]),
  route: z.string().min(1),
  /** Required for create; ignored by the other operations. */
  title: z.string().min(1).max(180).optional(),
  /** Required for create, append, and update_section; not accepted for set_frontmatter. */
  body: z.string().min(1).optional(),
  /** Frontmatter to set on create or set_frontmatter; null removes a key. Keys must be in the route's `fields`. */
  fields: z.record(z.string().regex(FIELD_NAME), FieldValueSchema()).optional(),
  targetPath: z.string().optional(),
  section: z.string().trim().min(1).max(180).optional(),
  expectedSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  source: z.string().min(1),
  sourceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  approved: z.boolean().optional()
});

export type LifeMentorConfig = z.infer<typeof ConfigSchema> & { stateDir: string };
export type VaultConfig = z.infer<typeof VaultSchema>;
export type WriteRequest = z.infer<typeof WriteRequestSchema>;

export interface SearchHit {
  vaultId: string;
  path: string;
  title: string;
  lineStart: number;
  lineEnd: number;
  excerpt: string;
  sha256: string;
  /** Set when no note has every term and this one has only some of them. */
  partial?: true;
}

export interface PreviewResult {
  requestId: string;
  vaultId: string;
  path: string;
  operation: WriteRequest["operation"];
  policy: RoutePolicy;
  beforeSha256: string | null;
  afterSha256: string;
  changedBytes: number;
  preview: string;
}
export type ApplyResult = PreviewResult & { appliedAt: string; replayed: boolean; history?: HistoryResult };

/** Who asked for a write. `id` comes from authentication; `name` is what the client calls itself. */
export type { HomeworkLookup } from "./assessment.js";
export interface WriteContext { assessment?: { hash: string; body: string }; client?: { id?: string; name?: string } }

export interface KernelOptions {
  /** Disable reuse to compare with a fresh Markdown scan. */
  indexed?: boolean;
  /** Clock used for dates and timestamps; tests pass a fixed one. */
  now?: () => Date;
}

interface Receipt { fingerprint: string; state?: "pending" | "applied"; context?: WriteContext; result: PreviewResult & { appliedAt?: string; history?: HistoryResult } }

const ROLLUP_MAX_CHARS = 600;
const ROLLUP_LINK = /\[\[[^\]]+\]\]|https?:\/\/\S+|\b[a-z0-9][a-z0-9-_]*:[^\s]+\.md\b/;

/** Starter vault layout this release writes and migrates to. */
export const LAYOUT_VERSION = 5;
/** Notes and templates that layout 4 added; a migration copies the ones a vault lacks. */
export const LAYOUT_4_NOTES = [
  "_templates/Course.md", "_templates/Book.md", "_templates/Idea.md", "_templates/Finance.md",
  "companion/Companion.md", "schedule/Week Themes.md", "state/Open Questions.md",
  "courses/Courses.md", "books/Books.md", "ideas/Ideas.md", "finances/Finances.md"
];
/** What layout 5 added: mentorship rooms and their lessons. */
export const LAYOUT_5_NOTES = ["_templates/Mentorship.md", "_templates/Lesson.md", "mentorships/Mentorships.md", "lessons/Lessons.md"];
const DAILY_TEMPLATE_FIELDS: Record<string, FieldValue> = { energy: "", focus_hours: "", morning_plan: "", circle: "", circle_at: "" };


function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function stableNoteId(vaultId: string, requestId: string): string {
  const bytes = Buffer.from(sha256(`${vaultId}:${requestId}`).slice(0, 32), "hex");
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function localDate(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

export const DEFAULT_BUNDLE = [
  "AGENTS.md",
  "system/AI Context.md",
  "system/Method.md",
  "state/Current State.md",
  "profile/Profile.md",
  "schedule/Capacity.md",
  "schedule/Near-Term Plan.md"
];

export interface BundleNote { path: string; sourceDate?: string; source?: string; sha256: string; truncated: boolean; content: string }
export interface ContextBundle {
  goalPath?: string;
  vaultId: string;
  date: string;
  notes: BundleNote[];
  skipped: Array<{ path: string; reason: "missing" | "excluded" | "restricted" | "budget" }>;
  totalChars: number;
  /** What the vault is for, chosen at setup. */
  purposes?: Purpose[];
  /** The companion the user designed, with the voice to use in planning conversations. */
  companion?: Companion;
  /** Ritual state right now; present when the bundle is for today. */
  rituals?: RitualReport;
}

export interface RitualReport {
  vaultId: string;
  /** The current time in the configured zone. */
  now: string;
  date: string;
  timeZone: string;
  quietHours: QuietHours | null;
  rituals: RitualStatus[];
  /** Set when the method note cannot be read, so no ritual is scheduled. */
  error?: string;
}

export interface Backlink { path: string; line: number; excerpt: string; sha256: string }

// Letters that NFKD does not decompose into an ASCII base letter.
const TRANSLITERATIONS: Record<string, string> = { "\u0131": "i", "\u00df": "ss", "\u00e6": "ae", "\u00f8": "o", "\u0153": "oe", "\u0111": "d", "\u0142": "l", "\u00fe": "th" };

function slugify(value: string, fallback: string): string {
  const normalized = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const ascii = normalized.replace(/[\u0131\u00df\u00e6\u00f8\u0153\u0111\u0142\u00fe]/g, (letter) => TRANSLITERATIONS[letter]!);
  const slug = ascii.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || fallback;
}

function yamlValue(value: string): string {
  return JSON.stringify(value);
}

/** The route that holds daily notes: the one typed `daily`, or else the only route that keeps one note per day. */
function dailyRouteOf(vault: VaultConfig): [string, RouteConfig] | undefined {
  const entries = Object.entries(vault.routes);
  const typed = entries.filter(([, route]) => route.type === "daily");
  if (typed.length > 0) return typed[0];
  const perDay = entries.filter(([, route]) => routePeriod(route) === "day");
  return perDay.length === 1 ? perDay[0] : undefined;
}

/** The period of a route, if it keeps one note per period. Older configs mark daily notes only by type. */
function routePeriod(route: RouteConfig): Period | undefined {
  return route.period ?? (route.type === "daily" ? "day" : undefined);
}

function assertReadable(content: string, includeRestricted: boolean): void {
  const access = aiAccessFor(content);
  if (access === "none") throw new Error("This note is excluded from AI access.");
  if (access === "restricted" && !includeRestricted) throw new Error("This note requires explicit restricted access.");
}

async function readReceipt(path: string): Promise<Receipt | null> {
  try { return JSON.parse(await readFile(path, "utf8")) as Receipt; } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}


function bumpUpdated(content: string, today: string): string {
  const lines = content.split(/\r?\n/);
  const end = frontmatterEnd(lines);
  for (let index = 1; index < end - 1; index += 1) {
    if (/^updated:/.test(lines[index]!)) {
      lines[index] = `updated: ${yamlValue(today)}`;
      return lines.join(detectEol(content));
    }
  }
  return content;
}


/**
 * Read `KEY=value` lines from a `.env` file beside the config into `process.env`, without overriding
 * variables that are already set. Scheduled tasks start without the user's shell, so secrets such as
 * the ntfy topic reach them this way. Variables under their old LIFEKERNEL_ names count too. Returns the keys it set.
 */
export async function loadEnvBeside(configPath: string, env: NodeJS.ProcessEnv = process.env): Promise<string[]> {
  aliasEnv(env);
  let text: string;
  try { text = await readFile(join(dirname(resolve(configPath)), ".env"), "utf8"); } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const loaded: string[] = [];
  for (const [key, value] of Object.entries(parseEnv(text))) {
    if (env[key] !== undefined) continue;
    env[key] = value;
    loaded.push(key);
  }
  aliasEnv(env);
  return loaded;
}

export async function loadConfig(configPath: string): Promise<LifeMentorConfig> {
  const absoluteConfig = resolve(configPath);
  const text = await readFile(absoluteConfig, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(`No config at ${absoluteConfig}. Run "npm run cli -- init" to create one, copy life-mentor.config.example.json to life-mentor.config.json, or point LIFE_MENTOR_CONFIG or --config at your config.`);
  });
  const raw = JSON.parse(text) as unknown;
  const parsed = ConfigSchema.parse(raw);
  const base = dirname(absoluteConfig);
  return {
    ...parsed,
    stateDir: resolve(base, parsed.stateDir ?? defaultStateDir(base)),
    vaults: parsed.vaults.map((vault) => ({
      ...vault,
      // A config from before a slider was added still lets the studio write it. These are only numbers from 1 to 5.
      routes: Object.fromEntries(Object.entries(vault.routes).map(([name, route]) => [name, route.type === "companion" && route.fields ? { ...route, fields: [...new Set([...route.fields, ...SLIDERS])] } : route])),
      path: resolve(base, vault.path)
    }))
  };
}

export class LifeMentor {
  private readonly now: () => Date;

  constructor(public readonly config: LifeMentorConfig, options: KernelOptions = {}) {
    this.now = options.now ?? (() => new Date());
    initializeInventory(this, options.indexed !== false);
  }

  week(vaultId: string, date = this.today()) {
    return readWeek(this, vaultId, date, "always");
  }

  /** An unavailable calendar must not hide the rest of the daily view. */
  async weekSummary(vaultId: string, date = this.today()) {
    const week = await readWeek(this, vaultId, date, "if-present").catch(() => null);
    return week?.sha256 ? week : null;
  }

  private today(): string {
    return localDate(this.config.timezone, this.now());
  }

  /**
   * A view of this kernel that sees only the granted vaults; vaults granted for reading only become read-only.
   * Every method then behaves as if the other vaults did not exist. State, locks, and the clock are shared.
   */
  restrictTo(grants: VaultGrants): LifeMentor {
    const vaults = this.config.vaults
      .filter((vault) => grants.read.includes(vault.id) || grants.write.includes(vault.id))
      .map((vault) => grants.write.includes(vault.id) ? vault : { ...vault, mode: "read-only" as const });
    const view = new LifeMentor({ ...this.config, vaults }, { now: this.now });
    initializeInventory(view, false, this);
    return view;
  }

  private vault(id: string): VaultConfig {
    const vault = this.config.vaults.find((candidate) => candidate.id === id);
    if (!vault) throw new Error(`Unknown vault: ${id}`);
    return vault;
  }

  listVaults() {
    return this.config.vaults.map(({ id, kind, mode, routes }) => ({
      id, kind, mode,
      routes: Object.entries(routes).map(([name, route]) => ({ name, folder: route.folder, type: route.type, policy: route.policy, ...(routePeriod(route) ? { period: routePeriod(route) } : {}), ...(route.rollup ? { rollup: true } : {}), ...(route.aiAccess ? { aiAccess: route.aiAccess } : {}), fields: route.fields ?? [] }))
    }));
  }

  async doctor() {
    const checks = [];
    for (const vault of this.config.vaults) {
      const ok = await stat(vault.path).then((info) => info.isDirectory(), () => false);
      checks.push({ vaultId: vault.id, path: vault.path, mode: vault.mode, ok });
    }
    return { ok: checks.every((item) => item.ok), checks, stateDir: this.config.stateDir };
  }

  async readNote(vaultId: string, path: string, includeRestricted = false) {
    const vault = this.vault(vaultId);
    const absolute = resolveMarkdownPath(vault.path, path);
    const content = await readFile(absolute, "utf8");
    assertReadable(content, includeRestricted);
    return { vaultId, path: relative(vault.path, absolute).replaceAll("\\", "/"), content, sha256: sha256(content) };
  }

  /**
   * Find the notes that answer a query, best match first, with up to three lines from each. Every term must appear
   * in the note, in any order; when no note has them all, the closest ones are returned and marked `partial`.
   * Matching ignores case and accents. `type` and `status` filter by frontmatter.
   */
  async search(query: string, vaultId?: string, limit = 20, includeRestricted = false, filter: { type?: string; status?: string } = {}): Promise<SearchHit[]> {
    const terms = new Set(fold(query).split(/\s+/).filter(Boolean)).size;
    if (terms === 0) throw new Error("Search query cannot be empty.");
    const candidates: Array<Candidate & { vaultId: string }> = [];
    for (const vault of vaultId ? [this.vault(vaultId)] : this.config.vaults) {
      for (const { path, content, data, title, folded, foldedTitle } of await inventory(this, vault, includeRestricted)) {
        if ((filter.type && data.type !== filter.type) || (filter.status && data.status !== filter.status)) continue;
        candidates.push({ vaultId: vault.id, path, content, title, folded, foldedTitle, status: String(data.status ?? ""), updated: typeof data.updated === "string" ? data.updated : "" });
      }
    }
    const recentAfter = new Date(this.now().getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
    const hits: SearchHit[] = [];
    for (const { note, matched, lines } of rankNotes(candidates, query, { recentAfter })) {
      const all = note.content.split(/\r?\n/);
      for (const index of lines) {
        if (hits.length >= limit) return hits;
        const start = Math.max(0, index - 1);
        const end = Math.min(all.length, index + 2);
        hits.push({ vaultId: note.vaultId, path: note.path, title: note.title, lineStart: start + 1, lineEnd: end, excerpt: all.slice(start, end).join("\n"), sha256: sha256(note.content), ...(matched < terms ? { partial: true as const } : {}) });
      }
    }
    return hits;
  }

  /**
   * Look up the single note for the period containing a date (default: today in the configured time zone)
   * on a route that keeps one note per period. Pass `route`, or `period` when only one route has it.
   */
  async periodNote(vaultId: string, options: { route?: string; period?: Period; date?: string } = {}) {
    const vault = this.vault(vaultId);
    const date = options.date ?? this.today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD.");
    let candidates = Object.entries(vault.routes).filter(([name, route]) => routePeriod(route) && (!options.route || name === options.route) && (!options.period || routePeriod(route) === options.period));
    // Other routes may keep one note per day too (an inbox, for example); the daily note is the one typed daily.
    if (options.period === "day" && !options.route && candidates.length > 1) {
      const daily = candidates.filter(([, route]) => route.type === "daily");
      if (daily.length === 1) candidates = daily;
    }
    const described = options.period === "day" ? "daily" : options.period ? `${options.period}ly` : "periodic";
    if (candidates.length === 0) throw new Error(`Vault ${vault.id} has no ${described} route${options.route ? ` named ${options.route}` : ""}.`);
    if (candidates.length > 1) throw new Error(`Several ${described} routes exist; pass route.`);
    const [name, route] = candidates[0]!;
    const period = routePeriod(route)!;
    const key = periodKey(period, date);
    const base = { vaultId: vault.id, date, route: name, policy: route.policy, period, key, ...periodRange(period, date), path: `${route.folder}/${key}.md` };
    try {
      const note = await this.readNote(vault.id, base.path);
      return { ...base, exists: true as const, path: note.path, content: note.content, sha256: note.sha256 };
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return { ...base, exists: false as const };
    }
  }

  /** Look up the single daily note for a date (default: today in the configured time zone). */
  async dailyNote(vaultId: string, date?: string, routeName?: string) {
    return this.periodNote(vaultId, { period: "day", ...(date ? { date } : {}), ...(routeName ? { route: routeName } : {}) });
  }

  /**
   * Where each ritual stands right now: not scheduled, upcoming, due, overdue, done, or skipped, with the
   * streak and recently missed days. The schedule comes from the method note's frontmatter; completion
   * comes from the daily note's `morning_plan` and `circle` fields and the review notes' `status`.
   */
  async ritualStatus(vaultId: string, options: { at?: Date } = {}): Promise<RitualReport> {
    const vault = this.vault(vaultId);
    const now = options.at ?? this.now();
    const timeZone = this.config.timezone;
    const today = localDate(timeZone, now);
    const report: RitualReport = { vaultId: vault.id, now: isoInZone(now, timeZone), date: today, timeZone, quietHours: null, rituals: [] };
    let method: Record<string, unknown>;
    try {
      method = readFrontmatter((await this.readNote(vault.id, vault.methodNote ?? "system/Method.md")).content) ?? {};
    } catch (error: unknown) {
      report.rituals = RITUAL_IDS.map((id) => ({ id, state: "not-scheduled" as const }));
      report.error = `Method note unavailable: ${error instanceof Error ? error.message : String(error)}`;
      return report;
    }
    try { report.quietHours = parseQuietHours(method.quiet_hours); } catch (error: unknown) {
      report.error = error instanceof Error ? error.message : String(error);
    }

    const outcome = (value: unknown): Outcome => value === "done" || value === "skipped" ? value : null;
    const dailyCache = new Map<string, Record<string, unknown> | null>();
    const firstActiveDate = await this.firstDailyDate(vault);
    report.rituals = await evaluateRituals(method, {
      now, timeZone, today, firstActiveDate,
      dailyOutcome: async (date, field) => {
        if (!dailyCache.has(date)) {
          // A note the agent may not read counts as not done; its fields are never exposed.
          const found = await this.dailyNote(vault.id, date).catch(() => null);
          dailyCache.set(date, found?.exists ? readFrontmatter(found.content) : null);
        }
        return outcome(dailyCache.get(date)?.[field]);
      },
      periodOutcome: async (period, date) => {
        const found = await this.periodNote(vault.id, { period, date });
        if (!found.exists) return null;
        const status = readFrontmatter(found.content)?.status;
        return status === "complete" ? "done" : status === "skipped" ? "skipped" : null;
      }
    });
    return report;
  }

  /**
   * Deterministic insights for the week, month, or quarter containing a date (default today): energy and its
   * weekday pattern, focus against stated capacity, ritual consistency, and tasks planned again and again.
   */
  async insights(vaultId: string, options: { period?: "week" | "month" | "quarter"; date?: string } = {}): Promise<Insights> {
    const vault = this.vault(vaultId);
    const date = options.date ?? this.today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD.");
    return periodInsights(this, vault.id, options.period ?? "week", date, this.today());
  }

  /** The ritual schedule as an iCalendar feed: names and times only, never note content. */
  async ritualCalendar(vaultId: string): Promise<string> {
    const vault = this.vault(vaultId);
    const method = readFrontmatter((await this.readNote(vault.id, vault.methodNote ?? "system/Method.md")).content) ?? {};
    const now = this.now();
    return ritualCalendar(method, { timeZone: this.config.timezone, vaultId: vault.id, today: localDate(this.config.timezone, now), now, locale: this.config.notifications?.locale ?? "en" });
  }

  /** What a ritual should cover on a date (default today), with sources. Reads only notes the agent may read. */
  async ritualAgenda(vaultId: string, ritual: RitualId, options: { date?: string } = {}) {
    const vault = this.vault(vaultId);
    if (!(RITUAL_IDS as readonly string[]).includes(ritual)) throw new Error(`Unknown ritual: ${ritual}. Known: ${RITUAL_IDS.join(", ")}.`);
    const date = options.date ?? this.today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD.");
    return withInventory(this, vaultId, () => this.assembleAgenda(vault, ritual, date));
  }

  private async assembleAgenda(vault: VaultConfig, ritual: RitualId, date: string) {
    const vaultId = vault.id;
    const first = await this.firstDailyDate(vault);
    const [agenda, calendar] = await Promise.all([
      buildAgenda(this, vault.id, ritual, date, this.today(), first),
      this.weekSummary(vaultId, date)
    ]);
    const kind = MeetingKind.safeParse(ritual);
    const meeting = kind.success ? await meetingAgenda(this, vaultId, kind.data, date, calendar, first) : null;
    return { ...agenda, ...(calendar ? { calendar } : {}), ...(meeting ? { meeting } : {}) };
  }

  /** The date of the earliest daily note. Nothing before it can have been missed. */
  private async firstDailyDate(vault: VaultConfig): Promise<string | null> {
    const route = dailyRouteOf(vault)?.[1];
    if (!route) return null;
    const names = await readdir(resolve(vault.path, route.folder)).catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return [] as string[]; throw error; });
    return names.filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name)).map((name) => name.slice(0, 10)).sort()[0] ?? null;
  }

  /** List notes by frontmatter. Notes without the filtered value are left out. */
  async listNotes(vaultId: string, filter: { type?: string; status?: string; area?: string; folder?: string; updatedBefore?: string; updatedAfter?: string; includeRestricted?: boolean; limit?: number } = {}) {
    return this.matchingNotes(vaultId, filter, Math.min(Math.max(filter.limit ?? 50, 1), 200));
  }

  /** Check the entire goal folder so an older goal cannot fall off the first page. */
  async planGoals(vaultId: string) {
    const folder = this.vault(vaultId).routes.goal?.folder;
    if (!folder) return [];
    const notes = await this.matchingNotes(vaultId, { type: "goal", folder }, Infinity);
    return notes.map(({ path, title, sha256 }) => ({ path, title, sha256 }));
  }

  private async matchingNotes(vaultId: string, filter: NonNullable<Parameters<LifeMentor["listNotes"]>[1]>, limit: number) {
    const vault = this.vault(vaultId);
    const folder = filter.folder ? `${filter.folder.replace(/^\/+|\/+$/g, "")}/` : undefined;
    const notes: Array<{ path: string; title: string; frontmatter: Record<string, unknown>; sha256: string }> = [];
    for (const { path, content, data, title } of await inventory(this, vault, filter.includeRestricted)) {
      if (folder && !path.startsWith(folder)) continue;
      if (filter.type && data.type !== filter.type) continue;
      if (filter.status && data.status !== filter.status) continue;
      if (filter.area && data.area !== filter.area) continue;
      const updated = typeof data.updated === "string" ? data.updated : "";
      if (filter.updatedBefore && !(updated && updated < filter.updatedBefore)) continue;
      if (filter.updatedAfter && !(updated && updated > filter.updatedAfter)) continue;
      notes.push({ path, title, frontmatter: structuredClone(data), sha256: sha256(content) });
      if (notes.length >= limit) break;
    }
    return notes;
  }

  /**
   * Open checklist items in Obsidian Tasks format, ordered by due date, then priority.
   * `dueBy` keeps tasks due on or before a date; undated tasks are kept unless `includeUndated` is false.
   */
  async openTasks(filter: { vaultId?: string; path?: string; type?: string; area?: string; dueBy?: string; includeUndated?: boolean; includeRestricted?: boolean; limit?: number } = {}) {
    if (filter.path && !filter.vaultId) throw new Error("path requires vaultId.");
    const limit = Math.min(Math.max(filter.limit ?? 100, 1), 500);
    const vaults = filter.vaultId ? [this.vault(filter.vaultId)] : this.config.vaults;
    const found: Array<Task & { vaultId: string; path: string; sha256: string }> = [];
    for (const vault of vaults) {
      const single = filter.path ? await this.readNote(vault.id, filter.path, filter.includeRestricted) : null;
      const files = single ? [{ ...single, data: readFrontmatter(single.content) ?? {}, tasks: parseTasks(single.content) }]
        : await inventory(this, vault, filter.includeRestricted);
      for (const { path, data, content, tasks } of files) {
        if ((filter.type && data.type !== filter.type) || (filter.area && data.area !== filter.area)) continue;
        if (!tasks.length) continue;
        const hash = sha256(content);
        for (const task of tasks) {
          if (task.status === "done" || task.status === "cancelled") continue;
          if (filter.dueBy && (task.due ? task.due > filter.dueBy : filter.includeUndated === false)) continue;
          if (!filter.dueBy && filter.includeUndated === false && !task.due) continue;
          found.push({ vaultId: vault.id, path, sha256: hash, ...task });
        }
      }
    }
    found.sort(compareTasks);
    return found.slice(0, limit);
  }

  /**
   * Assemble the minimum context for a session: the vault's bundle notes, today's daily note,
   * and the most recent earlier daily notes, within a character budget.
   * Each entry carries the hash of the full note so a later write can cite it.
   */
  async contextBundle(vaultId: string, options: { date?: string; goalPath?: string; includeRestricted?: boolean; maxChars?: number; recentDaily?: number } = {}): Promise<ContextBundle> {
    const vault = this.vault(vaultId);
    const date = options.date ?? this.today();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("date must be YYYY-MM-DD.");
    const includeRestricted = options.includeRestricted === true;
    let remaining = Math.min(Math.max(options.maxChars ?? 24000, 1000), 200000);
    if (options.goalPath !== undefined) return goalContext(this, vault, options.goalPath, date, remaining, includeRestricted);
    const paths = [...(vault.bundle ?? DEFAULT_BUNDLE)];

    const dailyRoute = dailyRouteOf(vault)?.[1];
    if (dailyRoute) {
      let names: string[] = [];
      try { names = await readdir(resolve(vault.path, dailyRoute.folder)); } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
      const earlier = names.filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name)).map((name) => name.slice(0, 10)).filter((day) => day < date).sort().reverse();
      const recent = [date, ...earlier.slice(0, Math.max(0, Math.min(options.recentDaily ?? 3, 14)))];
      for (const day of recent) paths.push(`${dailyRoute.folder}/${day}.md`);
    }

    const notes: BundleNote[] = [];
    const skipped: ContextBundle["skipped"] = [];
    let totalChars = 0;
    for (const path of [...new Set(paths)]) {
      if (remaining <= 0) { skipped.push({ path, reason: "budget" }); continue; }
      try {
        const note = await this.readNote(vault.id, path, includeRestricted);
        const truncated = note.content.length > remaining;
        const content = truncated ? note.content.slice(0, remaining) : note.content;
        remaining -= content.length;
        totalChars += content.length;
        notes.push({ path: note.path, sha256: note.sha256, truncated, content });
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") skipped.push({ path, reason: "missing" });
        else if (error instanceof Error && /excluded from AI access/.test(error.message)) skipped.push({ path, reason: "excluded" });
        else if (error instanceof Error && /restricted access/.test(error.message)) skipped.push({ path, reason: "restricted" });
        else throw error;
      }
    }
    const bundle: ContextBundle = { vaultId: vault.id, date, notes, skipped, totalChars };
    const frontmatter = async (path: string) => this.readNote(vault.id, path).then((note) => readFrontmatter(note.content), () => null);
    const purposes = readPurposes((await frontmatter(vault.methodNote ?? "system/Method.md"))?.purposes);
    if (purposes.length > 0) bundle.purposes = purposes;
    const companion = await frontmatter(COMPANION_NOTE);
    if (companion) bundle.companion = readCompanion(companion);
    if (date === this.today()) bundle.rituals = await this.ritualStatus(vault.id);
    return bundle;
  }

  /** Find notes that link to a note with [[path]] or [[name]] wikilinks. Only AI-readable notes are searched. */
  async backlinks(vaultId: string, path: string, includeRestricted = false, limit = 50): Promise<Backlink[]> {
    const vault = this.vault(vaultId);
    const target = resolveMarkdownPath(vault.path, path);
    const targetPath = relative(vault.path, target).replaceAll("\\", "/").replace(/\.md$/i, "").toLowerCase();
    const targetName = targetPath.split("/").pop()!;
    const hits: Backlink[] = [];
    for (const file of await markdownFiles(vault.path)) {
      if (file === target) continue;
      const content = await readFile(file, "utf8");
      const access = aiAccessFor(content);
      if (access === "none" || (access === "restricted" && !includeRestricted)) continue;
      const lines = content.split(/\r?\n/);
      for (let index = 0; index < lines.length && hits.length < limit; index += 1) {
        const matches = [...lines[index]!.matchAll(/\[\[([^\]|#]+)/g)].map((match) => match[1]!.trim().replace(/\.md$/i, "").toLowerCase());
        if (matches.some((link) => link === targetPath || link === targetName)) {
          hits.push({ path: relative(vault.path, file).replaceAll("\\", "/"), line: index + 1, excerpt: lines[index]!.trim().slice(0, 240), sha256: sha256(content) });
        }
      }
      if (hits.length >= limit) break;
    }
    return hits;
  }

  private async proposed(requestInput: unknown): Promise<{ request: WriteRequest; absolute: string; path: string; before: string; after: string; preview: PreviewResult }> {
    const request = WriteRequestSchema.parse(requestInput);
    const vault = this.vault(request.vaultId);
    if (vault.mode !== "read-write") throw new Error(`Vault ${vault.id} is read-only.`);
    const route = vault.routes[request.route];
    if (!route) throw new Error(`Route ${request.route} is not allowed for vault ${vault.id}.`);
    if (route.policy === "deny") throw new Error(`Route ${request.route} is denied by policy.`);

    const { operation } = request;
    if (operation === "create" && !request.title) throw new Error("title is required for create operations.");
    if (operation === "set_frontmatter" && request.body !== undefined) throw new Error("body is not accepted for set_frontmatter operations; pass fields.");
    if (operation !== "set_frontmatter" && request.body === undefined) throw new Error(`body is required for ${operation} operations.`);
    if (operation === "set_frontmatter" && Object.keys(request.fields ?? {}).length === 0) throw new Error("fields is required for set_frontmatter operations.");
    // A meeting closes in one versioned write. Keep the normal route field allowlist below.
    const closing = operation === "append" && request.body?.startsWith("- mentor-meeting-v1 ") &&
      Object.keys(request.fields ?? {}).length === 1 && (
        (routePeriod(route) === "day" && route.type === "daily" && (
          (request.source === "meeting:morning-plan" && request.fields?.morning_plan === "done") ||
          (request.source === "meeting:daily-circle" && request.fields?.circle === "done"))) ||
        (routePeriod(route) === "week" && request.source === "meeting:weekly-review" && request.fields?.status === "complete")
      );
    if (request.fields && operation !== "create" && operation !== "set_frontmatter" && !closing) throw new Error("fields is only accepted for create and set_frontmatter operations.");
    if (route.rollup) {
      if (operation === "append" || operation === "update_section") throw new Error(`Route ${request.route} takes short outcomes only; create a new one instead of editing.`);
      if (operation === "create" && (request.body!.trim().length > ROLLUP_MAX_CHARS)) throw new Error(`Route ${request.route} takes outcomes of at most ${ROLLUP_MAX_CHARS} characters; keep the detail in the source vault and link it.`);
      if (operation === "create" && !ROLLUP_LINK.test(request.body!)) throw new Error(`Route ${request.route} needs a link to the detailed record: a [[wikilink]], a URL, or vault:path.md.`);
    }
    const blocked = Object.keys(request.fields ?? {}).filter((key) => !(route.fields ?? []).includes(key));
    if (blocked.length > 0) throw new Error(`Route ${request.route} does not allow setting ${blocked.join(", ")}. Writable fields: ${(route.fields ?? []).join(", ") || "none"}.`);

    let path: string;
    if (operation === "create") {
      const period = routePeriod(route);
      path = period
        ? `${route.folder}/${periodKey(period, request.sourceDate)}.md`
        : `${route.folder}/${request.sourceDate}-${slugify(request.title!, `note-${request.requestId}`)}.md`;
      if (request.targetPath) throw new Error("targetPath is not accepted for create operations.");
    } else {
      if (!request.targetPath) throw new Error(`targetPath is required for ${request.operation} operations.`);
      path = request.targetPath;
    }

    const absolute = resolveMarkdownPath(vault.path, path);
    const routeRoot = resolve(vault.path, route.folder);
    if (!isInside(vault.path, routeRoot)) throw new Error("Route folder escapes the configured vault root.");
    let before = "";
    try { before = await readFile(absolute, "utf8"); } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") throw error;
    }

    // Run under the write lock on apply, after the receipt check, so retries stay idempotent.
    if (operation === "create" && request.route === "goal" && request.source === "plan:goal") {
      const matches = (await this.planGoals(vault.id)).filter(item => item.title.toLowerCase() === request.title!.toLowerCase());
      if (matches.length > 1) throw new Error("Multiple goals have that title. Choose an exact goalPath.");
      if (matches[0]) throw new ExistingGoal(matches[0].path, matches[0].sha256);
    }
    const modifies = request.operation !== "create";
    if (modifies && !isInside(routeRoot, absolute)) throw new Error("Write target is outside the selected route folder.");
    if (modifies && aiAccessFor(before) === "none") throw new Error("This note is excluded from AI access.");
    if (request.operation === "create" && before) throw new Error(`Note already exists: ${path}`);
    if (modifies && !before) throw new Error(`Write target does not exist: ${path}`);
    if (modifies && !request.expectedSha256) throw new Error(`expectedSha256 is required for ${request.operation} operations.`);
    if (request.operation === "update_section" && !request.section) throw new Error("section is required for update_section operations.");
    if (request.operation !== "update_section" && request.section) throw new Error("section is only accepted for update_section operations.");
    if (request.expectedSha256 && sha256(before) !== request.expectedSha256) throw new Error("Target note changed after it was read; refresh and preview again.");

    const now = this.today();
    const body = request.body?.trim() ?? "";
    const createdNote = () => [
      "---",
      `id: ${yamlValue(stableNoteId(vault.id, request.requestId))}`,
      `type: ${yamlValue(route.type)}`,
      `status: ${yamlValue(route.status)}`,
      `area: ${yamlValue(route.area)}`,
      `privacy: ${yamlValue("personal")}`,
      `ai_access: ${yamlValue(route.aiAccess ?? "context")}`,
      `created: ${yamlValue(now)}`,
      `updated: ${yamlValue(now)}`,
      ...(route.moc ? [`moc: ${yamlValue(route.moc)}`] : []),
      `source: ${yamlValue(request.source)}`,
      `source_date: ${yamlValue(request.sourceDate)}`,
      "---",
      "",
      `# ${request.title}`,
      "",
      body,
      ""
    ].join("\n");
    let after: string;
    let shown = "";
    if (operation === "create") after = request.fields ? setFrontmatter(createdNote(), request.fields) : createdNote();
    else if (operation === "append") {
      const eol = detectEol(before);
      after = bumpUpdated(`${before.trimEnd()}${eol}${eol}${body.split(/\r?\n/).join(eol)}${eol}`, now);
      if (request.fields) after = setFrontmatter(after, request.fields);
    } else if (operation === "update_section") {
      const replaced = replaceSection(before, request.section!, body);
      after = bumpUpdated(replaced.content, now);
      shown = replaced.section;
    } else {
      after = bumpUpdated(setFrontmatter(before, request.fields!), now);
      shown = `---\n${frontmatterBlock(after)}\n---`;
    }
    const canonicalPath = relative(vault.path, absolute).replaceAll("\\", "/");
    const result: PreviewResult = {
      requestId: request.requestId,
      vaultId: vault.id,
      path: canonicalPath,
      operation: request.operation,
      policy: route.policy,
      beforeSha256: before ? sha256(before) : null,
      afterSha256: sha256(after),
      changedBytes: Buffer.byteLength(after) - Buffer.byteLength(before),
      preview: (shown || after).slice(0, 4000)
    };
    return { request, absolute, path: canonicalPath, before, after, preview: result };
  }

  /** A note as its owner sees it, whatever its `ai_access`. Never use it to answer an agent. */
  async ownerRead(vaultId: string, path: string): Promise<{ content: string; sha256: string }> {
    const content = await readFile(resolveMarkdownPath(this.vault(vaultId).path, path), "utf8");
    return { content, sha256: sha256(content) };
  }

  async previewWrite(request: unknown): Promise<PreviewResult> {
    return (await this.proposed(request)).preview;
  }

  async assessmentReceipt(vault: string, room: string, id: string, pending = false) {
    this.vault(vault);
    if (!WriteRequestSchema.shape.requestId.safeParse(id).success) return;
    const receipt = await readReceipt(join(this.config.stateDir, "requests", id + ".json"));
    if (receipt?.result.vaultId === vault && receipt.result.path === room && (pending || receipt.state === "applied")) return receipt.context?.assessment;
  }

  /**
   * Apply a write. Writes to one vault are serialized across processes by a lock file, so two agents
   * cannot both pass the hash check and overwrite each other. A pending receipt is written before the
   * note, so a retry after a crash finishes the write instead of failing.
   */
  async applyWrite(requestInput: unknown, context: WriteContext = {}): Promise<ApplyResult> {
    const request = WriteRequestSchema.parse(requestInput);
    const vault = this.vault(request.vaultId);
    await mkdir(join(this.config.stateDir, "requests"), { recursive: true });
    if (vault.mode !== "read-write") throw new Error(`Vault ${vault.id} is read-only.`);
    if (vault.routes[request.route]?.policy === "deny") throw new Error(`Route ${request.route} is denied by policy.`);
    const receiptPath = join(this.config.stateDir, "requests", `${request.requestId}.json`);
    // Different submissions can yield identical scores. Keep request identity through concurrent retries.
    const fingerprint = sha256(JSON.stringify(context.assessment ? [request, context.assessment.hash] : request));

    return this.withVaultLock(vault.id, async () => {
      const prior = await readReceipt(receiptPath);
      if (prior && prior.fingerprint !== fingerprint) throw new Error("requestId was already used with different content.");
      if (prior && prior.state !== "pending") return { replayed: true, ...prior.result, appliedAt: prior.result.appliedAt! };
      if (prior && await this.currentSha256(vault, prior.result.path) === prior.result.afterSha256) {
        return this.recordApplied(request, receiptPath, fingerprint, prior.result, prior.context ?? context);
      }

      const proposed = await this.proposed(request);
      if (proposed.preview.policy === "review" && request.approved !== true) {
        throw new Error(`Route ${request.route} requires user approval; preview the write, show it to the user, then apply with approved: true.`);
      }
      await replaceFile(receiptPath, JSON.stringify({ fingerprint, state: "pending", result: proposed.preview, context } satisfies Receipt, null, 2));
      await mkdir(dirname(proposed.absolute), { recursive: true });
      if (request.operation === "create") await writeFile(proposed.absolute, proposed.after, { encoding: "utf8", flag: "wx" });
      else await replaceFile(proposed.absolute, proposed.after);
      return this.recordApplied(request, receiptPath, fingerprint, proposed.preview, context);
    });
  }

  private async recordApplied(request: WriteRequest, receiptPath: string, fingerprint: string, preview: Receipt["result"], context: WriteContext): Promise<ApplyResult> {
    const vault = this.vault(request.vaultId);
    const result = { ...preview, appliedAt: preview.appliedAt ?? this.now().toISOString() };
    // Retain the original timestamp and writer while audit/history are still recoverable.
    await replaceFile(receiptPath, JSON.stringify({ fingerprint, state: "pending", result, context } satisfies Receipt, null, 2));
    const auditPath = join(this.config.stateDir, "audit.jsonl");
    const log = await readFile(auditPath, "utf8").catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return ""; throw error; });
    const recorded = log.split("\n").some(line => {
      try { const event = JSON.parse(line); return event.event === "write_applied" && event.requestId === request.requestId && event.vaultId === vault.id; } catch { return false; }
    });
    const { preview: _content, history: _history, ...auditable } = result; // never copy note text to audit
    const event = { event: "write_applied", ...auditable, source: request.source, ...(context.client ? { client: context.client } : {}) };
    if (!recorded) await appendFile(auditPath, `${log && !log.endsWith("\n") ? "\n" : ""}${JSON.stringify(event)}\n`, "utf8");
    if (vault.history === "git" && !result.history) {
      const existing = await requestCommit(vault.path, result.path, request.requestId).catch(() => undefined);
      result.history = existing ? { committed: true, commit: existing } : await commitPaths(vault.path, [result.path], `life-mentor: ${request.operation} ${result.path}`, {
        request: request.requestId, route: request.route, source: request.source,
        ...(context.client?.id ? { client: context.client.id } : context.client?.name ? { client: context.client.name } : {})
      });
      if (!result.history.committed) await appendFile(auditPath, `${JSON.stringify({ event: "history_failed", vaultId: vault.id, path: result.path, requestId: request.requestId, error: result.history.error })}\n`, "utf8");
    }
    await replaceFile(receiptPath, JSON.stringify({ fingerprint, state: "applied", result, context } satisfies Receipt, null, 2));
    return { replayed: false, ...result };
  }

  private async currentSha256(vault: VaultConfig, path: string): Promise<string | null> {
    try { return sha256(await readFile(resolveMarkdownPath(vault.path, path), "utf8")); } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  /** Run work while no write to the vault is under way, in this process or another. */
  withVaultLock<T>(vaultId: string, work: () => Promise<T>): Promise<T> {
    return withFileLock(join(this.config.stateDir, "locks", `${vaultId}.lock`), `Vault ${vaultId} is busy with another write; try again.`, work);
  }

  /**
   * Restore a note to its content before one applied write, using the vault's git history. Without `apply` it
   * only reports. It refuses when the note changed after that write (undo would discard later edits), and
   * not at all for an agent: this is the owner's, from the CLI or the web app, audited and committed like a write.
   * Undoing a create takes the note away again; its text stays in the history.
   */
  async undo(requestId: string, options: { apply?: boolean } = {}) {
    const receipt = await readReceipt(join(this.config.stateDir, "requests", `${WriteRequestSchema.shape.requestId.parse(requestId)}.json`));
    if (!receipt || (receipt.state !== "applied" && receipt.state !== undefined)) throw new Error(`No applied write has requestId ${requestId}.`);
    const { vaultId, path, operation, afterSha256, beforeSha256 } = receipt.result;
    const vault = this.vault(vaultId);
    if (vault.history !== "git") throw new Error(`Vault ${vault.id} does not keep history; set "history": "git" and keep the vault in a git repository.`);
    const absolute = resolveMarkdownPath(vault.path, path);
    const current = sha256(await readFile(absolute, "utf8"));
    if (current !== afterSha256) throw new Error(`${path} changed after ${requestId}; undoing it would discard those later edits.`);
    const created = operation === "create", commit = created ? await requestCommit(vault.path, path, requestId) : undefined;
    // A created note is only taken away when the history can give it back.
    if (created && !commit) throw new Error(`No commit records ${requestId}; history may have been off when it was written.`);
    const before = created ? { commit: commit!, content: "" } : await contentBefore(vault.path, path, requestId);
    if (!created && sha256(before.content) !== beforeSha256) throw new Error(`The history of ${path} does not match the write being undone; nothing changed.`);
    const report = { requestId, vaultId: vault.id, path, operation, commit: before.commit, restoresSha256: beforeSha256 };
    if (!options.apply) return { ...report, applied: false };
    if (vault.mode !== "read-write") throw new Error(`Vault ${vault.id} is read-only.`);
    return this.withVaultLock(vault.id, async () => {
      if (sha256(await readFile(absolute, "utf8")) !== afterSha256) throw new Error(`${path} changed while undoing; nothing changed.`);
      if (created) await rm(absolute); else await replaceFile(absolute, before.content);
      const history = await commitPaths(vault.path, [path], `life-mentor: undo ${requestId} on ${path}`, { request: `undo-${requestId}`, undoes: requestId });
      await appendFile(join(this.config.stateDir, "audit.jsonl"), `${JSON.stringify({ event: "write_undone", vaultId: vault.id, path, requestId, beforeSha256: afterSha256, afterSha256: beforeSha256, at: this.now().toISOString() })}\n`, "utf8");
      return { ...report, applied: true, history };
    });
  }

  async validate(vaultId?: string) {
    const required = ["id", "type", "status", "area", "privacy", "ai_access"];
    const vaults = vaultId ? [this.vault(vaultId)] : this.config.vaults;
    const issues: Array<{ vaultId: string; path: string; message: string }> = [];
    let notes = 0;
    for (const vault of vaults) {
      for (const file of await markdownFiles(vault.path)) {
        if (relative(vault.path, file).replaceAll("\\", "/") === "AGENTS.md") continue;
        notes += 1;
        const block = frontmatterBlock(await readFile(file, "utf8"));
        for (const key of required) {
          if (!new RegExp(`^${key}:`, "m").test(block)) issues.push({ vaultId: vault.id, path: relative(vault.path, file).replaceAll("\\", "/"), message: `Missing frontmatter field: ${key}` });
        }
      }
    }
    return { ok: issues.length === 0, notes, issues };
  }

  /**
   * Bring a vault made by `mentor-agent init` up to the current layout. Without `apply` it only reports
   * the changes. This is an owner action for the CLI, not an agent tool: it edits templates and the
   * vault marker, which no route covers.
   */
  async migrate(vaultId: string, options: { apply?: boolean; starterDir?: string } = {}) {
    const vault = this.vault(vaultId);
    if (options.apply && vault.mode !== "read-write") throw new Error(`Vault ${vault.id} is read-only.`);
    const plan = async () => {
      const metaDir = vaultMetaDir(vault.path);
      const markerPath = join(vault.path, metaDir, "vault.json");
      let marker: { layoutVersion?: number; kind?: string };
      try { marker = JSON.parse(await readFile(markerPath, "utf8")) as { layoutVersion?: number; kind?: string }; } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        throw new Error(`Vault ${vault.id} has no .life-mentor/vault.json, so it was not created by mentor-agent init.`, { cause: error });
      }
      const from = marker.layoutVersion ?? 1;
      // Startup and work vaults share the layout number, but not the personal shelves.
      const personal = (marker.kind ?? "personal") === "personal";
      const changes: Array<{ path: string; change: string; absolute: string; content: string }> = [];
      const optional = (path: string) => readFile(path, "utf8").catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return null; throw error; });
      /** Add blank frontmatter keys a note lacks, and apply an optional body change, as one planned change. */
      const extend = async (path: string, keys: string[], body?: (content: string) => { content: string; change: string } | null) => {
        const absolute = resolveMarkdownPath(vault.path, path);
        const before = await optional(absolute);
        const data = before === null ? null : readFrontmatter(before);
        if (before === null || data === null) return;
        const missing = keys.filter((key) => !(key in data));
        let content = missing.length > 0 ? setFrontmatter(before, Object.fromEntries(missing.map((key) => [key, ""]))) : before;
        const notes = missing.length > 0 ? [`add frontmatter fields ${missing.join(", ")}`] : [];
        const edited = body?.(content);
        if (edited) { content = edited.content; notes.push(edited.change); }
        if (content !== before) changes.push({ path, change: notes.join("; "), absolute, content });
      };
      if (from < 3) {
        await extend("_templates/Daily.md", Object.keys(DAILY_TEMPLATE_FIELDS), (content) => {
          if (/^## Plan for today\s*$/m.test(content) || !/^## Day summary\s*$/m.test(content)) return null;
          const eol = detectEol(content);
          return { content: content.replace(/^## Day summary[ \t]*$/m, `## Plan for today${eol}${eol}## Day summary`), change: "add section Plan for today" };
        });
        await extend(vault.methodNote ?? "system/Method.md", [...RITUAL_FIELDS, ...(personal ? ["purposes"] : [])]);
        if (options.starterDir) {
          const starterTemplates = join(options.starterDir, "_templates");
          for (const name of (await readdir(starterTemplates)).filter((file) => file.endsWith(".md")).sort()) {
            const absolute = join(vault.path, "_templates", name);
            if (await optional(absolute) !== null) continue;
            changes.push({ path: `_templates/${name}`, change: "add template", absolute, content: await readFile(join(starterTemplates, name), "utf8") });
          }
        }
      }
      if (from < 5 && personal) {
        if (from === 3) await extend(vault.methodNote ?? "system/Method.md", ["purposes"]);
        for (const path of options.starterDir ? [...(from < 4 ? LAYOUT_4_NOTES : []), ...LAYOUT_5_NOTES] : []) {
          const content = await optional(join(options.starterDir!, path));
          const absolute = resolveMarkdownPath(vault.path, path);
          if (content === null || changes.some((change) => change.path === path) || await optional(absolute) !== null) continue;
          changes.push({ path, change: path.startsWith("_templates/") ? "add template" : "add note", absolute, content });
        }
      }
      if (from < LAYOUT_VERSION) {
        changes.push({ path: `${metaDir}/vault.json`, change: `layoutVersion ${from} -> ${LAYOUT_VERSION}`, absolute: markerPath, content: `${JSON.stringify({ ...marker, layoutVersion: LAYOUT_VERSION }, null, 2)}\n` });
      }
      return { from, changes };
    };
    const report = (from: number, changes: Array<{ path: string; change: string }>, applied: boolean) => ({
      vaultId: vault.id, from, to: Math.max(from, LAYOUT_VERSION), changes: changes.map(({ path, change }) => ({ path, change })), applied
    });
    if (!options.apply) { const { from, changes } = await plan(); return report(from, changes, false); }
    return this.withVaultLock(vault.id, async () => {
      const { from, changes } = await plan();
      for (const change of changes) {
        await mkdir(dirname(change.absolute), { recursive: true });
        await replaceFile(change.absolute, change.content);
      }
      if (changes.length > 0) {
        const event = { event: "vault_migrated", vaultId: vault.id, from, to: LAYOUT_VERSION, paths: changes.map((change) => change.path), at: this.now().toISOString() };
        await appendFile(join(this.config.stateDir, "audit.jsonl"), `${JSON.stringify(event)}\n`, "utf8");
      }
      return report(from, changes, changes.length > 0);
    });
  }

  async recentAudit(limit = 20) {
    try {
      const raw = await readFile(join(this.config.stateDir, "audit.jsonl"), "utf8");
      const visible = new Set(this.config.vaults.map(vault => vault.id));
      const events = [];
      for (const line of raw.trim().split(/\r?\n/).reverse()) {
        if (!line) continue;
        const event = JSON.parse(line);
        if (visible.has(event.vaultId)) events.push(event);
        if (events.length >= limit) break;
      }
      return events.reverse();
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }
}
