import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { diffLines, type DiffLine } from "./diff.js";
import { replaceFile, withFileLock } from "./files.js";
import { readFrontmatter } from "./frontmatter.js";
import { type ApplyResult, type LifeMentor, WriteRequestSchema, type WriteContext, type WriteRequest } from "./index.js";
import { aiAccessFor, noteTitle } from "./notes.js";
import { readSection } from "./sections.js";

/** A write that an agent asked for and that only the owner can let through. */
interface Waiting {
  request: WriteRequest;
  path: string;
  title: string;
  type: string;
  at: string;
  context: WriteContext;
  /** What the part of the note this write touches looked like when it was proposed. */
  base: string;
  /** Set once the owner said yes, so a retry after a crash repeats exactly the same write. */
  approved?: true;
}
export interface Decision { requestId: string; path: string; approved: boolean; at: string }
interface Store { waiting: Waiting[]; decided: Decision[]; seen: Record<string, string> }

export interface PendingWrite {
  requestId: string;
  vaultId: string;
  path: string;
  title: string;
  type: string;
  kind: WriteRequest["operation"];
  at: string;
  by: string;
  source: string;
  /** Set when the note agents may not freely read is concerned. */
  locked?: "restricted" | "none";
  /** The note changed in the same place since; approving is refused. */
  stale?: true;
  diff: DiffLine[];
}

const MAX_WAITING = 200;
const KEEP = 500;
const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

/** The part of a note a write replaces: a section, or the frontmatter keys it sets. Appending and creating replace nothing. */
function touched(request: WriteRequest, content: string): string {
  if (request.operation === "update_section") return hash(`section:${readSection(content, request.section!) ?? ""}`);
  if (request.operation === "set_frontmatter") {
    const data = readFrontmatter(content) ?? {};
    return hash(JSON.stringify(Object.keys(request.fields!).sort().map((key) => [key, data[key] ?? null])));
  }
  return "";
}

/**
 * Writes that wait for the owner. The agent in the library room cannot approve its own writes: whatever it claims,
 * a write to a route with policy `review` lands here, and is applied only when the signed-in owner accepts it.
 * Approving goes through the usual write path with its hash check, audit event, and commit.
 */
export class PendingWrites {
  private readonly file: string;
  constructor(private readonly kernel: LifeMentor, private readonly now: () => Date = () => new Date()) {
    this.file = join(kernel.config.stateDir, "agent", "pending.json");
  }

  private async load(): Promise<Store> {
    try { return JSON.parse(await readFile(this.file, "utf8")) as Store; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { waiting: [], decided: [], seen: {} };
      throw error;
    }
  }

  private change<T>(work: (store: Store, save: () => Promise<void>) => Promise<T>): Promise<T> {
    return withFileLock(join(this.kernel.config.stateDir, "locks", "pending.lock"), "The waiting list is busy; try again.", async () => {
      const store = await this.load();
      const save = async () => {
        const seen = Object.entries(store.seen);
        if (seen.length > KEEP) store.seen = Object.fromEntries(seen.slice(-KEEP));
        store.decided = store.decided.slice(-KEEP);
        await mkdir(join(this.kernel.config.stateDir, "agent"), { recursive: true, mode: 0o700 });
        await replaceFile(this.file, `${JSON.stringify(store, null, 2)}\n`);
      };
      const result = await work(store, save);
      await save();
      return result;
    });
  }

