import { AsyncLocalStorage } from "node:async_hooks";
import { lstatSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { LifeMentor, VaultConfig } from "./index.js";
import { readFrontmatter } from "./frontmatter.js";
import { accessFromMetadata, noteTitle, resolveMarkdownPath, vaultNotes } from "./notes.js";
import { parseTasks } from "./tasks.js";
import { fold } from "./text.js";

type File = { file: string; path: string };
type IndexedNote = ReturnType<typeof prepare>;
type Cache = Map<string, IndexedNote>;
const stores = new WeakMap<LifeMentor, Map<string, Cache>>();
const valid = new WeakSet<IndexedNote>();

// One process-local index per kernel, shared by its scoped views. Never serialize note bodies.
export function initializeInventory(kernel: LifeMentor, enabled: boolean, parent?: LifeMentor) {
  const store = parent ? stores.get(parent) : enabled ? new Map<string, Cache>() : undefined;
  if (store) stores.set(kernel, store);
  else stores.delete(kernel);
}

function version(file: string) {
  const s = lstatSync(file, { bigint: true });
  if (!s.isFile()) throw new Error("Expected a regular Markdown file.");
  return [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join("/");
}

function prepare({ file, path }: File, stamp: string, content: string) {
  const data = readFrontmatter(content);
  const access = accessFromMetadata(content, data);
  const title = noteTitle(content, path);
  const entry = Object.freeze({
    file, path, stamp, content, access, title, data: Object.freeze(data ?? {}),
    folded: fold(content), foldedTitle: fold(title),
    tasks: Object.freeze(parseTasks(content).map(task => Object.freeze(task)))
  });
  valid.add(entry);
  return entry;
}

async function load(vault: VaultConfig, item: File, stamp: string) {
  const file = resolveMarkdownPath(vault.path, item.path);
  if (file !== item.file) throw new Error("Non-canonical Markdown path.");
  const content = await readFile(file, "utf8");
  if (version(file) !== stamp) throw new Error("Note changed during scan. Retry the read.");
  return prepare(item, stamp, content);
}

/** Enumerate every time, so new, removed and ignored paths cannot survive in a snapshot.
 * Recheck versions even for warm reads. Watcher delivery never gates access changes. */
async function scan(kernel: LifeMentor, vault: VaultConfig, includeRestricted: boolean) {
  const store = stores.get(kernel);
  const previous = store?.get(vault.path);
  const cache = previous instanceof Map ? previous : undefined;
  const files = await vaultNotes(vault);
  const rows = new Array<IndexedNote>(files.length);
  const pending: Array<() => Promise<void>> = [];
  for (const [i, item] of files.entries()) {
    const stamp = version(item.file);
    const hit = cache?.get(item.file);
    if (hit && valid.has(hit) && hit.file === item.file && hit.path === item.path && hit.stamp === stamp) rows[i] = hit;
    else {
      pending.push(() => load(vault, item, stamp).then(row => { rows[i] = row; }));
      if (pending.length === 32) { await Promise.all(pending.map(read => read())); pending.length = 0; }
    }
  }
  await Promise.all(pending.map(read => read()));
  const next: Cache = new Map();
  let chars = 0;
  const visible = rows.filter(row => {
    if (row.access === "none") return false;
    if (row.access === "restricted") return includeRestricted;
    if (store && next.size < 25000 && chars + row.content.length <= 32 * 1024 * 1024) {
      chars += row.content.length;
      next.set(row.file, row);
    }
    return true;
  });
  store?.set(vault.path, next);
  return visible;
}

// Parallel and sequential sections of a single agenda share one read. Never cross requests or grants.
type Snapshot = { kernel: LifeMentor; vault: string; result?: ReturnType<typeof scan> };
const reading = new AsyncLocalStorage<Snapshot>();

export function withInventory<T>(kernel: LifeMentor, vault: string, work: () => Promise<T>) {
  return reading.run({ kernel, vault }, work);
}

export function inventory(kernel: LifeMentor, vault: VaultConfig, includeRestricted = false) {
  const scope = reading.getStore();
  if (!includeRestricted && scope?.kernel === kernel && scope.vault === vault.id) {
    return scope.result ??= scan(kernel, vault, false);
  }
  return scan(kernel, vault, includeRestricted);
}
