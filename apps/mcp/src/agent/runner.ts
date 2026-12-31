import { fileURLToPath } from "node:url";
import { withText, type RunFile } from "./files.js";
import { gemini, WEB_TOOL } from "./gemini.js";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { agentEnv, type AgentConfig, type Runner } from "@life-mentor/core";

export type RunErrorCode = "agent_missing" | "agent_signed_out" | "agent_limit" | "agent_timeout" | "agent_unsafe" | "agent_stopped" | "agent_failed";
export class RunError extends Error {
  constructor(readonly code: RunErrorCode, message: string) { super(message); }
}

export interface RunInput {
  prompt: string;
  system: string;
  /** The CLI's own conversation to continue. */
  session?: string;
  /** The loopback address of the MCP server for this run, and the token that works only there and only now. */
  mcpUrl: string;
  mcpToken: string;
  /** What the user sent along. */
  files?: RunFile[];
  /** The model for this run, instead of the configured one. */
  model?: string;
  /** Whether the provider's own web search is open to this run. */
  web?: boolean;
  /** An empty folder: nothing of the project or the vault is in the CLI's working directory. */
  cwd: string;
  signal: AbortSignal;
  timeoutMs: number;
  /** More of the answer. With `replace`, it takes the place of what came before. */
  onText(text: string, replace?: boolean): void;
  onTool(tool: string): void;
}
export type RunAgent = (input: RunInput) => Promise<{ session?: string }>;

const SERVER = "life-mentor";
const TOKEN_VARIABLE = "LIFE_MENTOR_RUN_TOKEN";
const CLAUDE_SEARCH = "WebSearch";

/**
 * Codex features that give the model something besides our MCP tools. The JavaScript host it calls tools through stays:
 * it has no file, process, or network access. `apply_patch` cannot be turned off; the read-only sandbox refuses it.
 */
const CODEX_OFF = ["shell_tool", "unified_exec", "apps", "plugins", "hooks", "browser_use", "browser_use_external", "browser_use_full_cdp_access", "computer_use", "in_app_browser", "in_app_local_automation", "image_generation", "view_image", "multi_agent", "multi_agent_v2", "goals", "memories", "skill_search", "skill_mcp_dependency_install", "tool_suggest", "sleep_tool", "workspace_dependencies", "shell_snapshot"];

/** The exact command line for a turn. The prompt goes in on stdin and the token through the environment, so neither shows up in a process list. */
export function commandFor(config: AgentConfig, input: Pick<RunInput, "system" | "session" | "mcpUrl" | "web" | "files">): { command: string; args: string[] } {
  if (config.runner === "gemini") throw new Error("Gemini uses the API directly.");
  if (config.runner === "antigravity") return {
    command: config.command ?? "python3", args: ["-I", "-X", "utf8", fileURLToPath(new URL("../../antigravity.py", import.meta.url))]
  };
  const command = config.command ?? config.runner;
  if (config.runner === "claude") {
    const mcp = { mcpServers: { [SERVER]: { type: "http", url: input.mcpUrl, headers: { Authorization: `Bearer \${${TOKEN_VARIABLE}}` } } } };
    return { command, args: [
      "-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
      ...(input.files?.length ? ["--input-format", "stream-json"] : []),
      // No built-in tools except web search, no settings, hooks, plugins, or other MCP servers of the owner's; anything not allowed here is denied.
      "--restricted", "--setting-sources", "", "--tools", input.web ? CLAUDE_SEARCH : "", "--strict-mcp-config", "--mcp-config", JSON.stringify(mcp),
      "--allowedTools", `mcp__${SERVER}${input.web ? `,${CLAUDE_SEARCH}` : ""}`, "--permission-mode", "dontAsk", "--permission-prompts", "none", "--disable-slash-commands", "--no-chrome",
      "--system-prompt", input.system, ...(config.model ? ["--model", config.model] : []), ...(input.session ? ["--resume", input.session] : [])
    ] };
  }
  const settings: Record<string, string | number | boolean> = {
    // The search index OpenAI keeps, not live pages: an address made up by a hostile text is never visited.
    web_search: input.web ? "cached" : "disabled", approval_policy: "never", project_doc_max_bytes: 0, "agents.max_depth": 0,
    // Without these Codex tells the model which skills the owner has installed and where, and the folder it runs in.
    "skills.include_instructions": false, include_environment_context: false, developer_instructions: input.system,
    [`mcp_servers.${SERVER}.url`]: input.mcpUrl, [`mcp_servers.${SERVER}.bearer_token_env_var`]: TOKEN_VARIABLE, [`mcp_servers.${SERVER}.default_tools_approval_mode`]: "approve",
    // Building and testing homework takes longer than Codex waits by default.
    [`mcp_servers.${SERVER}.tool_timeout_sec`]: 180
  };
  const pictures = (input.files ?? []).flatMap(({ path }) => ["--image", path]);
  return { command, args: [
    // The option takes every word up to the next one that starts with a dash.
    "exec", ...(input.session ? [] : pictures), "--json", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--sandbox", "read-only",
    ...CODEX_OFF.flatMap((feature) => ["--disable", feature]), ...Object.entries(settings).flatMap(([key, value]) => ["-c", `${key}=${JSON.stringify(value)}`]),
    ...(config.model ? ["--model", config.model] : []), ...(input.session ? ["resume", ...pictures, input.session] : []), "-"
  ] };
}

