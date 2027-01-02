import { createHash, randomBytes } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Express, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { overview, MeetingKind, MeetingRequest, saveMeeting, learningGet, saveLearning, LearningQuery, LearningRequest, WeekRequest, saveWeek, formatNext, PlanSchema, savePlan, AgentSchema, BackupError, Backups, checkAgent, COMPANION_NOTE, LinkError, localDate, MENTORSHIP_KINDS, MentorshipError, Mentorships, OwnerLibrary, PURPOSES, readCompanion, readFrontmatter, readPurposes, RUNNER_NAMES, RUNNERS, SessionLinks, SLIDERS, SOFTWARE_TERMS, type FieldValue, type LifeMentor, type Runner, type VaultConfig } from "@life-mentor/core";
import { FileError, MAX_FILE, MAX_FILES } from "./agent/files.js";
import { ACTS, TALKS } from "./agent/prompt.js";
import { AnswerSchema, QuizError } from "./agent/quiz.js";
import { MAX_NOTES, TalkError, type RoomAgent, type TalkEvent } from "./agent/room.js";
import { AttemptGuard, secretMatches } from "./attempts.js";
import { EarError, MAX_SOUND, type Ear } from "./ear.js";

export interface WebOptions {
  /** What the owner types to sign in. */
  secret: string;
  attempts?: AttemptGuard;
  /** The https origin on a public server; the cookie is then only sent over https. */
  publicUrl?: URL;
  /** The agent that answers in the room, when one is configured. */
  agent?: RoomAgent;
  /** Puts one of the known agents in the room when none is configured yet, and keeps the choice in the config. */
  chooseAgent?: (runner: Runner) => Promise<RoomAgent>;
  /** Writes down what the owner says; without it the browser does. */
  ear?: Ear;
  /** Injectable clock in milliseconds, for tests. */
  now?: () => number;
}

