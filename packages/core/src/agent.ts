import { execFile } from "node:child_process";
import { z } from "zod";

/** The agent CLI that answers in the library room. It runs on the server with the owner's own sign-in. */
export const RUNNERS = ["claude", "codex"] as const;
export type Runner = (typeof RUNNERS)[number];
export const RUNNER_NAMES: Record<Runner, string> = { claude: "Claude Code", codex: "Codex" };

export const AgentSchema = z.strictObject({
  runner: z.enum(RUNNERS),
  /** The program to start, when it is not on the PATH under its usual name. */
  command: z.string().min(1).optional(),
  /** Passed to the CLI as it is; absent means the CLI's own default. */
  model: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:/[\]-]{0,99}$/).optional(),
  /** Answers and background runs allowed per day in the configured time zone. */
  dailyTurns: z.number().int().min(1).max(1000).default(80),
  /** When to tidy in the background each day; absent means never. */
  tidyTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "tidyTime must be HH:MM.").optional(),
  /** Vaults the agent in the room may use (default: only the one the companion lives in). */
  vaults: z.array(z.string()).min(1).optional()
});
export type AgentConfig = z.infer<typeof AgentSchema>;

const PASSED = ["PATH", "HOME", "USER", "LOGNAME", "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "APPDATA", "LOCALAPPDATA", "SYSTEMROOT", "SystemRoot", "COMSPEC", "PATHEXT", "TEMP", "TMP", "TMPDIR", "LANG", "LC_ALL", "TZ", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "CLAUDE_CONFIG_DIR", "CLAUDE_CODE_OAUTH_TOKEN", "CODEX_HOME", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "no_proxy", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"];

/**
 * The environment an agent CLI starts with: what it needs to run and find its own sign-in, and nothing else. The
 * server's tokens and secrets stay behind. LIFE_MENTOR_AGENT_API_KEY, when set, is used instead of the sign-in;
 * ANTHROPIC_API_KEY is not passed on, so a key set for briefs is never spent on conversations by surprise.
 */
export function agentEnv(runner: Runner, env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const passed = Object.fromEntries(PASSED.flatMap((name) => env[name] === undefined ? [] : [[name, env[name]]]));
  const key = env.LIFE_MENTOR_AGENT_API_KEY;
  if (key) passed[runner === "claude" ? "ANTHROPIC_API_KEY" : "CODEX_API_KEY"] = key;
  return passed;
}

export interface AgentCheck { runner: Runner; installed: boolean; signedIn: boolean; version?: string }

const ask = (command: string, args: string[], env: NodeJS.ProcessEnv) => new Promise<{ code: number | string; out: string }>((done) => {
  execFile(command, args, { env, timeout: 15_000, windowsHide: true }, (error, stdout, stderr) => done({ code: error ? (error as { code?: number | string }).code ?? 1 : 0, out: `${stdout}\n${stderr}` }));
});

/** Whether the agent CLI is installed and signed in. It costs no usage. */
export async function checkAgent(config: AgentConfig, env: NodeJS.ProcessEnv = process.env): Promise<AgentCheck> {
  const { runner } = config, command = config.command ?? runner, passed = agentEnv(runner, env);
  const version = await ask(command, ["--version"], passed);
  if (version.code !== 0) return { runner, installed: false, signedIn: false };
  const found = /\d+\.\d+\.\d+/.exec(version.out)?.[0];
  const base = { runner, installed: true, ...(found ? { version: found } : {}) };
  if (env.LIFE_MENTOR_AGENT_API_KEY) return { ...base, signedIn: true };
  const status = await ask(command, runner === "claude" ? ["auth", "status"] : ["login", "status"], passed);
  return { ...base, signedIn: runner === "claude" ? /"loggedIn":\s*true/.test(status.out) : status.code === 0 && /logged in/i.test(status.out) && !/not logged in/i.test(status.out) };
}
