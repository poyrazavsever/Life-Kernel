import { execFile } from "node:child_process";
import { BackupError } from "@life-mentor/core";

export type Gh = (args: string[]) => Promise<{ ok: boolean; out: string; err: string }>;
/** The owner's own GitHub CLI, used once to make the repository and hand it the key. The server never uses it. */
export const gh: Gh = (args) => new Promise((done) => {
  execFile("gh", args, { timeout: 60_000, windowsHide: true, env: { ...process.env, GH_PROMPT_DISABLED: "1" } }, (error, out, err) => done({ ok: !error, out: out.trim(), err: (err || error?.message || "").trim() }));
});

export const ghReady = async (run: Gh = gh) => (await run(["auth", "status", "--hostname", "github.com"])).ok;

export async function defaultRepo(vaultId: string, run: Gh = gh): Promise<string> {
  const { ok, out, err } = await run(["api", "user", "--jq", ".login"]);
  if (!ok || !out) throw new BackupError("failed", `GitHub did not answer: ${err}`);
  return `${out}/life-mentor-${vaultId}`;
}

/** Make the private repository when it is not there. One that others can read is refused, never changed. */
export async function ensureRepo(name: string, create: boolean, run: Gh = gh): Promise<"found" | "created"> {
  const seen = await run(["repo", "view", name, "--json", "visibility", "--jq", ".visibility"]);
  if (seen.ok) {
    if (seen.out.toUpperCase() === "PUBLIC") throw new BackupError("public", `${name} is public: anyone could read your notes. Make it private on GitHub, or name another repository.`);
    return "found";
  }
  if (!/could not resolve to a repository/i.test(seen.err)) throw new BackupError("failed", `GitHub did not answer: ${seen.err}`);
  if (!create) throw new BackupError("invalid", `There is no repository ${name}, or this GitHub account cannot see it.`);
  const made = await run(["repo", "create", name, "--private", "--description", "Life Mentor Agent backup"]);
  if (!made.ok) throw new BackupError("failed", `The repository could not be made: ${made.err}`);
  return "created";
}

/** Let the server's key write to this one repository and nothing else. */
export async function addDeployKey(name: string, publicKey: string, run: Gh = gh): Promise<void> {
  const body = publicKey.split(" ").slice(0, 2).join(" ");
  const listed = await run(["api", `repos/${name}/keys`, "--paginate", "--jq", ".[] | select(.read_only == false) | .key"]);
  if (listed.ok && listed.out.split("\n").includes(body)) return;
  const added = await run(["api", `repos/${name}/keys`, "--method", "POST", "-f", "title=Life Mentor Agent", "-f", `key=${body}`, "-F", "read_only=false", "--silent"]);
  if (!added.ok) throw new BackupError("denied", `The key could not be added to ${name}: ${added.err}`);
}