const PUBLIC_DIR = fileURLToPath(new URL("../../web/public/", import.meta.url));
/** Signed out after half a day without use, and after a week in any case. */
const IDLE_MS = 12 * 60 * 60 * 1000;
const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 50;
export const LOOK_FIELDS = ["skin", "hair", "hair_color", "headwear", "headwear_color", "face", "top", "top_color", "bottom", "bottom_color", "accessory", "accessory_color"] as const;

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const choice = z.string().regex(/^[a-z][a-z-]{0,30}$/);
const SaveSchema = z.object({
  requestId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  companionSha256: sha256,
  methodSha256: sha256,
  name: z.string().trim().max(40).regex(/^[\p{L}\p{N} .'-]*$/u, "A name can contain letters, numbers, spaces, and . ' -"),
  settings: z.strictObject(Object.fromEntries(SLIDERS.map((slider) => [slider, z.number().int().min(1).max(5)]))),
  look: z.strictObject(Object.fromEntries(LOOK_FIELDS.map((field) => [field, choice]))),
  purposes: z.array(z.enum(PURPOSES)).max(PURPOSES.length)
});

class WebError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

/** The vault the companion lives in: the first one that can be written and has a companion route. */
export function companionVault(kernel: LifeMentor): { vault: VaultConfig; route: string; methodRoute: string; method: string } {
  for (const vault of kernel.config.vaults) {
    const named = (type: string) => Object.entries(vault.routes).find(([, route]) => route.type === type)?.[0];
    const route = named("companion"), methodRoute = named("method");
    if (vault.mode === "read-write" && route && methodRoute) return { vault, route, methodRoute, method: vault.methodNote ?? "system/Method.md" };
  }
  throw new WebError(409, "no_companion", "No vault has a companion yet. Run mentor-agent migrate <vaultId> --apply, then restart the server.");
}

async function studioState(kernel: LifeMentor) {
  const { vault, method } = companionVault(kernel);
  const read = (path: string) => kernel.readNote(vault.id, path).catch(() => { throw new WebError(409, "no_companion", `${path} is missing or closed to AI in the vault ${vault.id}.`); });
  const [companion, methodNote] = await Promise.all([read(COMPANION_NOTE), read(method)]);
  const data = readFrontmatter(companion.content) ?? {};
  const { name, settings, voice } = readCompanion(data);
  return {
    vaultId: vault.id, name: name ?? "", settings, voice,
    look: Object.fromEntries(LOOK_FIELDS.flatMap((field) => typeof data[field] === "string" && data[field] ? [[field, data[field]]] : [])),
    purposes: readPurposes(readFrontmatter(methodNote.content)?.purposes),
    companionSha256: companion.sha256, methodSha256: methodNote.sha256
  };
}

async function save(kernel: LifeMentor, input: unknown, now: () => number) {
  const parsed = SaveSchema.safeParse(input);
  if (!parsed.success) throw new WebError(400, "invalid", parsed.error.issues[0]?.message ?? "Invalid request.");
  const { requestId, companionSha256, methodSha256, name, settings, look, purposes } = parsed.data;
  const { vault, route, methodRoute, method } = companionVault(kernel);
  const write = async (part: string, routeName: string, targetPath: string, expectedSha256: string, fields: Record<string, FieldValue>) => {
    const request = { requestId: `web-${requestId}-${part}`, vaultId: vault.id, operation: "set_frontmatter", route: routeName, targetPath, expectedSha256, fields, source: "web studio", sourceDate: localDate(kernel.config.timezone, new Date(now())) };
    try {
      // The signed-in owner pressing Save is the approval a review route asks for.
      await kernel.applyWrite({ ...request, approved: true }, { client: { id: "web-studio" } });
    } catch (error) {
      if (error instanceof Error && /changed after it was read/.test(error.message)) throw new WebError(409, "changed", "The companion changed somewhere else. Reload to see it.");
      throw error;
    }
  };
  // Only a note that really changes is written, so saving twice leaves no empty entries in the history.
  const current = await studioState(kernel);
  const companion: Record<string, FieldValue> = { name, ...settings, ...look };
  const saved: Record<string, unknown> = { name: current.name, ...current.settings, ...current.look };
  if (Object.entries(companion).some(([key, value]) => saved[key] !== value)) await write("companion", route, COMPANION_NOTE, companionSha256, companion);
  const wanted = PURPOSES.filter((purpose) => purposes.includes(purpose));
  if (wanted.join() !== current.purposes.join()) await write("purposes", methodRoute, method, methodSha256, { purposes: wanted });
  return studioState(kernel);
}

const VaultPick = { vault: z.string().max(100).optional() };
const notePath = z.string().min(1).max(500);
const requestId = z.string().min(8).max(128);
const LibrarySchema = z.object({ ...VaultPick, day: z.string().optional(), version: z.string().max(64).optional(), quiet: z.boolean().optional() });
const NoteSchema = z.object({ ...VaultPick, path: notePath });
const SearchSchema = z.object({ ...VaultPick, query: z.string().max(200) });
const ChangesSchema = z.object({ ...VaultPick, path: notePath.optional(), before: z.number().int().min(0).optional() });
const ChangeSchema = z.object({ ...VaultPick, requestId, undo: z.boolean().optional() });

const VaultSchema = z.object(VaultPick);
const RemoveLinkSchema = z.object({ ...VaultPick, deviceId: z.uuid(), projectId: z.uuid().optional() });

const ResolveSchema = z.object({ ...VaultPick, keep: z.enum(["here", "backup"]), commit: z.string().regex(/^[a-f0-9]{40,64}$/) });

const once = z.string().regex(/^[A-Za-z0-9-]{8,64}$/);
const NewRoomSchema = z.strictObject({ ...VaultPick, requestId: once, title: z.string().trim().min(1).max(80).regex(/^[^\r\n[\]|]*$/), kind: z.enum(MENTORSHIP_KINDS) });
const SetRoomSchema = z.strictObject({ ...VaultPick, requestId: once, path: notePath, status: z.enum(["active", "paused", "done"]) });
const QuizSchema = z.object({ id: z.uuid() });
const AnswerQuizSchema = z.object({ id: z.uuid(), at: z.number().int().min(0).max(11), answer: AnswerSchema });
const CheckSchema = z.object({ id: z.uuid(), at: z.number().int().min(0).max(11), code: z.string().min(1).max(8000), lang: z.enum(["en", "tr"]) });
const FinishSchema = z.object({ id: z.uuid(), lang: z.enum(["en", "tr"]) });

const talk = { kind: z.enum(TALKS), id: z.uuid().optional(), room: notePath.optional() };
const TalkSchema = z.object(talk);
const DraftSchema = z.object({ ...talk, change: z.object({ expected: z.uuid().nullable(), text: z.string().max(8000) }).optional() });
const SaySchema = z.object({ ...talk, draftVersion: z.uuid().optional(), lang: z.enum(["en", "tr"]), requestId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/), text: z.string().trim().min(1).max(8000).optional(), fresh: z.boolean().optional(), spoken: z.boolean().optional(), web: z.boolean().optional(), act: z.enum(ACTS).optional(), files: z.array(z.uuid()).max(MAX_FILES).optional(), notes: z.array(notePath).max(MAX_NOTES).optional() });
const TalksSchema = z.object({ query: z.string().max(200).optional(), room: notePath.optional() });
const ModelSchema = z.strictObject({ model: z.string().max(100).nullable() });
const ChooseSchema = z.strictObject({ runner: z.enum(RUNNERS) });
const TidySchema = z.object({ lang: z.enum(["en", "tr"]) });

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) throw new WebError(400, "invalid", parsed.error.issues[0]?.message ?? "Invalid request.");
  return parsed.data;
}

