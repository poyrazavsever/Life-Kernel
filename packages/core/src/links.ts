import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { appendFile, mkdir, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { replaceFile, withFileLock } from "./files.js";
import { TURKISH_HEADINGS } from "./headings.js";
import { localDate, type LifeMentor, type VaultConfig } from "./index.js";
import { vaultLocale } from "./legacy.js";
import { LINK_LIMITS, LINK_TOOLS, plainLine, plainLines, plainName, type LinkTool } from "./link-client.js";
import { isoInZone } from "./time.js";

/*
 * Memory from other sessions. The owner makes a short-lived code, a computer trades it for a device key, and each
 * chosen project gets a key of its own. A project key can do one thing: file the short summary of a session.
 */

interface LinkedProject { id: string; name: string; hash: string; createdAt: string; lastAt?: string; sessions: number; day?: string; today?: number }
interface LinkedDevice { id: string; name: string; hash: string; vaultId: string; createdAt: string; projects: LinkedProject[] }
interface Store { codes: Array<{ hash: string; vaultId: string; expiresAt: number }>; devices: LinkedDevice[] }
interface Filed { path: string; revision: number }

export interface LinkView { id: string; name: string; vaultId: string; createdAt: string; projects: Array<{ id: string; name: string; createdAt: string; lastAt: string | null; sessions: number }> }
export interface ReportResult { path: string; status: "created" | "updated" | "duplicate" }

export class LinkError extends Error { constructor(readonly status: 400 | 401 | 404 | 409 | 429, message: string) { super(message); } }

const CODE_MS = 10 * 60 * 1000;
const MAX_CODES = 20, MAX_DEVICES = 50, MAX_PROJECTS = 500, MAX_PER_DAY = 200;
/** Without letters and digits that are easily mixed up. */
const LETTERS = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const TOOL_NAMES: Record<LinkTool, string> = { claude: "Claude Code", codex: "Codex" };
const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
const newKey = (kind: "lmd" | "lmp") => `${kind}_${randomBytes(32).toString("base64url")}`;

const ReportSchema = z.strictObject({
  session: z.string().min(1).max(200), tool: z.enum(LINK_TOOLS), revision: z.number().int().min(1).max(1_000_000), endedAt: z.iso.datetime(),
  title: z.string().min(1).max(500), done: z.array(z.string().max(2_000)).max(20), decided: z.array(z.string().max(2_000)).max(20), next: z.string().max(2_000).optional()
});

/** The route summaries are filed on. It has to apply writes directly: nobody is there to approve one when a session ends. */
function sessionRoute(vault: VaultConfig): string {
  const found = Object.entries(vault.routes).find(([, route]) => route.type === "session" && !route.period && !route.rollup);
  if (vault.mode !== "read-write" || !found) throw new LinkError(409, `The vault ${vault.id} has no writable route for session notes.`);
  if (found[1].policy !== "auto") throw new LinkError(409, `The route ${found[0]} of ${vault.id} must have the policy auto to take session summaries.`);
  return found[0];
}

export class SessionLinks {
  private readonly file: string;
  constructor(private readonly kernel: LifeMentor, private readonly now: () => Date = () => new Date()) { this.file = join(kernel.config.stateDir, "links.json"); }

  private async load(): Promise<Store> {
    try { return JSON.parse(await readFile(this.file, "utf8")) as Store; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { codes: [], devices: [] };
      throw error;
    }
  }
  private change<T>(work: (store: Store) => T): Promise<T> {
    return withFileLock(join(this.kernel.config.stateDir, "locks", "links.lock"), "Another change to the connections is running; try again.", async () => {
      const store = await this.load();
      store.codes = store.codes.filter(({ expiresAt }) => expiresAt > this.now().getTime());
      const result = work(store);
      await replaceFile(this.file, `${JSON.stringify(store, null, 2)}\n`);
      return result;
    });
  }
  async audit(event: string, detail: Record<string, string>): Promise<void> {
    await mkdir(this.kernel.config.stateDir, { recursive: true });
    await appendFile(join(this.kernel.config.stateDir, "audit.jsonl"), `${JSON.stringify({ event, ...detail, at: this.now().toISOString() })}\n`, "utf8");
  }
  private vault(id: string): VaultConfig {
    const vault = this.kernel.config.vaults.find((candidate) => candidate.id === id);
    if (!vault) throw new LinkError(409, `Unknown vault: ${id}`);
    return vault;
  }

  /** A code that connects one computer to one vault, once, within ten minutes. */
  async createCode(vaultId: string): Promise<{ code: string; expiresAt: string }> {
    sessionRoute(this.vault(vaultId));
    const letters = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
    const expiresAt = this.now().getTime() + CODE_MS;
    await this.change((store) => { store.codes = [...store.codes, { hash: hash(letters), vaultId, expiresAt }].slice(-MAX_CODES); });
    await this.audit("link_code_created", { vaultId });
    return { code: `${letters.slice(0, 5)}-${letters.slice(5)}`, expiresAt: new Date(expiresAt).toISOString() };
  }

  /** Trade a code for a device key. Only the key's hash is kept. */
  async pair(code: unknown, deviceName: unknown): Promise<{ key: string; device: string; lang: string }> {
    const wanted = hash(typeof code === "string" ? code.toUpperCase().replace(/[^A-Z0-9]/g, "") : ""), key = newKey("lmd");
    const { device, vaultId } = await this.change((store) => {
      const found = store.codes.find((candidate) => same(candidate.hash, wanted));
      if (!found) throw new LinkError(401, "This code is wrong or no longer valid. Make a new one in the library, under Connections.");
      if (store.devices.length >= MAX_DEVICES) throw new LinkError(409, "Too many computers are connected. Remove one first.");
      store.codes = store.codes.filter((candidate) => candidate !== found);
      const base = plainName(deviceName, 40) || "computer";
      let name = base;
      for (let count = 2; store.devices.some((other) => other.name === name); count += 1) name = `${base} ${count}`;
      store.devices.push({ id: randomUUID(), name, hash: hash(key), vaultId: found.vaultId, createdAt: this.now().toISOString(), projects: [] });
      return { device: name, vaultId: found.vaultId };
    });
    await this.audit("device_linked", { vaultId, device });
    return { key, device, lang: await vaultLocale(this.vault(vaultId).path) ?? "en" };
  }

  /** Give a project on a connected computer its own key. Asking again for the same name replaces the key. */
  async enroll(deviceKey: string, projectName: unknown): Promise<{ id: string; name: string; key: string }> {
    const name = plainName(projectName), wanted = hash(deviceKey), key = newKey("lmp");
    if (!name) throw new LinkError(400, "Give the project a name.");
    const { id, device } = await this.change((store) => {
      const device = store.devices.find((candidate) => same(candidate.hash, wanted));
      if (!device) throw new LinkError(401, "This computer is not connected any more.");
      const known = device.projects.find((project) => project.name === name);
      if (known) { known.hash = hash(key); return { id: known.id, device }; }
      if (device.projects.length >= MAX_PROJECTS) throw new LinkError(409, "Too many projects are connected on this computer.");
      const id = randomUUID();
      device.projects.push({ id, name, hash: hash(key), createdAt: this.now().toISOString(), sessions: 0 });
      return { id, device };
    });
    await this.audit("project_linked", { vaultId: device.vaultId, device: device.name, project: name });
    return { id, name, key };
  }

  /** Whose device key this is. */
  async device(key: string): Promise<{ id: string; name: string; vaultId: string }> {
    const wanted = hash(key), device = (await this.load()).devices.find((candidate) => same(candidate.hash, wanted));
    if (!device) throw new LinkError(401, "This computer is not connected any more.");
    return { id: device.id, name: device.name, vaultId: device.vaultId };
  }

  async list(vaultId?: string): Promise<LinkView[]> {
    return (await this.load()).devices.filter((device) => !vaultId || device.vaultId === vaultId).map(({ id, name, vaultId: vault, createdAt, projects }) => ({
      id, name, vaultId: vault, createdAt, projects: projects.map((project) => ({ id: project.id, name: project.name, createdAt: project.createdAt, lastAt: project.lastAt ?? null, sessions: project.sessions }))
    }));
  }

  /** Take back a computer's access, or one project's. Notes that were already filed stay. */
  async remove(match: { deviceId: string; projectId?: string } | { key: string }): Promise<boolean> {
    const wanted = "key" in match ? hash(match.key) : "";
    const removed = await this.change((store) => {
      for (const device of store.devices) {
        const whole = "key" in match ? same(device.hash, wanted) : device.id === match.deviceId && !match.projectId;
        if (whole) { store.devices = store.devices.filter((other) => other !== device); return { event: "device_unlinked", vaultId: device.vaultId, device: device.name }; }
        const project = device.projects.find((candidate) => "key" in match ? same(candidate.hash, wanted) : device.id === match.deviceId && candidate.id === match.projectId);
        if (project) { device.projects = device.projects.filter((other) => other !== project); return { event: "project_unlinked", vaultId: device.vaultId, device: device.name, project: project.name }; }
      }
      return null;
    });
    if (!removed) return false;
    const { event, ...detail } = removed;
    await this.audit(event, detail as Record<string, string>);
    return true;
  }

  /**
   * File the summary of one session. A session has one note: sending the same report again changes nothing, and a
   * session that went on updates its note. Which device and project it came from is known from the key, not the report.
   */
  async report(projectKey: string, input: unknown): Promise<ReportResult> {
    const wanted = hash(projectKey);
    const find = (store: Store) => {
      for (const device of store.devices) for (const project of device.projects) if (same(project.hash, wanted)) return { device, project };
      throw new LinkError(401, "This project is not connected any more.");
    };
    const { device, project } = find(await this.load());
    const parsed = ReportSchema.safeParse(input);
    if (!parsed.success) throw new LinkError(400, parsed.error.issues[0]?.message ?? "Invalid report.");
    const { session, tool, revision } = parsed.data;
    const title = plainLine(parsed.data.title, LINK_LIMITS.title), done = plainLines(parsed.data.done), decided = plainLines(parsed.data.decided), next = plainLine(parsed.data.next);
    if (!title || done.length + decided.length + next.length === 0) throw new LinkError(400, "The report says nothing.");
    const vault = this.vault(device.vaultId), route = sessionRoute(vault);
    const today = localDate(this.kernel.config.timezone, this.now());
    if (project.day === today && (project.today ?? 0) >= MAX_PER_DAY) throw new LinkError(429, "This project has sent too many summaries today.");
    // A computer's clock can be wrong; a session cannot have ended in the future.
    const ended = new Date(Math.min(Date.parse(parsed.data.endedAt), this.now().getTime()));

    const id = hash(JSON.stringify([vault.id, project.name, tool, session])).slice(0, 32);
    const filedPath = join(this.kernel.config.stateDir, "links", `${id}.json`);
    const result = await withFileLock(join(this.kernel.config.stateDir, "locks", `link-${id}.lock`), "This session is being filed; try again.", async (): Promise<ReportResult> => {
      const filed = await readFile(filedPath, "utf8").then((text) => JSON.parse(text) as Filed, (error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return null; throw error; });
      if (filed && filed.revision >= revision) return { path: filed.path, status: "duplicate" };
      const turkish = await vaultLocale(vault.path) === "tr", heading = (name: string) => turkish ? TURKISH_HEADINGS[name]! : name;
      const known = await this.projectNote(vault, project.name);
      const part = (name: string, lines: string[]) => lines.length ? ["", `### ${heading(name)}`, "", ...lines.map((line) => `- ${line}`)] : [];
      const summary = [
        turkish ? "Oturum bitince otomatik yazıldı; doğrulanmadı." : "Written automatically when the session ended; not verified.", "",
        `- ${turkish ? "Proje" : "Project"}: ${known ? `[[${known}|${project.name}]]` : project.name}`, `- ${turkish ? "Cihaz" : "Device"}: ${device.name}`,
        `- ${turkish ? "Araç" : "Tool"}: ${TOOL_NAMES[tool]}`, `- ${turkish ? "Bitiş" : "Ended"}: ${isoInZone(ended, this.kernel.config.timezone).slice(0, 16).replace("T", " ")}`,
        ...part("Completed", done), ...part("Decided", decided), ...part("Next action", next ? [next] : [])
      ].join("\n");
      const base = { vaultId: vault.id, route, source: `${project.name}, ${device.name}, ${TOOL_NAMES[tool]}`, sourceDate: localDate(this.kernel.config.timezone, ended) };
      const context = { client: { id: `link:${device.name}/${project.name}` } };
      const keep = (path: string) => mkdir(join(this.kernel.config.stateDir, "links"), { recursive: true }).then(() => replaceFile(filedPath, JSON.stringify({ path, revision } satisfies Filed)));

      if (filed) {
        for (let attempt = 0; ; attempt += 1) {
          // A note the owner moved, closed, or rewrote stays as they left it.
          const note = await this.kernel.readNote(vault.id, filed.path).catch(() => null);
          if (!note) return { path: filed.path, status: "duplicate" };
          try {
            await this.kernel.applyWrite({ ...base, requestId: `link-${id}-${revision}${attempt ? `-${attempt}` : ""}`, operation: "update_section", targetPath: filed.path, section: "Session summary", expectedSha256: note.sha256, body: summary }, context);
            break;
          } catch (error) {
            const message = error instanceof Error ? error.message : "";
            if (/Section (not found|heading is ambiguous)/.test(message)) return { path: filed.path, status: "duplicate" };
            if (attempt >= 3 || !/changed after it was read|already used/.test(message)) throw error;
          }
        }
        await keep(filed.path);
        return { path: filed.path, status: "updated" };
      }
      const create = (suffix: string) => this.kernel.applyWrite({ ...base, requestId: `link-${id}-${revision}${suffix && "-b"}`, operation: "create", title: `${project.name}: ${title}${suffix}`, body: `## ${heading("Session summary")}\n\n${summary}` }, context);
      // Two sessions of one day can have the same title.
      const applied = await create("").catch((error: unknown) => { if (error instanceof Error && /already exists/.test(error.message)) return create(` (${id.slice(0, 4)})`); throw error; });
      await keep(applied.path);
      return { path: applied.path, status: "created" };
    });

    if (result.status !== "duplicate") await this.change((store) => {
      const { project: current } = find(store);
      current.today = current.day === today ? (current.today ?? 0) + 1 : 1;
      current.day = today;
      current.lastAt = this.now().toISOString();
      if (result.status === "created") current.sessions += 1;
    }).catch((error: unknown) => { if (!(error instanceof LinkError)) throw error; });
    return result;
  }

  /** The notes that were filed here, not recorded in a conversation. */
  async filed(): Promise<Set<string>> {
    const folder = join(this.kernel.config.stateDir, "links"), names = await readdir(folder).catch(() => []);
    return new Set(await Promise.all(names.filter((name) => name.endsWith(".json")).map(async (name) => (JSON.parse(await readFile(join(folder, name), "utf8")) as Filed).path)));
  }

  /** The project's own note, when one has the project's name, so the summary links to it. */
  private async projectNote(vault: VaultConfig, name: string): Promise<string | null> {
    const plain = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    const found = (await this.kernel.listNotes(vault.id, { type: "project", limit: 200 })).find((note) => [note.title, note.path.split("/").pop()!.replace(/\.md$/i, "").replace(/^\d{4}-\d{2}-\d{2}-/, "")].some((candidate) => plain(candidate) === plain(name)));
    return found ? found.path.replace(/\.md$/i, "") : null;
  }
}