  /** Put a write on the list. It is checked like any other write first, so a refused one never gets here. */
  async propose(input: unknown, context: WriteContext = {}): Promise<{ requestId: string; path: string }> {
    const { approved: _claimed, ...request } = WriteRequestSchema.parse(input) as WriteRequest;
    const fingerprint = hash(JSON.stringify(request));
    return this.change(async (store) => {
      const seen = store.seen[request.requestId];
      if (seen && seen !== fingerprint) throw new Error("requestId was already used with different content.");
      // A retry changes nothing, whatever the owner decided in the meantime.
      if (seen) return { requestId: request.requestId, path: store.waiting.find((item) => item.request.requestId === request.requestId)?.path ?? store.decided.find((item) => item.requestId === request.requestId)?.path ?? "" };
      let draft = await this.kernel.draftWrite(request);
      const { path } = draft;
      const sameNote = (item: Waiting) => item.request.vaultId === request.vaultId && item.path === path && item.request.operation === request.operation && !item.approved;
      let wanted: WriteRequest = request;
      // A newer proposal for the same part takes the place of the older one, and proposals for one note's details are joined.
      const replaced = store.waiting.filter((item) => sameNote(item) && (request.operation === "create" || request.operation === "set_frontmatter" || (request.operation === "update_section" && item.request.section === request.section)));
      if (request.operation === "set_frontmatter" && replaced.length > 0) {
        wanted = { ...request, fields: Object.assign({}, ...replaced.map((item) => item.request.fields), request.fields) };
        draft = await this.kernel.draftWrite(wanted);
      }
      if (store.waiting.length - replaced.length >= MAX_WAITING) throw new Error("Too many changes are waiting for the owner already.");
      store.waiting = store.waiting.filter((item) => !replaced.includes(item));
      const type = this.kernel.config.vaults.find((vault) => vault.id === request.vaultId)?.routes[request.route]?.type ?? "note";
      store.waiting.push({ request: wanted, path, title: noteTitle(draft.after, path), type, at: this.now().toISOString(), context, base: touched(wanted, draft.before) });
      store.seen[request.requestId] = fingerprint;
      return { requestId: request.requestId, path };
    });
  }

  async count(vaultId?: string): Promise<number> {
    return (await this.load()).waiting.filter((item) => !vaultId || item.request.vaultId === vaultId).length;
  }

  /** What the owner decided after a moment, for telling the agent. */
  async decidedSince(at: string): Promise<Decision[]> { return (await this.load()).decided.filter((decision) => decision.at > at); }

  /** The request as it fits the note right now, or null when someone changed the same part in the meantime. */
  private async fitted(item: Waiting): Promise<WriteRequest | null> {
    if (item.approved || item.request.operation === "create") return item.request;
    const { content, sha256 } = await this.kernel.ownerRead(item.request.vaultId, item.path);
    return touched(item.request, content) === item.base ? { ...item.request, expectedSha256: sha256 } : null;
  }

  /** The list for the owner, oldest first, each with the lines it would change. */
  async list(vaultId: string): Promise<PendingWrite[]> {
    const items: PendingWrite[] = [];
    for (const item of (await this.load()).waiting) {
      const { request, path, title, type, at, context } = item;
      if (request.vaultId !== vaultId) continue;
      let diff: DiffLine[] = [], stale = false, locked: PendingWrite["locked"];
      try {
        const fitted = await this.fitted(item);
        if (!fitted) stale = true;
        else {
          const { before, after } = await this.kernel.draftWrite(fitted);
          diff = diffLines(before, after);
          const access = aiAccessFor(after);
          if (access === "restricted" || access === "none") locked = access;
        }
      } catch { stale = true; }
      items.push({ requestId: request.requestId, vaultId, path, title, type, kind: request.operation, at, by: context.client?.name ?? context.client?.id ?? "", source: request.source, diff, ...(locked ? { locked } : {}), ...(stale ? { stale: true as const } : {}) });
    }
    return items;
  }

  /** Accept or decline waiting writes, in the order they were proposed. One that no longer fits stays on the list. */
  async decide(vaultId: string, requestIds: string[], approve: boolean): Promise<{ done: string[]; failed: Array<{ requestId: string; error: string }>; applied: ApplyResult[] }> {
    return this.change(async (store, save) => {
      const done: string[] = [], failed: Array<{ requestId: string; error: string }> = [], applied: ApplyResult[] = [];
      for (const item of store.waiting.filter(({ request }) => request.vaultId === vaultId && requestIds.includes(request.requestId))) {
        const { requestId } = item.request;
        try {
          if (approve) {
            const fitted = await this.fitted(item);
            if (!fitted) throw new Error(`${item.path} changed in the same place after this was proposed.`);
            Object.assign(item, { request: { ...fitted, approved: true }, approved: true });
            await save();
            applied.push(await this.kernel.applyWrite(item.request, item.context));
          }
          store.waiting = store.waiting.filter((other) => other !== item);
          store.decided.push({ requestId, path: item.path, approved: approve, at: this.now().toISOString() });
          await save();
          done.push(requestId);
        } catch (error) {
          // Nothing was written, so the next try may fit the note again.
          if (item.approved && /changed after it was read|already exists|does not exist/.test(message(error))) delete item.approved;
          failed.push({ requestId, error: message(error) });
        }
      }
      return { done, failed, applied };
    });
  }
}