/** The library room: shelves, books, search, and what agents changed. Reading only, except for undo. */
function roomApi(kernel: LifeMentor, current: () => RoomAgent | undefined, ear: Ear | undefined) {
  const library = new OwnerLibrary(kernel), links = new SessionLinks(kernel), backups = new Backups(kernel), mentorships = new Mentorships(kernel);
  const copy = async <T>(work: Promise<T>): Promise<T> => {
    try { return await work; } catch (error) { throw error instanceof BackupError ? new WebError(409, `backup_${error.code}`, error.message) : error; }
  };
  const pick = (id?: string): string => {
    if (id !== undefined) {
      if (kernel.config.vaults.some((vault) => vault.id === id)) return id;
      throw new WebError(404, "not_found", "There is no such vault.");
    }
    try { return companionVault(kernel).vault.id; } catch { return kernel.config.vaults[0]!.id; }
  };
  const found = async <T>(work: Promise<T>): Promise<T> => {
    try { return await work; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new WebError(404, "not_found", "That is not in the library any more.");
      throw error;
    }
  };
  return {
    async room(body: unknown) {
      const { vault: id, version, day } = parse(LibrarySchema, body);
      const vault = pick(id), agent = current();
      const [calendar, shelves, rituals, companion, helper, backup] = await Promise.all([kernel.weekSummary(vault), library.books(vault), kernel.ritualStatus(vault), studioState(kernel).catch(() => null), agent?.status(), backups.status(vault)]);
      const recorded = shelves.books.filter((book) => book.type === "session");
      const scheduled = rituals.rituals.some((ritual) => ritual.state !== "not-scheduled");
      return {
        ...(version !== shelves.version || day !== rituals.date
          ? { overview: await overview(kernel, vault, rituals.date, calendar).catch(() => null) } : {}),
        week: kernel.config.vaults.find(v => v.id === vault)?.routes.plan?.type === "plan"
          ? { remaining: calendar?.remainingMinutes ?? null, sha256: calendar?.sha256 ?? null } : null,
        vault, vaults: kernel.config.vaults.map((candidate) => candidate.id), version: shelves.version, now: rituals.now,
        rituals: rituals.rituals.filter((ritual) => ritual.state !== "not-scheduled").map(({ id: ritual, state, dueAt }) => ({ id: ritual, state, dueAt })),
        ...(helper ? { agent: { ...helper, drafts: true, home: vault === agent!.vaultId } } : {}),
        ears: Boolean(ear?.ready()),
        // Until the interview there is no rhythm and no record of a session, apart from what other computers sent.
        interview: !scheduled && (recorded.length === 0 || await links.filed().then((filed) => recorded.every(({ path }) => filed.has(path)))),
        backupStopped: backup.connected && Boolean(backup.problem?.notified),
        companion: companion && { name: companion.name, look: companion.look },
        // The shelves are sent only when something on them changed.
        ...(version === shelves.version ? {} : { books: shelves.books, areas: shelves.areas })
      };
    },
    note(body: unknown) { const { vault, path } = parse(NoteSchema, body); return found(library.open(pick(vault), path)); },
    search(body: unknown) { const { vault, query } = parse(SearchSchema, body); return library.search(pick(vault), query); },
    async mentorships(body: unknown) { return mentorships.list(pick(parse(VaultSchema, body).vault)); },
    /** Words that are likely to be said, so the recognizer spells them as the owner's notes do. */
    async vocabulary(path: string | undefined): Promise<string> {
      const all = await mentorships.list(pick()).catch(() => []), here = all.find((room) => room.path === path);
      const steps = here?.stages.find(({ steps }) => steps.some(({ done }) => !done))?.steps.map(({ text }) => text) ?? [];
      const software = here ? here.kind === "software" : all.some(({ kind, status }) => kind === "software" && status === "active");
      // The recognizer keeps the end of a long list, so what matters most comes last.
      return [...(here?.practice.due ?? []), ...steps, ...(here ? [] : all.map(({ title }) => title)), ...(here ? [here.title] : [])].join(", ").slice(0, 300) + (software ? `. ${SOFTWARE_TERMS.join(", ")}.` : ".");
    },
    /** Homework folders that are open on connected computers. */
    desks(body: unknown) { const agent = current(); return agent ? agent.desks.list(agent.vaultId) : (pick(parse(VaultSchema, body).vault), []); },
    async openRoom(body: unknown) { const { vault, ...input } = parse(NewRoomSchema, body); return { path: await mentorships.create(pick(vault), input) }; },
    async setRoom(body: unknown) {
      const { vault: id, path, requestId: request, ...wanted } = parse(SetRoomSchema, body), vault = pick(id);
      await mentorships.set(vault, path, request, wanted);
      return mentorships.get(vault, path);
    },
    web(body: unknown) { return library.web(pick(parse(VaultSchema, body).vault)); },
    changes(body: unknown) { const { vault, path, before } = parse(ChangesSchema, body); return library.changes(pick(vault), { ...(path ? { path } : {}), ...(before === undefined ? {} : { before }) }); },
    change(body: unknown) { const { vault, requestId: id, undo } = parse(ChangeSchema, body); return found(library.change(pick(vault), id, undo)); },
    links(body: unknown) { return links.list(pick(parse(VaultSchema, body).vault)); },
    async linkCode(body: unknown) {
      try { return await links.createCode(pick(parse(VaultSchema, body).vault)); } catch (error) {
        throw error instanceof LinkError ? new WebError(error.status, "no_session_route", error.message) : error;
      }
    },
    async removeLink(body: unknown) {
      const { vault, deviceId, projectId } = parse(RemoveLinkSchema, body);
      await links.remove({ deviceId, ...(projectId ? { projectId } : {}) });
      return links.list(pick(vault));
    },
    backup(body: unknown) { return backups.status(pick(parse(VaultSchema, body).vault)); },
    backupNow(body: unknown) { return copy(backups.sync(pick(parse(VaultSchema, body).vault), { force: true })); },
    backupResolve(body: unknown) { const { vault, keep, commit } = parse(ResolveSchema, body); return copy(backups.resolve(pick(vault), keep, commit)); },
    async undo(body: unknown) {
      const { vault, requestId: id } = parse(ChangeSchema, body);
      const { undoable } = await found(library.change(pick(vault), id));
      if (!undoable) throw new WebError(409, "not_undoable", "This change can no longer be undone here: the note changed since, or its history was not kept.");
      try { await kernel.undo(id, { apply: true }); } catch (error) {
        if (error instanceof Error && /changed (after|while)/.test(error.message)) throw new WebError(409, "not_undoable", error.message);
        throw error;
      }
      return library.change(pick(vault), id);
    }
  };
}

