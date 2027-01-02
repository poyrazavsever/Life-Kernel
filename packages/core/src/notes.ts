import { lstatSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { basename, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { frontmatterBlock, readFrontmatter } from "./frontmatter.js";

export type AiAccess = "context" | "restricted" | "none";
const AI_ACCESS = ["context", "restricted", "none"];

/** A note's ai_access. An unrecognized value counts as restricted, so a typo never widens access. */
export function aiAccessFor(content: string): AiAccess | null {
  return accessFromMetadata(content, readFrontmatter(content));
}

export function accessFromMetadata(content: string, data: ReturnType<typeof readFrontmatter>): AiAccess | null {
  if (data) {
    const value = data.ai_access;
    if (value === undefined || value === null || value === "") return null;
    return AI_ACCESS.includes(String(value)) ? value as AiAccess : "restricted";
  }
  // Frontmatter that is not valid YAML still honors a recognizable ai_access line.
  const match = frontmatterBlock(content).match(/^ai_access:\s*["']?([A-Za-z]+)["']?\s*(?:#.*)?$/m);
  if (!match) return null;
  return AI_ACCESS.includes(match[1]!) ? match[1] as AiAccess : "restricted";
}

export function noteTitle(content: string, path: string): string {
  return content.match(/^#\s+(.+?)\s*#*\s*$/m)?.[1] ?? basename(path, extname(path));
}

export function isInside(root: string, candidate: string): boolean {
  const resolvedRoot = resolve(root);
  const resolvedCandidate = resolve(candidate);
  return resolvedCandidate === resolvedRoot || resolvedCandidate.startsWith(`${resolvedRoot}${sep}`);
}

export function resolveMarkdownPath(root: string, relativePath: string): string {
  if (isAbsolute(relativePath)) throw new Error("Absolute note paths are not allowed.");
  const candidate = resolve(root, relativePath);
  if (!isInside(root, candidate)) throw new Error("Path escapes the configured vault root.");
  if (extname(candidate).toLowerCase() !== ".md") throw new Error("Only Markdown notes are allowed.");
  // The owner chooses the root; no descendant may redirect an agent through a symlink or junction.
  let current = resolve(root);
  for (const part of relative(current, candidate).split(sep)) {
    current = join(current, part);
    try {
      if (lstatSync(current).isSymbolicLink()) throw new Error("Symbolic links and junctions are not allowed in note paths.");
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") break;
      throw error;
    }
  }
  return candidate;
}

export async function markdownFiles(root: string): Promise<string[]> {
  const output: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) output.push(full);
    }
  };
  await walk(root);
  return output;
}

/** Markdown notes in a vault, minus its ignored folders, with vault-relative paths. */
export async function vaultNotes(vault: { path: string; ignore?: string[] | undefined }): Promise<Array<{ file: string; path: string }>> {
  const ignored = (vault.ignore ?? ["_templates"]).map((folder) => `${folder.replace(/^\/+|\/+$/g, "")}/`);
  return (await markdownFiles(vault.path))
    .map((file) => ({ file, path: relative(vault.path, file).replaceAll("\\", "/") }))
    .filter(({ path }) => !ignored.some((prefix) => path.startsWith(prefix)));
}
