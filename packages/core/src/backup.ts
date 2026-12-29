import { execFile } from "node:child_process";
import { appendFile, mkdir, mkdtemp, readdir, readFile, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { replaceFile, withFileLock } from "./files.js";
import { IDENTITY } from "./history.js";
import type { LifeMentor, LifeMentorConfig, VaultConfig } from "./index.js";
import { vaultMetaDir } from "./legacy.js";
import { sendNotice } from "./nudges.js";

/*
 * A copy of a vault in a Git repository of the owner's. The server commits and pushes; agents never get Git. It pushes
 * with a key that opens only that repository, never with force, and stops to ask when the copy has changes of its own.
 */

export type BackupProblemCode = "diverged" | "unrelated" | "denied" | "public" | "too_large" | "offline" | "busy" | "failed";
export interface BackupProblem {
  code: BackupProblemCode;
  since: string;
  message: string;
  /** Set for `diverged`: the copy's commit, how many commits only it has, and the notes both sides changed. */
  commit?: string;
  commits?: number;
  conflicts?: string[];
  notified?: true;
}
export interface BackupLink { remote: string; connectedAt: string; pushedAt?: string; pushedCommit?: string; checkedAt?: string; problem?: BackupProblem }
export type BackupView = { vaultId: string; connected: false } | ({ vaultId: string; connected: true } & BackupLink);
export class BackupError extends Error { constructor(readonly code: BackupProblemCode | "not_connected" | "changed" | "invalid", message: string) { super(message); } }

const BRANCH = "main";
const REF = "refs/life-mentor/backup";
export const BACKUP_SETTINGS = "settings.json";
/** Problems that go away by themselves are announced only when they last. */
const PATIENCE_MS = 24 * 60 * 60_000;
const EVERY_MS = 5 * 60_000;
/** Kept out of the copy: editor state, half-written files, and files that hold secrets. */
const EXCLUDE = ["# life-mentor", ".obsidian/workspace*.json", ".DS_Store", "Thumbs.db", ".*.tmp", ".env", ".env.*"];

export interface Remote { url: string; kind: "ssh" | "https" | "file"; host?: string; github?: string }

/** Where a copy goes: `owner/name` on GitHub, an SSH or https address, or an absolute folder path (a disk or a NAS). */
export function parseRemote(input: string): Remote {
  const value = input.trim();
  const invalid = (message: string) => new BackupError("invalid", message);
  if (/[\s\p{Cc}]/u.test(value) && !isAbsolute(value)) throw invalid("The address of a repository has no spaces.");
  const name = String.raw`([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/([A-Za-z0-9._-]{1,100}?)(?:\.git)?/?`;
  const github = new RegExp(`^(?:https://github\\.com/|git@github\\.com:|ssh://git@github\\.com/)?${name}$`).exec(value);
  if (github && !isAbsolute(value)) {
    if (github[2] === "." || github[2] === "..") throw invalid(`${value} is not a repository.`);
    return { url: `git@github.com:${github[1]}/${github[2]}.git`, kind: "ssh", host: "github.com", github: `${github[1]}/${github[2]}` };
  }
  if (isAbsolute(value)) return { url: resolve(value), kind: "file" };
  const scp = /^[A-Za-z0-9._][A-Za-z0-9._-]*@([A-Za-z0-9][A-Za-z0-9.-]*):(?!-)[^\s]+$/.exec(value);
  if (scp) return { url: value, kind: "ssh", host: scp[1]! };
  const url = URL.parse(value);
  if (url?.protocol === "ssh:" && /^[A-Za-z0-9]/.test(url.hostname) && !url.password && !url.username.startsWith("-")) return { url: value, kind: "ssh", host: url.hostname };
  if (url?.protocol === "https:") {
    if (url.username || url.password) throw invalid("Leave the password or token out of the address; it would be stored in plain text.");
    return { url: value, kind: "https", host: url.hostname };
  }
  throw invalid("Name a repository as owner/name on GitHub, an SSH or https address, or the absolute path of a folder.");
}

interface Ran { code: number; out: string; err: string }
function run(file: string, args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv; timeout?: number } = {}): Promise<Ran> {
  return new Promise((done) => {
    execFile(file, args, { cwd: options.cwd, env: { ...process.env, LC_ALL: "C", ...options.env }, timeout: options.timeout ?? 60_000, windowsHide: true, maxBuffer: 32 * 1024 * 1024 }, (error, out, err) => {
      const code = error ? (error as { code?: number | string }).code : 0;
      done({ code: typeof code === "number" ? code : 1, out, err: err || (error && !out ? error.message : "") });
    });
  });
}
const quoted = (path: string) => `'${path.replaceAll("\\", "/").replaceAll("'", "'\\''")}'`;

