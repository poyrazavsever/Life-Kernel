import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { frontmatterEnd, readFrontmatter } from "./frontmatter.js";
import { git, requestCommit } from "./history.js";
import type { LifeMentor, VaultConfig } from "./index.js";
import { aiAccessFor, isInside, noteTitle, resolveMarkdownPath, vaultNotes, type AiAccess } from "./notes.js";
import { rankNotes } from "./ranking.js";
import { fold } from "./text.js";
import { isoInZone } from "./time.js";

/** A note as it stands on the shelf. */
export interface Book {
  path: string;
  title: string;
  type: string;
  area: string;
  status: string;
  /** The day the note was last changed, from its frontmatter or else its file. */
  updated: string;
  /** When the file last changed, in milliseconds. */
  touched: number;
  /** How many characters the text has, without its frontmatter; it decides how thick the book is. */
  length: number;
  /** Set when agents need explicit permission (`restricted`) or can never open the note (`none`). */
  locked?: "restricted" | "none";
}

export interface Change {
  requestId: string;
  path: string;
  title: string;
  kind: "create" | "append" | "update_section" | "set_frontmatter" | "undo";
  at: string;
  /** Who wrote it: the name the client reported, or else its ID. Empty for the owner's own undo. */
  by: string;
  source?: string;
  locked?: Book["locked"];
  /** Undone by the owner later. */
  undone?: true;
  undoable: boolean;
}

export interface ChangeDetail extends Change {
  /** Lines of the change, or null when the vault keeps no history for it. */
  diff: Array<{ kind: "add" | "remove" | "same" | "gap"; text: string }> | null;
}

const PAGE = 30;
/** Files opened at once; a large vault would otherwise run into the limit on open files. */
const BATCH = 32;
const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const text = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
const lock = (access: AiAccess | null): { locked?: "restricted" | "none" } => access === "restricted" || access === "none" ? { locked: access } : {};
const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT";

