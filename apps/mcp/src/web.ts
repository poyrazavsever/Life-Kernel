import { createHash, randomBytes } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Express, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { COMPANION_NOTE, localDate, OwnerLibrary, PURPOSES, readCompanion, readFrontmatter, readPurposes, SLIDERS, type FieldValue, type LifeMentor, type VaultConfig } from "@life-mentor/core";
import { AttemptGuard, secretMatches } from "./attempts.js";

export interface WebOptions {
  /** What the owner types to sign in. */
  secret: string;
  attempts?: AttemptGuard;
  /** The https origin on a public server; the cookie is then only sent over https. */
  publicUrl?: URL;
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
function companionVault(kernel: LifeMentor): { vault: VaultConfig; route: string; methodRoute: string; method: string } {
  for (const vault of kernel.config.vaults) {
    const named = (type: string) => Object.entries(vault.routes).find(([, route]) => route.type === type)?.[0];
    const route = named("companion"), methodRoute = named("method");
    if (vault.mode === "read-write" && route && methodRoute) return { vault, route, methodRoute, method: vault.methodNote ?? "system/Method.md" };
  }
  throw new WebError(409, "no_companion", "No vault has a companion yet. Run life-mentor migrate <vaultId> --apply, then restart the server.");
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
const LibrarySchema = z.object({ ...VaultPick, version: z.string().max(64).optional(), quiet: z.boolean().optional() });
const NoteSchema = z.object({ ...VaultPick, path: notePath });
const SearchSchema = z.object({ ...VaultPick, query: z.string().max(200) });
const ChangesSchema = z.object({ ...VaultPick, path: notePath.optional(), before: z.number().int().min(0).optional() });
const ChangeSchema = z.object({ ...VaultPick, requestId, undo: z.boolean().optional() });

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) throw new WebError(400, "invalid", parsed.error.issues[0]?.message ?? "Invalid request.");
  return parsed.data;
}

/** The library room: shelves, books, search, and what agents changed. Reading only, except for undo. */
function roomApi(kernel: LifeMentor) {
  const library = new OwnerLibrary(kernel);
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
      const { vault: id, version } = parse(LibrarySchema, body);
      const vault = pick(id);
      const [shelves, rituals, companion] = await Promise.all([library.books(vault), kernel.ritualStatus(vault), studioState(kernel).catch(() => null)]);
      return {
        vault, vaults: kernel.config.vaults.map((candidate) => candidate.id), version: shelves.version, now: rituals.now,
        rituals: rituals.rituals.filter((ritual) => ritual.state !== "not-scheduled").map(({ id: ritual, state, dueAt }) => ({ id: ritual, state, dueAt })),
        companion: companion && { name: companion.name, look: companion.look },
        // The shelves are sent only when something on them changed.
        ...(version === shelves.version ? {} : { books: shelves.books, areas: shelves.areas })
      };
    },
    note(body: unknown) { const { vault, path } = parse(NoteSchema, body); return found(library.open(pick(vault), path)); },
    search(body: unknown) { const { vault, query } = parse(SearchSchema, body); return library.search(pick(vault), query); },
    changes(body: unknown) { const { vault, path, before } = parse(ChangesSchema, body); return library.changes(pick(vault), { ...(path ? { path } : {}), ...(before === undefined ? {} : { before }) }); },
    change(body: unknown) { const { vault, requestId: id, undo } = parse(ChangeSchema, body); return found(library.change(pick(vault), id, undo)); },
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
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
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
  const room = roomApi(kernel);
  api.post("/library", signedIn, handle((req) => room.room(req.body)));
  api.post("/note", signedIn, handle((req) => room.note(req.body)));
  api.post("/search", signedIn, handle((req) => room.search(req.body)));
  api.post("/changes", signedIn, handle((req) => room.changes(req.body)));
  api.post("/change", signedIn, handle((req) => room.change(req.body)));
  api.post("/undo", signedIn, handle((req) => room.undo(req.body)));
  api.use((_req, res) => res.status(404).json({ error: "not_found", message: "Not found." }));
  api.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const known = error instanceof WebError ? error : new WebError(400, "failed", error instanceof Error ? error.message : String(error));
    res.status(known.status).json({ error: known.code, message: known.message });
  });
  app.use("/web", api);
}