type Json = Record<string, unknown>;
const object = (value: unknown): Json => value && typeof value === "object" ? value as Json : {};
const list = (value: unknown): Json[] => Array.isArray(value) ? value.map(object) : [];
const string = (value: unknown) => typeof value === "string" ? value : "";

export interface Reader {
  /** Take one line of the CLI's output; throws when the CLI has a tool it must not have. */
  read(line: Json): void;
  session?: string;
  /** What went wrong, in the CLI's words. */
  failure: string;
  done: boolean;
}

/** What a program reads from its input: the prompt, and the files it takes in there. */
export function stdinFor(config: AgentConfig, input: Pick<RunInput, "prompt" | "system" | "mcpUrl" | "files" | "web">): string {
  const files = (input.files ?? []).map(({ name, type, data }) => ({ name, type, data: data.toString("base64") }));
  if (config.runner === "antigravity") return JSON.stringify({ prompt: input.prompt, system: input.system, model: config.model, url: input.mcpUrl, web: Boolean(input.web), files });
  if (config.runner !== "claude" || files.length === 0) return input.prompt;
  const content = files.map(({ name, type, data }) => ({ type: type === "application/pdf" ? "document" : "image", source: { type: "base64", media_type: type, data }, ...(type === "application/pdf" ? { title: name } : {}) }));
  return `${JSON.stringify({ type: "user", message: { role: "user", content: [...content, { type: "text", text: input.prompt }] } })}\n`;
}

/** Turns either CLI's JSON lines into text and tool names. */
export function createReader(runner: Runner, on: Pick<RunInput, "onText" | "onTool" | "web">): Reader {
  let written = false, pending = false;
  const text = (value: string) => {
    if (!value) return;
    on.onText(pending && written ? `\n\n${value}` : value);
    written = true;
    pending = false;
  };
  const reader: Reader = {
    failure: "", done: false,
    read(line) {
      if (runner === "antigravity") {
        if (line.type === "answer" && string(line.text).trim()) {
          text(string(line.text));
          reader.done = true;
        } else if (line.type === "tool") on.onTool(string(line.name) === "search_web" ? WEB_TOOL : string(line.name));
        else if (line.type === "error") reader.failure = line.status === 403 ? "401" : String(line.status);
        return;
      }
      if (runner === "claude") {
        if (line.type === "system" && line.subtype === "init") {
          reader.session = string(line.session_id) || undefined;
          const extra = Array.isArray(line.tools) ? line.tools.filter((tool) => !String(tool).startsWith(`mcp__${SERVER}__`) && !(on.web && tool === CLAUDE_SEARCH)) : ["unknown"];
          if (extra.length > 0) throw new RunError("agent_unsafe", `Claude Code offered tools beyond Mentor Agent: ${extra.slice(0, 5).join(", ")}.`);
          const server = list(line.mcp_servers).find(({ name }) => name === SERVER);
          if (server?.status === "failed") throw new RunError("agent_failed", "Claude Code could not reach the library.");
        } else if (line.type === "stream_event" && !line.parent_tool_use_id) {
          const event = object(line.event);
          if (event.type === "content_block_start") {
            const block = object(event.content_block);
            if (block.type === "text") pending = true;
            if (block.type === "tool_use") on.onTool(block.name === CLAUDE_SEARCH ? WEB_TOOL : string(block.name).replace(`mcp__${SERVER}__`, ""));
          } else if (event.type === "content_block_delta" && object(event.delta).type === "text_delta") text(string(object(event.delta).text));
        } else if (line.type === "result") {
          reader.done = line.is_error !== true;
          if (line.is_error === true) reader.failure = string(line.result) || string(line.subtype) || "failed";
        } else if (line.error) reader.failure = string(line.error);
        return;
      }
      if (line.type === "thread.started") reader.session = string(line.thread_id) || undefined;
      else if (line.type === "turn.completed") reader.done = true;
      else if (line.type === "turn.failed" || line.type === "error") reader.failure = string(object(line.error).message) || string(line.message) || "failed";
      else if (line.type === "item.started" || line.type === "item.completed") {
        const item = object(line.item), kind = string(item.type);
        if (["command_execution", "file_change", "collab_tool_call"].includes(kind) || (kind === "web_search" && !on.web) || (kind === "mcp_tool_call" && item.server !== SERVER && item.server !== "codex")) throw new RunError("agent_unsafe", `Codex tried to use ${kind}.`);
        if (kind === "web_search" && line.type === "item.started") on.onTool(WEB_TOOL);
        if (kind === "mcp_tool_call" && line.type === "item.started" && item.server === SERVER) on.onTool(string(item.tool));
        if (kind === "agent_message" && line.type === "item.completed") {
          // Codex sends notes on its progress before its answer. Only the last message of a turn is the answer.
          if (string(item.text)) on.onText(string(item.text), true);
        }
      }
    }
  };
  return reader;
}