/** What a note links to with [[...]], in lower case and without ".md", each once. */
const mentions = (content: string) => [...new Set([...content.matchAll(/\[\[([^\]|#\n]+)/g)].map((match) => match[1]!.trim().replace(/\.md$/i, "").toLowerCase()))];

async function inBatches<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let at = 0; at < items.length; at += BATCH) results.push(...await Promise.all(items.slice(at, at + BATCH).map(work)));
  return results;
}

/**
 * The vault as its owner sees it in the web room: every note, including those closed to agents, marked as locked.
 * It bypasses `ai_access` on purpose, so it must never back an agent tool or a REST endpoint; only the
 * owner's signed-in web session uses it. It reads and never writes.
 */
export class OwnerLibrary {
  private readonly cache = new Map<string, { stamp: string; book: Book; mentions: string[] }>();

  constructor(private readonly kernel: LifeMentor) {}

  private vault(id: string): VaultConfig {
    const vault = this.kernel.config.vaults.find((candidate) => candidate.id === id);
    if (!vault) throw new Error(`Unknown vault: ${id}`);
    return vault;
  }

  /** Every note in the vault. Only notes that changed since the last call are read again. */
  async books(vaultId: string): Promise<{ version: string; books: Book[]; areas: Record<string, string> }> {
    const vault = this.vault(vaultId);
    const files = (await vaultNotes(vault)).filter(({ path }) => path !== "AGENTS.md");
    const read = await inBatches(files, async ({ file, path }) => {
      try {
        const info = await stat(file);
        const stamp = `${info.ino}:${info.mtimeMs}:${info.size}`;
        const known = this.cache.get(file);
        if (known?.stamp === stamp) return { file, stamp, book: known.book, mentions: known.mentions };
        const content = await readFile(file, "utf8");
        const data = readFrontmatter(content) ?? {}, lines = content.split(/\r?\n/);
        const book: Book = {
          path, title: noteTitle(content, path), type: text(data.type), area: text(data.area), status: text(data.status),
          updated: /^\d{4}-\d{2}-\d{2}/.exec(text(data.updated) || text(data.created))?.[0] ?? isoInZone(info.mtime, this.kernel.config.timezone).slice(0, 10),
          touched: Math.round(info.mtimeMs), length: lines.slice(frontmatterEnd(lines)).join("\n").trim().length, ...lock(aiAccessFor(content))
        };
        return { file, stamp, book, mentions: mentions(content) };
      } catch (error) {
        // Renamed or deleted while the folder was being read.
        if (missing(error)) return null;
        throw error;
      }
    });
    const present = read.filter((entry) => entry !== null);
    const kept = new Set(present.map(({ file }) => file));
    for (const file of this.cache.keys()) if (isInside(vault.path, file) && !kept.has(file)) this.cache.delete(file);
    for (const { file, stamp, book, mentions: named } of present) this.cache.set(file, { stamp, book, mentions: named });
    const books = present.map(({ book }) => book).sort((a, b) => a.path.localeCompare(b.path));
    return { version: hash(present.map(({ file, stamp }) => `${file}:${stamp}`).sort().join("\n")).slice(0, 16), books, areas: areaNames(books) };
  }

  /** Every link between two notes, as [from, to]. A link means a path, or else a file name, as it does in the reader. */
  async web(vaultId: string): Promise<{ version: string; links: Array<[from: string, to: string]> }> {
    const vault = this.vault(vaultId), { version, books } = await this.books(vaultId);
    const byPath = new Map<string, string>(), byName = new Map<string, string>();
    for (const { path } of books) {
      const plain = path.replace(/\.md$/i, "").toLowerCase(), name = plain.split("/").pop()!;
      byPath.set(plain, path);
      if (!byName.has(name)) byName.set(name, path);
    }
    const links = books.flatMap(({ path }) => {
      const named = (this.cache.get(join(vault.path, path))?.mentions ?? []).map((link) => byPath.get(link) ?? byName.get(link));
      return [...new Set(named)].flatMap((to): Array<[string, string]> => to && to !== path ? [[path, to]] : []);
    });
    return { version, links };
  }

  /** One note in full, with its frontmatter, the notes that link to it, and its last recorded write. */
  async open(vaultId: string, path: string) {
    const vault = this.vault(vaultId);
    const absolute = resolveMarkdownPath(vault.path, path);
    const { books } = await this.books(vaultId);
    const book = books.find((candidate) => candidate.path === path);
    if (!book) throw Object.assign(new Error(`${path} is not in the library.`), { code: "ENOENT" });
    const content = await readFile(absolute, "utf8");
    const lines = content.split(/\r?\n/);
    const data = readFrontmatter(content) ?? {};
    const links = await this.linksTo(vault, path);
    const last = (await this.events(vaultId)).filter(({ event }) => event.path === path && event.event === "write_applied").at(-1)?.event;
    return {
      ...book,
      body: lines.slice(frontmatterEnd(lines)).join("\n"),
      created: text(data.created), source: text(data.source), sourceDate: text(data.source_date),
      ...(last ? { lastWrite: { by: writer(last), at: text(last.appliedAt), source: text(last.source) } } : {}),
      links: links.map((from) => books.find((candidate) => candidate.path === from)).filter((candidate) => candidate !== undefined)
    };
  }

  private async linksTo(vault: VaultConfig, path: string): Promise<string[]> {
    const target = path.replace(/\.md$/i, "").toLowerCase();
    const name = target.split("/").pop()!;
    const found = await inBatches(await vaultNotes(vault), async ({ file, path: from }) => {
      if (from === path || from === "AGENTS.md") return null;
      const content = await readFile(file, "utf8").catch(() => "");
      return mentions(content).some((link) => link === target || link === name) ? from : null;
    });
    return found.filter((from) => from !== null).sort();
  }

  /** The notes that answer a query, best first, each with its best line. Locked notes are included and marked. */
  async search(vaultId: string, query: string, limit = 40) {
    if (!fold(query).trim()) return [];
    const vault = this.vault(vaultId);
    const { books } = await this.books(vaultId);
    const candidates = await inBatches(books, async (book) => ({ ...book, content: await readFile(join(vault.path, book.path), "utf8").catch(() => "") }));
    const recentAfter = isoInZone(new Date(Date.now() - 30 * 86_400_000), this.kernel.config.timezone).slice(0, 10);
    return rankNotes(candidates, query, { recentAfter }).slice(0, limit).map(({ note: { content, ...book }, lines }) => {
      const all = content.split(/\r?\n/), body = frontmatterEnd(all);
      const best = lines.find((index) => index >= body && !/^#\s/.test(all[index]!));
      return { ...book, excerpt: best === undefined ? "" : all[best]!.trim().slice(0, 240) };
    });
  }

  /** Audit events of one vault, oldest first, with their line number in the log. */
  private async events(vaultId: string): Promise<Array<{ at: number; event: Record<string, unknown> }>> {
    const raw = await readFile(join(this.kernel.config.stateDir, "audit.jsonl"), "utf8").catch((error: unknown) => { if (missing(error)) return ""; throw error; });
    return raw.split(/\r?\n/).flatMap((line, at) => {
      try {
        const event = JSON.parse(line) as Record<string, unknown>;
        return event.vaultId === vaultId ? [{ at, event }] : [];
      } catch { return []; }
    });
  }

  /** What was written to the vault, newest first. `before` continues an earlier page; `path` keeps one note. */
  async changes(vaultId: string, options: { path?: string; before?: number; requestId?: string } = {}): Promise<{ history: boolean; changes: Change[]; next?: number }> {
    const vault = this.vault(vaultId);
    const history = vault.history === "git";
    const events = await this.events(vaultId);
    const undone = new Set(events.filter(({ event }) => event.event === "write_undone").map(({ event }) => event.requestId));
    const unrecorded = new Set(events.filter(({ event }) => event.event === "history_failed").map(({ event }) => event.requestId));
    const wanted = events.reverse().filter(({ at, event }) => (event.event === "write_applied" || event.event === "write_undone")
      && (options.before === undefined || at < options.before) && (!options.path || event.path === options.path) && (!options.requestId || event.requestId === options.requestId));
    const page = wanted.slice(0, PAGE);
    const books = new Map((await this.books(vaultId)).books.map((book) => [book.path, book]));
    const current = new Map(await inBatches([...new Set(page.map(({ event }) => text(event.path)))], async (path): Promise<[string, string | null]> => {
      try { return [path, hash(await readFile(resolveMarkdownPath(vault.path, path), "utf8"))]; } catch { return [path, null]; }
    }));
    const changes = page.map(({ event }): Change => {
      const path = text(event.path), requestId = text(event.requestId), book = books.get(path);
      const isUndo = event.event === "write_undone", wasUndone = !isUndo && undone.has(event.requestId);
      return {
        requestId, path, title: book?.title ?? path.split("/").pop()!.replace(/\.md$/, ""), ...(book?.locked ? { locked: book.locked } : {}),
        kind: isUndo ? "undo" : text(event.operation) as Change["kind"], at: text(isUndo ? event.at : event.appliedAt), by: isUndo ? "" : writer(event),
        ...(text(event.source) ? { source: text(event.source) } : {}), ...(wasUndone ? { undone: true as const } : {}),
        undoable: history && vault.mode === "read-write" && !isUndo && !wasUndone && !unrecorded.has(event.requestId) && current.get(path) === event.afterSha256
      };
    });
    return { history, changes, ...(wanted.length > PAGE ? { next: page.at(-1)!.at } : {}) };
  }

  /** One change with the lines it added and removed, from the vault's git history. */
  async change(vaultId: string, requestId: string, undo = false): Promise<ChangeDetail> {
    const vault = this.vault(vaultId);
    const change = (await this.changes(vaultId, { requestId })).changes.find(({ kind }) => (kind === "undo") === undo);
    if (!change) throw Object.assign(new Error(`No change has requestId ${requestId}.`), { code: "ENOENT" });
    const commit = vault.history === "git" ? await requestCommit(vault.path, change.path, undo ? `undo-${requestId}` : requestId).catch(() => undefined) : undefined;
    if (!commit) return { ...change, diff: null };
    const patch = await git(vault.path, ["--literal-pathspecs", "show", "--format=", "--no-color", "--no-ext-diff", "--no-textconv", "--unified=2", commit, "--", change.path]);
    return { ...change, diff: parsePatch(patch) };
  }
}

function writer(event: Record<string, unknown>): string {
  const client = event.client as { id?: unknown; name?: unknown } | undefined;
  return text(client?.name) || text(client?.id);
}

/** The lines of a one-file patch, without its headers. A gap marks lines left out between two hunks. */
export function parsePatch(patch: string): NonNullable<ChangeDetail["diff"]> {
  const lines: NonNullable<ChangeDetail["diff"]> = [];
  let inside = false;
  for (const line of patch.replace(/\n$/, "").split("\n")) {
    if (line.startsWith("@@")) {
      if (inside) lines.push({ kind: "gap", text: "" });
      inside = true;
    } else if (inside && !line.startsWith("\\")) {
      lines.push({ kind: line.startsWith("+") ? "add" : line.startsWith("-") ? "remove" : "same", text: line.slice(1).replace(/\r$/, "") });
    }
  }
  return lines;
}

/** Shelf names: a note in `areas/` whose file is named after an area gives the shelf its title. */
function areaNames(books: Book[]): Record<string, string> {
  const used = new Map(books.filter(({ area }) => area).map(({ area }) => [fold(area).replace(/[^\p{L}\p{N}]+/gu, "-"), area]));
  const names: Record<string, string> = {};
  for (const book of books) {
    if (book.type !== "area" || book.locked) continue;
    const area = used.get(fold(book.path.split("/").pop()!.replace(/\.md$/i, "").replace(/^\d{4}-\d{2}-\d{2}-/, "")).replace(/[^\p{L}\p{N}]+/gu, "-"));
    if (area) names[area] = book.title;
  }
  return names;
}