/** Owner sessions for the web app. They live in memory, so a restart signs everyone out. */
class WebSessions {
  private readonly sessions = new Map<string, { createdAt: number; usedAt: number }>();
  constructor(private readonly now: () => number) {}

  private key(token: string) { return createHash("sha256").update(token).digest("hex"); }

  open(): string {
    const now = this.now();
    for (const [key, session] of this.sessions) if (this.expired(session)) this.sessions.delete(key);
    if (this.sessions.size >= MAX_SESSIONS) this.sessions.delete([...this.sessions].sort(([, a], [, b]) => a.usedAt - b.usedAt)[0]![0]);
    const token = randomBytes(32).toString("base64url");
    this.sessions.set(this.key(token), { createdAt: now, usedAt: now });
    return token;
  }

  private expired(session: { createdAt: number; usedAt: number }) {
    return this.now() - session.usedAt > IDLE_MS || this.now() - session.createdAt > LIFETIME_MS;
  }

  /** A page that only refreshes itself (`touch: false`) does not keep the owner signed in. */
  valid(token: string | undefined, touch = true): boolean {
    const session = token ? this.sessions.get(this.key(token)) : undefined;
    if (!session || this.expired(session)) return false;
    if (touch) session.usedAt = this.now();
    return true;
  }

  close(token: string | undefined): void { if (token) this.sessions.delete(this.key(token)); }
}

