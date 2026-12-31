import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { z } from "zod";
import { replaceFile } from "./files.js";

/** The agent CLI that answers in the library room. It runs on the server with the owner's own sign-in. */
export const RUNNERS = ["claude", "codex", "gemini", "antigravity"] as const;
export type Runner = (typeof RUNNERS)[number];
export const RUNNER_NAMES: Record<Runner, string> = { claude: "Claude Code", codex: "Codex", gemini: "Gemini", antigravity: "Antigravity SDK" };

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
  vaults: z.array(z.string()).min(1).optional(),
  /** Whether it may search the web in conversations; absent means yes. Background runs never do. */
  web: z.boolean().optional()
});
export type AgentConfig = z.infer<typeof AgentSchema>;

export interface AgentModel { id: string; name: string }
/** Claude Code's own short names; each one stands for the latest model of its family. */
const CLAUDE_MODELS: AgentModel[] = [{ id: "fable", name: "Fable" }, { id: "opus", name: "Opus" }, { id: "sonnet", name: "Sonnet" }, { id: "haiku", name: "Haiku" }];
let codexModels: { path: string; at: number; models: AgentModel[] } | undefined;

/**
 * The models the owner can pick in a conversation. Codex keeps the list its account may use in its own folder, so that
 * list is read; without it only the configured model is offered. The CLI's own default is always possible and not listed.
 */
export async function agentModels(config: AgentConfig, env: NodeJS.ProcessEnv = process.env): Promise<AgentModel[]> {
  let models: AgentModel[] = config.runner === "claude" ? CLAUDE_MODELS : [];
  if (config.runner === "codex") {
    const path = join(env.CODEX_HOME ?? join(env.HOME ?? homedir(), ".codex"), "models_cache.json");
    try {
      const at = (await stat(path)).mtimeMs;
      if (codexModels?.path !== path || codexModels.at !== at) {
        const listed = z.object({ models: z.array(z.object({ slug: AgentSchema.shape.model.unwrap(), display_name: z.string().max(60).optional(), visibility: z.string().optional() })) }).parse(JSON.parse(await readFile(path, "utf8")));
        codexModels = { path, at, models: listed.models.filter(({ visibility }) => visibility === "list").map(({ slug, display_name }) => ({ id: slug, name: display_name || slug })) };
      }
      models = codexModels.models;
    } catch { /* another version of Codex, or none has run yet */ }
  }
  return config.model && !models.some(({ id }) => id === config.model) ? [{ id: config.model, name: config.model }, ...models] : models;
}

const PASSED = ["PATH", "HOME", "USER", "LOGNAME", "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "APPDATA", "LOCALAPPDATA", "SYSTEMROOT", "SystemRoot", "COMSPEC", "PATHEXT", "TEMP", "TMP", "TMPDIR", "LANG", "LC_ALL", "TZ", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "CLAUDE_CONFIG_DIR", "CLAUDE_CODE_OAUTH_TOKEN", "CODEX_HOME", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "no_proxy", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"];

/**
 * The environment an agent CLI starts with: what it needs to run and find its own sign-in, and nothing else. The
 * server's tokens and secrets stay behind. LIFE_MENTOR_AGENT_API_KEY, when set, is used instead of the sign-in;
 * ANTHROPIC_API_KEY is not passed on, so a key set for briefs is never spent on conversations by surprise.
 */
export function agentEnv(runner: Runner, env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const passed = Object.fromEntries(PASSED.flatMap((name) => env[name] === undefined ? [] : [[name, env[name]]]));
  if (runner === "gemini" || runner === "antigravity") {
    delete passed.CLAUDE_CODE_OAUTH_TOKEN;
    const key = env.LIFE_MENTOR_GEMINI_API_KEY || env.GEMINI_API_KEY;
    if (key) passed.GEMINI_API_KEY = key;
    return passed;
  }
  const key = env.LIFE_MENTOR_AGENT_API_KEY;
  if (key) passed[runner === "claude" ? "ANTHROPIC_API_KEY" : "CODEX_API_KEY"] = key;
  return passed;
}

