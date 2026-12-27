import { createHash, randomBytes } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Express, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { COMPANION_NOTE, localDate, PURPOSES, readCompanion, readFrontmatter, readPurposes, SLIDERS, type FieldValue, type LifeMentor, type VaultConfig } from "@life-mentor/core";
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

  valid(token: string | undefined): boolean {
    const session = token ? this.sessions.get(this.key(token)) : undefined;
    if (!session || this.expired(session)) return false;
    session.usedAt = this.now();
    return true;
  }

  close(token: string | undefined): void { if (token) this.sessions.delete(this.key(token)); }
}

/**
 * The web app: static pages, an owner sign-in, and the companion studio. Signing in here gives a browser session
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
  app.get("/", (_req, res) => res.redirect(302, "/studio/"));
  app.use("/studio", headers, express.static(PUBLIC_DIR, { cacheControl: false, setHeaders: (res) => { res.setHeader("Cache-Control", "no-cache"); } }));

  const api = express.Router();
  api.use(headers, (req, res, next) => {
    res.set("Cache-Control", "no-store");
    // Browsers send Origin with every request that changes something; one from another site is refused.
    const origin = req.header("origin");
    if (req.method !== "GET" && (!origin || URL.parse(origin)?.host !== req.header("host"))) return void res.status(403).json({ error: "origin", message: "Open the studio from its own address." });
    next();
  });
  const signedIn: RequestHandler = (req, res, next) => {
    if (!sessions.valid(tokenOf(req))) return void res.status(401).json({ error: "signed_out", message: "Sign in first." });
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
  api.use((_req, res) => res.status(404).json({ error: "not_found", message: "Not found." }));
  api.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const known = error instanceof WebError ? error : new WebError(400, "failed", error instanceof Error ? error.message : String(error));
    res.status(known.status).json({ error: known.code, message: known.message });
  });
  app.use("/web", api);
}