/** Git may only use the transports a remote can name, asks nothing, and reads nothing from the owner's SSH setup. */
function remoteEnv(remote: Remote, folder: string): NodeJS.ProcessEnv {
  const base = { GIT_TERMINAL_PROMPT: "0", GIT_ALLOW_PROTOCOL: remote.kind };
  if (remote.kind !== "ssh") return base;
  const hosts = `UserKnownHostsFile="${join(folder, "known_hosts").replaceAll("\\", "/")}"`;
  return { ...base, GIT_SSH_COMMAND: `ssh -F none -i ${quoted(join(folder, "key"))} -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes -o ConnectTimeout=15 -o StrictHostKeyChecking=${remote.host === "github.com" ? "yes" : "accept-new"} -o ${quoted(hosts)}` };
}

function explain(err: string): { code: BackupProblemCode; message: string } {
  const line = err.split("\n").map((part) => part.trim()).filter((part) => part && !/^(hint:|To |warning:)/i.test(part));
  const message = (line.find((part) => /^(fatal|error|ERROR|remote: error|ssh:|git@)/.test(part)) ?? line[0] ?? "Git failed.").slice(0, 300);
  if (/could not resolve|timed out|connection (refused|reset|closed)|unreachable|network is down|no route to host/i.test(err)) return { code: "offline", message };
  if (/GH001|file size limit|exceeds .*limit|too large/i.test(err)) return { code: "too_large", message };
  if (/permission .*denied|publickey|access denied|\b40[13]\b|repository not found|does not appear to be a git repository|key you are authenticating with|read.?only|could not read username|authentication failed|host key verification/i.test(err)) return { code: "denied", message };
  return { code: "failed", message };
}

const GitHubMeta = "https://api.github.com/meta";