/**
 * The web app: static pages, an owner sign-in, the library room, and the companion studio. Signing in here gives a browser session
 * that works only on /web, never on the MCP or REST endpoints, and API tokens do not work on /web.
 */
export function mountWeb(app: Express, kernel: LifeMentor, options: WebOptions): void {
  const now = options.now ?? Date.now;
  const attempts = options.attempts ?? new AttemptGuard(now);
  const sessions = new WebSessions(now);
  const secure = options.publicUrl?.protocol === "https:";
  const cookieName = secure ? "__Host-life-mentor" : "life-mentor";
  const cookie = (value: string, maxAge: number) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
  const tokenOf = (req: Request) => (req.header("cookie") ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  const audit = async (event: string) => {
    await mkdir(kernel.config.stateDir, { recursive: true });
    await appendFile(join(kernel.config.stateDir, "audit.jsonl"), `${JSON.stringify({ event, at: new Date(now()).toISOString() })}\n`, "utf8");
  };

  const headers: RequestHandler = (_req, res, next) => {
    res.set({
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer"
    });
    next();
  };
  app.get("/", (_req, res) => res.redirect(302, "/room/"));
  for (const [address, index] of [["/room", "room.html"], ["/studio", "index.html"]] as const) app.use(address, headers, express.static(PUBLIC_DIR, { index, cacheControl: false, setHeaders: (res) => { res.setHeader("Cache-Control", "no-cache"); } }));

  const api = express.Router();
  api.use(headers, (req, res, next) => {
    res.set("Cache-Control", "no-store");
    // Browsers send Origin with every request that changes something; one from another site is refused.
    const origin = req.header("origin");
    if (req.method !== "GET" && (!origin || URL.parse(origin)?.host !== req.header("host"))) return void res.status(403).json({ error: "origin", message: "Open the studio from its own address." });
    next();
  });
  const signedIn: RequestHandler = (req, res, next) => {
    if (!sessions.valid(tokenOf(req), req.body?.quiet !== true)) return void res.status(401).json({ error: "signed_out", message: "Sign in first." });
    next();
  };
  const handle = (work: (req: Request, res: Response) => Promise<unknown>): RequestHandler => (req, res, next) => { work(req, res).then((body) => { if (!res.headersSent) res.json(body); }).catch(next); };

  api.post("/login", handle(async (req, res) => {
    const address = req.ip ?? "unknown";
    if (attempts.locked(address)) throw new WebError(429, "locked", "Too many failed attempts. Try again in 15 minutes.");
    const given: unknown = req.body?.secret;
    if (typeof given !== "string" || !secretMatches(given, options.secret)) {
      attempts.failed(address);
      await audit("web_login_failed");
      throw new WebError(401, "wrong_secret", "Wrong secret.");
    }
    attempts.succeeded(address);
    await audit("web_login");
    res.set("Set-Cookie", cookie(sessions.open(), LIFETIME_MS / 1000));
    return { ok: true };
  }));
  api.post("/logout", (req, res) => {
    sessions.close(tokenOf(req));
    res.set("Set-Cookie", cookie("", 0)).json({ ok: true });
  });
  api.get("/companion", signedIn, handle(() => studioState(kernel)));
  api.put("/companion", signedIn, handle((req) => save(kernel, req.body, now)));
  // Reads that name a note or carry a search are POSTs, so neither ends up in a proxy's access log.
  let { agent } = options;
  const room = roomApi(kernel, () => agent, options.ear);
  api.post("/library", signedIn, handle((req) => room.room(req.body)));
  api.post("/note", signedIn, handle((req) => room.note(req.body)));
  api.post("/search", signedIn, handle((req) => room.search(req.body)));
  api.post("/map", signedIn, handle((req) => room.web(req.body)));
  api.post("/mentorships", signedIn, handle((req) => room.mentorships(req.body)));
  api.post("/desks", signedIn, handle(async (req) => room.desks(req.body)));
  api.post("/mentorship/new", signedIn, handle((req) => room.openRoom(req.body)));
  api.post("/mentorship/set", signedIn, handle((req) => room.setRoom(req.body)));
  api.post("/changes", signedIn, handle((req) => room.changes(req.body)));
  api.post("/change", signedIn, handle((req) => room.change(req.body)));
  api.post("/undo", signedIn, handle((req) => room.undo(req.body)));

  api.post("/links", signedIn, handle((req) => room.links(req.body)));
  api.post("/links/code", signedIn, handle((req) => room.linkCode(req.body)));
  api.post("/links/remove", signedIn, handle((req) => room.removeLink(req.body)));

  api.post("/backup", signedIn, handle((req) => room.backup(req.body)));
  api.post("/backup/now", signedIn, handle((req) => room.backupNow(req.body)));
  api.post("/backup/resolve", signedIn, handle((req) => room.backupResolve(req.body)));

  // ---- the agent in the room ----
  const present = (): RoomAgent => {
    if (!agent) throw new WebError(404, "no_agent", "No agent is configured for the room.");
    return agent;
  };
  // The owner chooses a supported runner here. Only its name is taken, never a
  // program or its settings, and an agent that is already there is changed on the server only.
  let choosing = false;
  const checkAgents = () => Promise.all(RUNNERS.map(async (runner) => {
    const { installed, signedIn: ready } = await checkAgent(AgentSchema.parse({ runner }));
    return { runner, name: RUNNER_NAMES[runner], installed, signedIn: ready };
  }));
  api.post("/agent", signedIn, handle(async () => ({ chosen: agent?.config.runner ?? null, choice: Boolean(options.chooseAgent), agents: await checkAgents() })));
  api.post("/agent/choose", signedIn, handle(async (req) => {
    const { runner } = parse(ChooseSchema, req.body);
    if (agent?.config.runner === runner) return { chosen: runner };
    if (agent || choosing) throw new WebError(409, "agent_set", "An agent is already in the room. Change it on the server with mentor-agent agent set.");
    if (!options.chooseAgent) throw new WebError(404, "no_agent", "An agent can only be set up on the server.");
    choosing = true;
    try {
      const { installed, signedIn: ready } = await checkAgent(AgentSchema.parse({ runner }));
      if (!installed) throw new WebError(409, "agent_missing", `${RUNNER_NAMES[runner]} was not found on the server.`);
      if (!ready) throw new WebError(409, "agent_signed_out", `${RUNNER_NAMES[runner]} is not signed in on the server.`);
      agent = await options.chooseAgent(runner);
      await audit("web_agent_chosen");
    } finally { choosing = false; }
    return { chosen: runner };
  }));
  api.post("/meeting", signedIn, handle(async req => {
    const { vaultId, ritual } = parse(z.strictObject({ vaultId: z.string(), ritual: MeetingKind }), req.body);
    const { date, meeting } = await kernel.ritualAgenda(vaultId, ritual);
    return { date, meeting };
  }));
  api.post("/meeting/save", signedIn, handle(async req =>
    saveMeeting(kernel, parse(MeetingRequest, req.body), { client: { name: "mentor-room" } }, { apply: true, approved: true })));
  api.post("/learning", signedIn, handle(async req => {
    const query = parse(LearningQuery, req.body);
    const view = await learningGet(kernel, query);
    return { ...view, goals: view.empty ? await kernel.planGoals(query.vaultId) : [] };
  }));
  api.post("/learning/save", signedIn, handle(async req => {
    const { request, apply } = parse(z.strictObject({ request: LearningRequest, apply: z.boolean() }), req.body);
    return saveLearning(kernel, request, { client: { name: "mentor-room" } }, { apply, approved: apply });
  }));
  api.post("/week", signedIn, handle(async req => {
    const { vaultId, lang } = parse(z.strictObject({ vaultId: z.string(), lang: z.enum(["tr", "en"]) }), req.body);
    const week = await kernel.week(vaultId);
    return { ...week, firstStep: formatNext(week, lang) };
  }));
  api.post("/week/save", signedIn, handle(async req => {
    const request = parse(WeekRequest, req.body);
    return saveWeek(kernel, request, { client: { name: "mentor-room" } }, { apply: true, approved: true });
  }));
  api.get("/plan", signedIn, handle(async () => {
    const { vault } = companionVault(kernel);
    return { goals: await kernel.planGoals(vault.id), sourceDate: localDate(kernel.config.timezone, new Date(now())) };
  }));
  const planInput = z.strictObject({
    request: PlanSchema.omit({ vaultId: true }), apply: z.boolean().optional(), confirmedChange: z.boolean().optional()
  });
  api.post("/plan", signedIn, handle(async (req) => {
    const { request, apply, confirmedChange } = parse(planInput, req.body);
    const vaultId = companionVault(kernel).vault.id;
    return savePlan(kernel, { ...request, vaultId }, { client: { name: "mentor-room" } }, {
      apply: !!apply, approval: { approved: !!apply, confirmedChange: !!confirmedChange }
    });
  }));
  api.post("/talks", signedIn, handle((req) => { const { query, room: place } = parse(TalksSchema, req.body ?? {}); return present().list(query, place); }));
  // Only a model the agent offers itself; the program and its other settings stay on the server.
  api.post("/agent/model", signedIn, handle(async (req) => {
    await present().choose(parse(ModelSchema, req.body).model);
    await audit("web_agent_model");
    return present().status();
  }));
  api.post("/talk/draft", signedIn, handle(async (req) => {
    const { kind, room, id, change } = parse(DraftSchema, req.body);
    const result = await present().draft({ kind, ...(room ? { room } : {}), ...(id ? { id } : {}) }, change);
    if (change) await audit("web_talk_draft");
    return result;
  }));
  api.post("/talk", signedIn, handle((req) => { const { kind, id, room: place } = parse(TalkSchema, req.body); return present().show(kind, id, place); }));
  // Questions the mentor gave. Right answers are sent only once they may be seen.
  api.post("/quiz", signedIn, handle((req) => present().quizzes.show(parse(QuizSchema, req.body).id)));
  api.post("/quiz/answer", signedIn, handle((req) => { const { id, at, answer } = parse(AnswerQuizSchema, req.body); return present().quizzes.answer(id, at, answer); }));
  api.post("/quiz/check", signedIn, handle((req) => { const { id, at, code, lang } = parse(CheckSchema, req.body); return present().check(id, at, code, lang); }));
  api.post("/quiz/finish", signedIn, handle(async (req) => {
    const { id, lang } = parse(FinishSchema, req.body);
    await present().answered(id, lang);
    return present().quizzes.show(id);
  }));
  // ---- writing down what is said ----
  const ears = (): Ear => {
    if (!options.ear?.ready()) throw new WebError(404, "no_ears", "Speech recognition is not installed on the server.");
    return options.ear;
  };
  api.post("/hear/wake", signedIn, handle(async () => { ears().wake(); return { ok: true }; }));
  // A few seconds of sound: 16-bit samples, 16,000 in a second. It is written down and forgotten.
  api.post("/hear", signedIn, express.raw({ type: "application/octet-stream", limit: MAX_SOUND }), handle(async (req) => {
    const ear = ears(), lang = req.header("x-lang") === "tr" ? "tr" as const : "en" as const;
    if (!Buffer.isBuffer(req.body) || req.body.length < 2 || req.body.length % 2) throw new WebError(400, "invalid", "Send 16-bit samples as application/octet-stream.");
    let place: string | undefined;
    try { place = decodeURIComponent(req.header("x-room") ?? "") || undefined; } catch { /* it is written down without the room's words */ }
    try { return { text: await ear.hear(req.body, lang, await room.vocabulary(place)) }; } catch (error) {
      if (!(error instanceof EarError)) throw error;
      process.stderr.write(`Speech could not be written down: ${error.message}\n`);
      throw new WebError(503, error.code, error.message);
    }
  }));
  // The file is the body as it is. Its name is a header, so it stays out of access logs.
  api.post("/talk/file", signedIn, express.raw({ type: "application/octet-stream", limit: MAX_FILE }), handle(async (req) => {
    let name = "";
    try { name = decodeURIComponent(req.header("x-file-name") ?? ""); } catch { /* it gets a plain name */ }
    if (!Buffer.isBuffer(req.body)) throw new WebError(400, "invalid", "Send the file as application/octet-stream.");
    return present().files.add(name, req.body);
  }));
  // Only pictures are shown again, with the type their content has.
  api.get("/talk/file/:id", signedIn, handle(async (req, res) => {
    const { files } = present(), file = await files.find(String(req.params.id));
    if (!file.type.startsWith("image/")) throw new WebError(404, "not_found", "There is no such picture.");
    res.type(file.type).send((await files.open(file)).data);
  }));
  api.post("/talk/say", signedIn, handle(async (req) => {
    const { kind, lang, requestId: request, draftVersion, text, fresh, spoken, id, files, notes, web, room: place, act } = parse(SaySchema, req.body);
    const talkId = await present().say(kind, lang, { requestId: request, ...(draftVersion ? { draftVersion } : {}), ...(place ? { room: place } : {}), ...(act ? { act } : {}), ...(id ? { id } : {}), ...(files ? { files } : {}), ...(notes ? { notes } : {}), ...(web === undefined ? {} : { web }), ...(text ? { text } : {}), ...(fresh ? { fresh } : {}), ...(spoken ? { spoken } : {}) });
    return present().show(kind, talkId, place);
  }));
  api.post("/talk/stop", signedIn, handle(async () => { present().stop(); return { ok: true }; }));
  // The answer as it is written, as server-sent events. It starts with everything so far, so a page that lost its
  // connection only has to ask again.
  api.post("/talk/follow", signedIn, handle(async (req, res) => {
    const { kind, id, room: place } = parse(TalkSchema, req.body);
    const send = (event: TalkEvent | { type: "state"; talk: unknown }) => { res.write(`data: ${JSON.stringify(event)}\n\n`); };
    const waiting: TalkEvent[] = [];
    let live = false;
    const end = () => { clearInterval(beat); leave?.(); res.end(); };
    const leave = present().follow((event) => {
      if (!live) return void waiting.push(event);
      send(event);
      if (event.type === "end") end();
    });
    const beat = setInterval(() => { res.write(":\n\n"); }, 15_000);
    res.on("close", () => { clearInterval(beat); leave?.(); });
    try {
      const talk = await present().show(kind, id, place);
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "X-Accel-Buffering": "no" });
      send({ type: "state", talk });
      live = true;
      // The snapshot already holds the text that arrived while it was being made.
      if (!talk.answering || waiting.some(({ type }) => type === "end")) { send(waiting.find(({ type }) => type === "end") ?? { type: "end" }); end(); }
    } catch (error) { clearInterval(beat); leave?.(); throw error; }
  }));
  api.post("/tidy", signedIn, handle(async (req) => { await present().tidy(parse(TidySchema, req.body).lang); return { ok: true }; }));
  api.use((_req, res) => res.status(404).json({ error: "not_found", message: "Not found." }));
  api.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const known = error instanceof WebError || error instanceof TalkError ? error : error instanceof MentorshipError || error instanceof QuizError ? new WebError(error.code === "not_found" ? 404 : error.code === "invalid" ? 400 : 409, error.code, error.message) : error instanceof FileError ? new WebError(error.code === "not_found" ? 404 : 415, error.code, error.message)
      : (error as { type?: string } | null)?.type === "entity.too.large" ? new WebError(413, "file_too_large", "The file is too large.") : new WebError(400, "failed", error instanceof Error ? error.message : String(error));
    res.status(known.status).json({ error: known.code, message: known.message });
  });
  app.use("/web", api);
}
