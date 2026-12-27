import { execFile } from "node:child_process";

export interface Step { ok: boolean; out: string }
export type Exec = (file: string, args: string[], cwd: string) => Promise<Step>;
export const exec: Exec = (file, args, cwd) => new Promise((done) => {
  // npm is a .cmd on Windows, which only a shell can start. The arguments are all fixed words.
  execFile(file, args, { cwd, timeout: 15 * 60_000, windowsHide: true, maxBuffer: 32 * 1024 * 1024, shell: process.platform === "win32" && file === "npm", env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } }, (error, out, err) => done({ ok: !error, out: `${out}${error ? err || error.message : ""}`.trim() }));
});

/** How far a checkout is behind the branch it follows. Null when it is not a Git checkout that follows one. */
export async function updatesFor(repo: string, run: Exec = exec): Promise<{ behind: number; ahead: number; dirty: boolean } | null> {
  if (!(await run("git", ["fetch", "--quiet"], repo)).ok) return null;
  const counted = await run("git", ["rev-list", "--left-right", "--count", "HEAD...@{upstream}"], repo);
  const [ahead, behind] = counted.out.split(/\s+/).map(Number);
  if (!counted.ok || ahead === undefined || behind === undefined || Number.isNaN(behind)) return null;
  const status = await run("git", ["status", "--porcelain", "--untracked-files=no"], repo);
  return { behind, ahead, dirty: status.out !== "" };
}

export interface UpdateResult { updated: boolean; from: string; to: string; rolledBack?: string }

/**
 * Bring the checkout up to date, build it, and hand over to it. If the new version cannot be built or does not answer,
 * the old one is put back. Changes made to the program itself are never overwritten; notes and settings are not touched.
 */
export async function update(repo: string, start: () => Promise<boolean>, say: (line: string) => void, run: Exec = exec): Promise<UpdateResult> {
  const state = await updatesFor(repo, run);
  if (!state) throw new Error("Could not check for updates. This needs an internet connection and an install made with git clone; with Docker, run docker compose pull and docker compose up -d.");
  if (state.dirty || state.ahead > 0) throw new Error("The program's own files were changed here, so it was not updated. Commit and merge by hand, or undo the changes.");
  const from = (await run("git", ["rev-parse", "HEAD"], repo)).out;
  if (state.behind === 0) return { updated: false, from, to: from };
  const build = async () => {
    for (const args of [["ci", "--no-audit", "--no-fund"], ["run", "build"]]) {
      const step = await run("npm", args, repo);
      if (!step.ok) return `npm ${args[0]} failed: ${step.out.split("\n").slice(-5).join("\n")}`;
    }
    return null;
  };
  say(`${state.behind} new ${state.behind === 1 ? "change" : "changes"}. Building...`);
  const merged = await run("git", ["merge", "--quiet", "--ff-only", "@{upstream}"], repo);
  if (!merged.ok) throw new Error(`Nothing was changed: ${merged.out}`);
  const to = (await run("git", ["rev-parse", "HEAD"], repo)).out;
  const failed = await build() ?? (await start() ? null : "the new version did not answer");
  if (!failed) return { updated: true, from, to };
  say("The new version does not work here. Putting the old one back...");
  const back = await run("git", ["reset", "--quiet", "--keep", from], repo);
  const rebuilt = back.ok ? await build() : back.out;
  if (rebuilt) throw new Error(`The update failed (${failed}), and the old version could not be put back: ${rebuilt}`);
  await start();
  return { updated: false, from, to: from, rolledBack: failed };
}