/** The folder that holds a vault's backup key, and the key's public half; made when it is not there yet. */
async function ensureKey(folder: string, remote: Remote, fetcher: typeof fetch): Promise<string | undefined> {
  if (remote.kind !== "ssh") return undefined;
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const key = join(folder, "key");
  if (!await stat(key).catch(() => null)) {
    const made = await run("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-C", "life-mentor-backup", "-f", key]);
    if (made.code !== 0) throw new BackupError("failed", `ssh-keygen failed: ${made.err.trim().split("\n")[0] || "is OpenSSH installed?"}`);
  }
  if (remote.host === "github.com") {
    // GitHub publishes its host keys over https, so the first connection is already checked.
    const answer = await fetcher(GitHubMeta, { headers: { accept: "application/vnd.github+json", "user-agent": "life-mentor" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const keys = answer?.ok ? (await answer.json() as { ssh_keys?: unknown }).ssh_keys : undefined;
    const lines = Array.isArray(keys) ? keys.filter((line): line is string => typeof line === "string" && /^[a-z0-9@.-]+ [A-Za-z0-9+/=]+$/.test(line)) : [];
    if (lines.length > 0) await writeFile(join(folder, "known_hosts"), lines.map((line) => `github.com ${line}\n`).join(""), "utf8");
    else if (!await stat(join(folder, "known_hosts")).catch(() => null)) throw new BackupError("offline", "GitHub's keys could not be read from api.github.com. Check the internet connection and try again.");
  }
  return (await readFile(`${key}.pub`, "utf8")).trim();
}

/** Whether anyone can read a GitHub repository. Unknown (offline, rate limit) counts as no. */
async function isPublic(remote: Remote, fetcher: typeof fetch): Promise<boolean> {
  if (!remote.github) return false;
  const answer = await fetcher(`https://api.github.com/repos/${remote.github}`, { headers: { accept: "application/vnd.github+json", "user-agent": "life-mentor" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  return answer?.ok === true && (await answer.json().catch(() => ({})) as { private?: boolean }).private === false;
}

/** The commit a remote's branch is at, or null when it has none yet. */
async function remoteHead(remote: Remote, folder: string): Promise<{ head: string | null; empty: boolean }> {
  const asked = await run("git", ["ls-remote", "--", remote.url], { env: remoteEnv(remote, folder) });
  if (asked.code !== 0) { const { code, message } = explain(asked.err); throw new BackupError(code, message); }
  const refs = asked.out.split("\n").filter(Boolean).map((line) => line.split("\t"));
  return { head: refs.find(([, name]) => name === `refs/heads/${BRANCH}`)?.[0] ?? null, empty: refs.length === 0 };
}

const keyFolder = (stateDir: string, vaultId: string) => join(stateDir, "backup", vaultId);

/** The public half of the key for a vault's copy, for the owner to give to the repository. Undefined when none is needed. */
export async function backupKey(stateDir: string, vaultId: string, address: string, fetcher: typeof fetch = globalThis.fetch): Promise<string | undefined> {
  await mkdir(stateDir, { recursive: true });
  return ensureKey(keyFolder(stateDir, vaultId), parseRemote(address), fetcher);
}

export interface BackupOptions { fetch?: typeof fetch; now?: () => Date; notify?: (title: string, body: string) => Promise<unknown> }

export class Backups {
  private readonly file: string;
  private readonly fetch: typeof fetch;
  private readonly now: () => Date;
  private readonly notify: (title: string, body: string) => Promise<unknown>;
  private timer?: NodeJS.Timeout;

  constructor(private readonly kernel: LifeMentor, options: BackupOptions = {}) {
    this.file = join(kernel.config.stateDir, "backup.json");
    this.fetch = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? (() => new Date());
    this.notify = options.notify ?? ((title, body) => sendNotice(kernel, title, body));
  }

  private vault(id: string): VaultConfig {
    const vault = this.kernel.config.vaults.find((candidate) => candidate.id === id);
    if (!vault) throw new BackupError("invalid", `Unknown vault: ${id}`);
    return vault;
  }
  private async load(): Promise<Record<string, BackupLink>> {
    try { return JSON.parse(await readFile(this.file, "utf8")) as Record<string, BackupLink>; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw error;
    }
  }
  private lock<T>(name: string, busy: string, work: () => Promise<T>, timeoutMs?: number): Promise<T> {
    return withFileLock(join(this.kernel.config.stateDir, "locks", `${name}.lock`), busy, work, timeoutMs === undefined ? {} : { timeoutMs });
  }
  private store(vaultId: string, link: BackupLink | null): Promise<void> {
    return this.lock("backup", "Another change to the backup settings is running; try again.", async () => {
      const all = await this.load();
      if (link) all[vaultId] = link; else delete all[vaultId];
      await replaceFile(this.file, `${JSON.stringify(all, null, 2)}\n`);
    });
  }
  /** One backup at a time per vault, whichever process runs it. */
  private alone<T>(vaultId: string, work: () => Promise<T>): Promise<T> {
    return this.lock(`backup-${vaultId}`, "A backup is running; try again in a moment.", work);
  }
  private async audit(event: string, detail: Record<string, unknown>): Promise<void> {
    await appendFile(join(this.kernel.config.stateDir, "audit.jsonl"), `${JSON.stringify({ event, ...detail, at: this.now().toISOString() })}\n`, "utf8");
  }
  private async git(vault: VaultConfig, args: string[], env?: NodeJS.ProcessEnv, timeout?: number): Promise<Ran> {
    return run("git", ["-C", vault.path, ...args], { ...(env ? { env } : {}), ...(timeout ? { timeout } : {}) });
  }
  private async must(vault: VaultConfig, args: string[]): Promise<string> {
    const ran = await this.git(vault, args);
    if (ran.code !== 0) throw new BackupError("failed", `git ${args.find((arg) => !arg.startsWith("-") && !arg.includes("="))}: ${explain(ran.err).message}`);
    return ran.out;
  }

  async status(vaultId: string): Promise<BackupView> {
    this.vault(vaultId);
    const link = (await this.load())[vaultId];
    return link ? { vaultId, connected: true, ...link } : { vaultId, connected: false };
  }

  /** Start keeping a copy. The repository must be empty, or hold an earlier state of this same vault. */
  async connect(vaultId: string, address: string): Promise<BackupView> {
    const vault = this.vault(vaultId);
    if (vault.mode !== "read-write") throw new BackupError("invalid", `Vault ${vaultId} is read-only.`);
    const remote = parseRemote(address);
    await backupKey(this.kernel.config.stateDir, vaultId, address, this.fetch);
    if (await isPublic(remote, this.fetch)) throw new BackupError("public", `${remote.github} is public: anyone could read your notes. Make it private on GitHub, then try again.`);
    const folder = keyFolder(this.kernel.config.stateDir, vaultId);
    await this.alone(vaultId, async () => {
      await this.ready(vault, true);
      // A folder on a disk or a NAS becomes a repository when there is nothing in it.
      if (remote.kind === "file" && ((await readdir(remote.url).catch(() => [])).length === 0)) {
        const made = await run("git", ["init", "--quiet", "--bare", "-b", BRANCH, "--", remote.url]);
        if (made.code !== 0) throw new BackupError("failed", explain(made.err).message);
      }
      const { head, empty } = await remoteHead(remote, folder);
      if (!empty) {
        if (head) await this.fetchCopy(vault, remote);
        if (!head || (await this.git(vault, ["merge-base", "HEAD", REF])).code !== 0) throw new BackupError("unrelated", "That repository already holds something else. Use an empty one, or bring the vault back from it with: life-mentor backup restore");
      }
      await this.store(vaultId, { remote: remote.url, connectedAt: this.now().toISOString() });
      await this.audit("backup_connected", { vaultId });
    });
    return this.sync(vaultId, { force: true });
  }

  /** Stop keeping a copy and forget the key. The repository itself is left alone. */
  async disconnect(vaultId: string): Promise<boolean> {
    return this.alone(vaultId, async () => {
      if (!(await this.load())[vaultId]) return false;
      await this.store(vaultId, null);
      await rm(keyFolder(this.kernel.config.stateDir, vaultId), { recursive: true, force: true });
      await this.audit("backup_disconnected", { vaultId });
      return true;
    });
  }

  /** Check that the vault is a repository of its own, with nothing half done in it. */
  private async ready(vault: VaultConfig, create = false): Promise<void> {
    const prefix = await this.git(vault, ["rev-parse", "--show-prefix"]);
    if (prefix.code !== 0) {
      if (!create || !/not a git repository/i.test(prefix.err)) throw new BackupError("failed", explain(prefix.err).message);
      await this.must(vault, ["init", "--quiet", "-b", BRANCH]);
    } else if (prefix.out.trim() !== "") throw new BackupError("invalid", `The vault ${vault.id} is a folder inside a larger Git repository, so a copy would take more than your notes. Give the vault a repository of its own.`);
    const gitDir = resolve(vault.path, (await this.must(vault, ["rev-parse", "--git-dir"])).trim());
    for (const name of ["MERGE_HEAD", "rebase-merge", "rebase-apply", "CHERRY_PICK_HEAD"]) {
      if (await stat(join(gitDir, name)).catch(() => null)) throw new BackupError("busy", "A Git merge or rebase is half done in the vault. Finish or abort it; the backup then goes on.");
    }
    // Git for Windows would otherwise change line endings when it brings changes in, and with them every note's hash.
    await this.must(vault, ["config", "core.autocrlf", "false"]);
    const exclude = join(gitDir, "info", "exclude");
    const before = await readFile(exclude, "utf8").catch(() => "");
    if (!before.includes(EXCLUDE[0]!)) {
      await mkdir(dirname(exclude), { recursive: true });
      await writeFile(exclude, `${before}${before && !before.endsWith("\n") ? "\n" : ""}${EXCLUDE.join("\n")}\n`, "utf8");
    }
  }

  /** Commit what changed outside Life Mentor Agent (an editor, for example), and the settings a new machine needs. Needs the vault's lock. */
  private async commitRest(vault: VaultConfig): Promise<string> {
    const settings = join(vault.path, vaultMetaDir(vault.path), BACKUP_SETTINGS), content = settingsFor(this.kernel.config, vault);
    if (await readFile(settings, "utf8").catch(() => null) !== content) {
      await mkdir(dirname(settings), { recursive: true });
      await replaceFile(settings, content);
    }
    await this.must(vault, ["add", "--all", "--", "."]);
    const staged = await this.git(vault, ["diff", "--cached", "--quiet"]);
    if (staged.code !== 0) await this.must(vault, [...IDENTITY, "commit", "--quiet", "-m", "life-mentor: keep changes made outside Life Mentor Agent"]);
    return (await this.must(vault, ["rev-parse", "HEAD"])).trim();
  }

  private async fetchCopy(vault: VaultConfig, remote: Remote): Promise<string> {
    const got = await this.git(vault, ["fetch", "--quiet", "--no-tags", "--no-write-fetch-head", "--", remote.url, `+refs/heads/${BRANCH}:${REF}`], remoteEnv(remote, keyFolder(this.kernel.config.stateDir, vault.id)), 5 * 60_000);
    if (got.code !== 0) { const { code, message } = explain(got.err); throw new BackupError(code, message); }
    return (await this.must(vault, ["rev-parse", REF])).trim();
  }

  /** What only the copy has, once a push was refused because of it. */
  private async compare(vault: VaultConfig, commit: string): Promise<Omit<BackupProblem, "since">> {
    if ((await this.git(vault, ["merge-base", "HEAD", REF])).code !== 0) return { code: "unrelated", commit, message: "The repository now holds something else. Nothing was overwritten." };
    const commits = Number((await this.must(vault, ["rev-list", "--count", `HEAD..${REF}`])).trim());
    // Tells which notes would conflict without touching any file (Git 2.38 and newer; older ones cannot say).
    const tried = await this.git(vault, ["merge-tree", "--write-tree", "--name-only", "--no-messages", "-z", "HEAD", REF]);
    const conflicts = tried.code === 1 && /^[a-f0-9]{40,64}\0/.test(tried.out) ? [...new Set(tried.out.split("\0").slice(1).filter(Boolean))].slice(0, 50) : [];
    return { code: "diverged", commit, commits, conflicts, message: "The copy has changes that are not here. Nothing was overwritten." };
  }

  /** Commit, and push when there is something new. Problems are kept with the backup, so the owner sees them later too. */
  async sync(vaultId: string, options: { force?: boolean } = {}): Promise<BackupView> {
    const vault = this.vault(vaultId);
    await this.alone(vaultId, async () => {
      const link = (await this.load())[vaultId];
      if (!link) throw new BackupError("not_connected", "This vault has no backup yet.");
      const remote = parseRemote(link.remote), at = this.now().toISOString();
      let problem: Omit<BackupProblem, "since"> | undefined;
      try {
        await this.ready(vault);
        const commit = await this.kernel.withVaultLock(vaultId, () => this.commitRest(vault));
        const daily = !link.checkedAt || this.now().getTime() - Date.parse(link.checkedAt) > PATIENCE_MS;
        if (!options.force && !daily && !link.problem && link.pushedCommit === commit) return;
        if ((daily || options.force || link.problem?.code === "public") && await isPublic(remote, this.fetch)) problem = { code: "public", message: "The repository is public now, so nothing more is sent. Make it private again on GitHub." };
        else {
          const pushed = await this.git(vault, ["push", "--quiet", "--no-verify", "--", remote.url, `${commit}:refs/heads/${BRANCH}`], remoteEnv(remote, keyFolder(this.kernel.config.stateDir, vaultId)), 10 * 60_000);
          if (pushed.code === 0) Object.assign(link, { pushedAt: at, pushedCommit: commit, checkedAt: at });
          else if (/\[rejected\]|non-fast-forward|fetch first/.test(pushed.err)) problem = await this.compare(vault, await this.fetchCopy(vault, remote));
          else problem = explain(pushed.err);
        }
      } catch (error) {
        problem = { code: error instanceof BackupError && !["not_connected", "changed", "invalid"].includes(error.code) ? error.code as BackupProblemCode : "failed", message: error instanceof Error ? error.message : String(error) };
      }
      const before = link.problem;
      if (problem) link.problem = { ...problem, since: before?.code === problem.code ? before.since : at, ...(before?.code === problem.code && before.notified ? { notified: true as const } : {}) };
      else delete link.problem;
      if (link.problem && !link.problem.notified && !options.force && (!["offline", "busy", "failed"].includes(link.problem.code) || this.now().getTime() - Date.parse(link.problem.since) > PATIENCE_MS)) {
        const turkish = this.kernel.config.notifications?.locale === "tr";
        await this.notify(turkish ? "Yedek durdu" : "The backup has stopped", turkish ? "Notların bu makinede güvende, ama kopyası güncellenmiyor. Kütüphanede Bağlantılar'a bak." : "Your notes are safe on this machine, but the copy is not being updated. See Connections in the library.").catch(() => undefined);
        link.problem.notified = true;
      }
      if (before?.code !== link.problem?.code && link.problem) await this.audit("backup_stopped", { vaultId, code: link.problem.code });
      await this.store(vaultId, link);
    });
    return this.status(vaultId);
  }

  /**
   * Bring the copy's own changes in, after the owner chose. Notes changed on one side only come together by themselves;
   * where both sides changed the same lines, `keep` decides. A note that one side removed and the other changed stays.
   * Both sides remain in the history, so nothing is lost either way. `commit` is what the owner was shown.
   */
  async resolve(vaultId: string, keep: "here" | "backup", commit?: string): Promise<BackupView> {
    const vault = this.vault(vaultId);
    await this.alone(vaultId, async () => {
      const link = (await this.load())[vaultId];
      if (!link) throw new BackupError("not_connected", "This vault has no backup yet.");
      await this.ready(vault);
      const found = await this.fetchCopy(vault, parseRemote(link.remote));
      const now = await this.kernel.withVaultLock(vaultId, async () => {
        await this.commitRest(vault);
        const problem = await this.compare(vault, found);
        if (problem.code === "unrelated") throw new BackupError("unrelated", problem.message);
        if (commit !== undefined && commit !== found) return problem;
        const side = keep === "here" ? "ours" : "theirs";
        const merged = await this.git(vault, [...IDENTITY, "merge", "--quiet", "--no-edit", "--no-verify", "-X", side, "-m", "life-mentor: bring in the changes from the backup", REF]);
        if (merged.code !== 0) await this.settle(vault, side, merged.err || merged.out);
        await this.audit("backup_merged", { vaultId, keep, from: found });
        return null;
      });
      if (now) {
        await this.store(vaultId, { ...link, problem: { ...now, since: link.problem?.since ?? this.now().toISOString() } });
        throw new BackupError("changed", "The copy changed again in the meantime. Look at it once more.");
      }
    });
    return this.sync(vaultId, { force: true });
  }

  /** Finish a merge that `-X` could not: a note removed on one side and changed on the other, or two different files. */
  private async settle(vault: VaultConfig, side: "ours" | "theirs", reason: string): Promise<void> {
    const listed = await this.must(vault, ["ls-files", "--unmerged", "-z"]);
    const stages = new Map<string, Set<string>>();
    for (const entry of listed.split("\0").filter(Boolean)) {
      const [facts, path] = entry.split("\t") as [string, string];
      stages.set(path, (stages.get(path) ?? new Set()).add(facts.split(" ")[2]!));
    }
    try {
      if (stages.size === 0) throw new BackupError("busy", `The changes could not be brought in: ${explain(reason).message}`);
      for (const [path, has] of stages) {
        const wanted = has.has("2") && has.has("3") ? side : has.has("2") ? "ours" : "theirs";
        if (has.has("2") || has.has("3")) await this.must(vault, ["checkout", `--${wanted}`, "--", path]);
        await this.must(vault, ["add", "--all", "--", path]);
      }
      await this.must(vault, [...IDENTITY, "commit", "--quiet", "--no-verify", "--no-edit"]);
    } catch (error) {
      await this.git(vault, ["merge", "--abort"]);
      throw error;
    }
  }

  /** Back up every connected vault; one that fails does not stop the others. */
  async syncAll(): Promise<BackupView[]> {
    const ids = Object.keys(await this.load()).filter((id) => this.kernel.config.vaults.some((vault) => vault.id === id));
    const views = [];
    for (const id of ids) views.push(await this.sync(id));
    return views;
  }

  start(onError: (message: string) => void): void {
    const check = () => { this.syncAll().catch((error: unknown) => onError(error instanceof Error ? error.message : String(error))).finally(() => { this.timer = setTimeout(check, EVERY_MS); this.timer.unref(); }); };
    check();
  }
}

/** What a new machine needs besides the notes. No secrets, no paths of this machine, and no program to start. */
function settingsFor(config: LifeMentorConfig, vault: VaultConfig): string {
  const { path: _path, ...entry } = vault;
  const { command: _command, vaults: _vaults, ...agent } = config.agent ?? {};
  return `${JSON.stringify({ version: 1, timezone: config.timezone, vault: entry, ...(config.notifications ? { notifications: config.notifications } : {}), ...(config.agent ? { agent } : {}) }, null, 2)}\n`;
}

export interface RestoredSettings { timezone?: string; vault: Record<string, unknown> & { id: string }; notifications?: unknown; agent?: unknown }

/**
 * Bring a vault back from its copy into a new or empty folder. The folder is complete or not there at all. Returns the
 * settings the copy carried, or null for a copy made without them. They are checked like any config before use.
 */
export async function restoreBackup(options: { address: string; target: string; stateDir: string; vaultId?: string; fetch?: typeof fetch }): Promise<{ remote: Remote; commit: string; settings: RestoredSettings | null }> {
  const remote = parseRemote(options.address), target = resolve(options.target);
  const held = await readdir(target).catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return null; throw error; });
  if (held && held.length > 0) throw new BackupError("invalid", `${target} is not empty. Nothing was changed; name a new folder.`);
  const folder = keyFolder(options.stateDir, options.vaultId ?? "personal");
  await ensureKey(folder, remote, options.fetch ?? globalThis.fetch);
  const { head } = await remoteHead(remote, folder);
  if (!head) throw new BackupError("invalid", "That repository holds no backup.");
  await mkdir(dirname(target), { recursive: true });
  const work = await mkdtemp(join(dirname(target), `.${basename(target)}-`));
  try {
    const cloned = await run("git", ["clone", "--quiet", "--config", "core.autocrlf=false", "--no-tags", "--single-branch", "--branch", BRANCH, "--", remote.url, join(work, "vault")], { env: remoteEnv(remote, folder), timeout: 10 * 60_000 });
    if (cloned.code !== 0) { const { code, message } = explain(cloned.err); throw new BackupError(code, message); }
    const vault = join(work, "vault"), meta = join(vault, vaultMetaDir(vault));
    if (!await stat(join(meta, "vault.json")).catch(() => null)) throw new BackupError("invalid", "That repository is not a Life Mentor Agent vault.");
    await run("git", ["-C", vault, "remote", "remove", "origin"]);
    const text = await readFile(join(meta, BACKUP_SETTINGS), "utf8").catch(() => null);
    const settings = text === null ? null : JSON.parse(text) as RestoredSettings;
    if (settings && typeof settings.vault?.id !== "string") throw new BackupError("invalid", "The settings in the backup cannot be read.");
    // The key was made before the vault's name was known.
    if (settings && remote.kind === "ssh") {
      const own = keyFolder(options.stateDir, settings.vault.id);
      if (own !== folder && /^[a-z0-9][a-z0-9-_]*$/.test(settings.vault.id) && !await stat(own).catch(() => null)) await rename(folder, own);
    }
    if (held) await rmdir(target);
    await rename(vault, target);
    return { remote, commit: head, settings };
  } finally { await rm(work, { recursive: true, force: true }); }
}