/**
 * Where npm on Windows keeps Claude Code or Codex. The launcher is a script that a program cannot start directly, so the
 * program behind it is used. Undefined means the usual name is enough.
 */
export function findAgent(runner: Runner, env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string | undefined {
  if (platform !== "win32" || (runner !== "claude" && runner !== "codex")) return undefined;
  const folders = (env.PATH ?? env.Path ?? "").split(delimiter).filter(Boolean);
  if (folders.some((folder) => existsSync(join(folder, `${runner}.exe`)))) return undefined;
  const codex = ["x64/vendor/x86_64", "arm64/vendor/aarch64"].map((build) => `codex-win32-${build}-pc-windows-msvc/bin/codex.exe`);
  const places = runner === "claude" ? ["@anthropic-ai/claude-code/bin/claude.exe"] : codex.flatMap((file) => [`@openai/codex/node_modules/@openai/${file}`, `@openai/${file}`]);
  return folders.flatMap((folder) => places.map((place) => join(folder, "node_modules", place))).find((file) => existsSync(file));
}

/** Choose who answers in the library room, in the config file. Other settings of an agent that is already there stay. */
export async function setAgent(configPath: string, runner: Runner | "off"): Promise<AgentConfig | null> {
  const path = resolve(configPath);
  const config = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
  let agent: AgentConfig | null = null;
  if (runner === "off") delete config.agent;
  else {
    const before = config.agent as Record<string, unknown> | undefined;
    // A program and a model belong to one agent, so they do not move to another.
    const { command: _command, model: _model, ...kept } = before ?? { dailyTurns: 80, tidyTime: "05:00" };
    const command = findAgent(runner);
    config.agent = agent = AgentSchema.parse(before?.runner === runner ? before : { ...kept, runner, ...(command ? { command } : {}) });
  }
  await replaceFile(path, `${JSON.stringify(config, null, 2)}\n`);
  return agent;
}

export interface AgentCheck { runner: Runner; installed: boolean; signedIn: boolean; version?: string }

const ask = (command: string, args: string[], env: NodeJS.ProcessEnv) => new Promise<{ code: number | string; out: string }>((done) => {
  execFile(command, args, { env, timeout: 15_000, windowsHide: true }, (error, stdout, stderr) => done({ code: error ? (error as { code?: number | string }).code ?? 1 : 0, out: `${stdout}\n${stderr}` }));
});

/** Whether the agent CLI is installed and signed in. It costs no usage. */
export async function checkAgent(config: AgentConfig, env: NodeJS.ProcessEnv = process.env): Promise<AgentCheck> {
  const { runner } = config, command = config.command ?? findAgent(runner, env) ?? runner, passed = agentEnv(runner, env);
  if (runner === "gemini") return { runner, installed: true, signedIn: Boolean(passed.GEMINI_API_KEY) };
  if (runner === "antigravity") {
    const probe = await ask(config.command ?? env.LIFE_MENTOR_PYTHON ?? "python3", ["-I", "-c", "from google.antigravity import Agent, BuiltinTools, CapabilitiesConfig, LocalAgentConfig, types; print(types.McpStreamableHttpServer.__name__)"], passed);
    const installed = probe.code === 0 && probe.out.includes("McpStreamableHttpServer");
    return { runner, installed, signedIn: installed && Boolean(passed.GEMINI_API_KEY) };
  }
  const version = await ask(command, ["--version"], passed);
  if (version.code !== 0) return { runner, installed: false, signedIn: false };
  const found = /\d+\.\d+\.\d+/.exec(version.out)?.[0];
  const base = { runner, installed: true, ...(found ? { version: found } : {}) };
  if (env.LIFE_MENTOR_AGENT_API_KEY) return { ...base, signedIn: true };
  const status = await ask(command, runner === "claude" ? ["auth", "status"] : ["login", "status"], passed);
  return { ...base, signedIn: runner === "claude" ? /"loggedIn":\s*true/.test(status.out) : status.code === 0 && /logged in/i.test(status.out) && !/not logged in/i.test(status.out) };
}
