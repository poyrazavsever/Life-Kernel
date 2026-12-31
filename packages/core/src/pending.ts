import { createHash } from "node:crypto";
import { readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { withFileLock } from "./files.js";
import { readFrontmatter } from "./frontmatter.js";
import type { LifeMentor, WriteContext, WriteRequest } from "./index.js";
import { readSection } from "./sections.js";

/** A write from an older version, which kept important ones on a list until the owner accepted them. */
interface Waiting { request: WriteRequest; path: string; context: WriteContext; base: string; approved?: true }

const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
function touched(request: WriteRequest, content: string): string {
  if (request.operation === "update_section") return hash(`section:${readSection(content, request.section!) ?? ""}`);
  if (request.operation === "set_frontmatter") {
    const data = readFrontmatter(content) ?? {};
    return hash(JSON.stringify(Object.keys(request.fields!).sort().map((key) => [key, data[key] ?? null])));
  }
  return "";
}

/**
 * The companion writes without asking now, so what still waits from before is written once, oldest first, and can be
 * undone like any change. One whose place in the note changed since is left out. The list stays beside it as
 * `pending.applied.json`. Returns the paths written.
 */
export async function applyWaiting(kernel: LifeMentor): Promise<string[]> {
  const { stateDir } = kernel.config, file = join(stateDir, "agent", "pending.json");
  return withFileLock(join(stateDir, "locks", "pending.lock"), "The waiting list is busy; try again.", async () => {
    let waiting: Waiting[];
    try { waiting = (JSON.parse(await readFile(file, "utf8")) as { waiting: Waiting[] }).waiting; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    const written: string[] = [];
    for (const { request, path, context, base, approved } of waiting) {
      try {
        let fitted = request;
        if (!approved && request.operation !== "create") {
          const { content, sha256 } = await kernel.ownerRead(request.vaultId, path);
          if (touched(request, content) !== base) continue;
          fitted = { ...request, expectedSha256: sha256 };
        }
        await kernel.applyWrite({ ...fitted, approved: true }, context);
        written.push(path);
      } catch (error) { process.stderr.write(`A waiting change to ${path} was left out: ${error instanceof Error ? error.message : String(error)}\n`); }
    }
    await rename(file, join(stateDir, "agent", "pending.applied.json"));
    return written;
  });
}