export function classify(detail: string): RunErrorCode {
  if (/not logged in|\/login|authentication|unauthorized|\b401\b|invalid api key|please log in|login expired/i.test(detail)) return "agent_signed_out";
  if (/usage limit|rate.?limit|limit reached|hit your .*limit|quota|\b429\b|credit balance|insufficient/i.test(detail)) return "agent_limit";
  return "agent_failed";
}

/** Runs one turn with the CLI the owner installed and signed in to. The CLI is a child process with a small environment. */
export function createRunner(config: AgentConfig, env: NodeJS.ProcessEnv = process.env): RunAgent {
  const google = config.runner === "gemini" || config.runner === "antigravity";
  const key = google ? agentEnv(config.runner, env).GEMINI_API_KEY : undefined;
  if (google && !key) return async () => { throw new RunError("agent_signed_out", "Set LIFE_MENTOR_GEMINI_API_KEY."); };
  if (config.runner === "gemini") return async (input) => {
    const timeout = AbortSignal.timeout(input.timeoutMs);
    const signal = AbortSignal.any([input.signal, timeout]);
    try {
      signal.throwIfAborted();
      return await gemini({ ...input, signal }, key!, input.model ?? config.model);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      const code = input.signal.aborted ? "agent_stopped" : timeout.aborted ? "agent_timeout" : reason === "unsafe" ? "agent_unsafe" : classify(reason);
      throw new RunError(code, "Gemini could not finish the turn.");
    }
  };
  return async (given) => {
    const chosen = given.model ? { ...config, model: given.model } : config;
    // Claude and Google read PDFs themselves; Codex takes only pictures.
    const { prompt, rest } = await withText(given.prompt, given.files, config.runner === "codex");
    const input = { ...given, prompt, files: rest };
    return new Promise((resolve, reject) => {
      if (input.signal.aborted) return void reject(new RunError("agent_stopped", "Stopped."));
      const python = config.command ?? env.LIFE_MENTOR_PYTHON;
      const { command, args } = commandFor(google && python ? { ...chosen, command: python } : chosen, input);
      const child = spawn(command, args, { cwd: input.cwd, env: { ...agentEnv(config.runner, env), [TOKEN_VARIABLE]: input.mcpToken }, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
      const reader = createReader(config.runner, input);
      let stopped: RunError | undefined, errors = "";
      const stop = (error: RunError) => {
        if (stopped) return;
        stopped = error;
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 3_000).unref();
      };
      const abort = () => stop(new RunError("agent_stopped", "Stopped."));
      const exit = () => { child.kill("SIGKILL"); };
      const timer = setTimeout(() => stop(new RunError("agent_timeout", "The answer took too long.")), input.timeoutMs);
      input.signal.addEventListener("abort", abort, { once: true });
      process.once("exit", exit);
      child.stderr.setEncoding("utf8").on("data", (chunk: string) => { errors = `${errors}${chunk}`.slice(-4_000); });
      const lines = createInterface({ input: child.stdout });
      lines.on("line", (line) => {
        if (stopped || !line.startsWith("{")) return;
        let parsed: Json;
        try { parsed = JSON.parse(line) as Json; } catch { return; }
        try { reader.read(parsed); } catch (error) { stop(error instanceof RunError ? error : new RunError("agent_failed", String(error))); }
      });
      child.stdin.on("error", () => undefined);
      child.stdin.end(stdinFor(chosen, input));
      const finish = (settle: () => void) => {
        clearTimeout(timer);
        input.signal.removeEventListener("abort", abort);
        process.removeListener("exit", exit);
        settle();
      };
      let settled = false;
      child.on("error", (error: NodeJS.ErrnoException) => {
        if (settled) return;
        settled = true;
        finish(() => reject(stopped ?? new RunError(error.code === "ENOENT" ? "agent_missing" : "agent_failed", `${command} could not start (${error.code ?? "unknown"}).`)));
      });
      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        finish(() => {
          if (stopped) return reject(stopped);
          if (reader.done) return resolve(reader.session ? { session: reader.session } : {});
          const detail = reader.failure || errors.trim().split("\n").at(-1) || `exit code ${code}`;
          reject(new RunError(classify(`${reader.failure}\n${errors}`), google ? "Antigravity could not finish the turn." : detail.slice(0, 500)));
        });
      });
    });
  };
}
