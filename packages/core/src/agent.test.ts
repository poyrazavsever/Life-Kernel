import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { agentEnv, agentModels, AgentSchema, checkAgent, findAgent, setAgent } from "./agent.js";

const folder = () => mkdtemp(join(tmpdir(), "life-mentor-agent-"));

describe("the models to pick from", () => {
  it("reads what Codex keeps, leaves out hidden and odd ones, and does without it", async () => {
    const home = await mkdtemp(join(tmpdir(), "life-mentor-models-")), codex = AgentSchema.parse({ runner: "codex" });
    expect(await agentModels(codex, { CODEX_HOME: home })).toEqual([]);
    const keep = (models: unknown[]) => writeFile(join(home, "models_cache.json"), JSON.stringify({ models }));
    await keep([{ slug: "one", display_name: "One", visibility: "list" }, { slug: "two", visibility: "hide" }, { slug: "three", visibility: "list" }]);
    expect(await agentModels(codex, { CODEX_HOME: home })).toEqual([{ id: "one", name: "One" }, { id: "three", name: "three" }]);
    expect((await agentModels({ ...codex, model: "mine" }, { CODEX_HOME: home }))[0]).toEqual({ id: "mine", name: "mine" });
    const other = await mkdtemp(join(tmpdir(), "life-mentor-models-"));
    await writeFile(join(other, "models_cache.json"), JSON.stringify({ models: [{ slug: "--sandbox", visibility: "list" }] }));
    expect(await agentModels(codex, { CODEX_HOME: other })).toEqual([]);
  });
  it("offers Claude Code's own short names", async () => {
    expect((await agentModels(AgentSchema.parse({ runner: "claude", model: "opus" }))).map(({ id }) => id)).toEqual(["fable", "opus", "sonnet", "haiku"]);
    expect(await agentModels(AgentSchema.parse({ runner: "gemini" }))).toEqual([]);
  });
});

describe("the agent's program", () => {
  it("isolates Google credentials and checks configuration offline", async () => {
    const env = { LIFE_MENTOR_GEMINI_API_KEY: "scoped", GEMINI_API_KEY: "fallback", CLAUDE_CODE_OAUTH_TOKEN: "other", LIFE_MENTOR_AGENT_API_KEY: "other" };
    expect(agentEnv("antigravity", env)).toEqual({ GEMINI_API_KEY: "scoped" });
    expect(agentEnv("gemini", { GEMINI_API_KEY: "fallback" })).toEqual({ GEMINI_API_KEY: "fallback" });
    expect(agentEnv("codex", env)).not.toHaveProperty("GEMINI_API_KEY");
    expect(await checkAgent({ runner: "gemini", dailyTurns: 1 }, env)).toMatchObject({ installed: true, signedIn: true });
  });

  it("is npm's own program on Windows, where the npm command is a script that cannot be started directly", async () => {
    const [empty, npm, native] = [await folder(), await folder(), await folder()];
    const bin = join(npm, "node_modules", "@anthropic-ai", "claude-code", "bin");
    await mkdir(bin, { recursive: true });
    await writeFile(join(bin, "claude.exe"), "");
    const env = { PATH: [empty, npm].join(delimiter) };
    expect(findAgent("claude", env, "win32")).toBe(join(bin, "claude.exe"));
    expect(findAgent("claude", env, "linux")).toBeUndefined();
    expect(findAgent("codex", env, "win32")).toBeUndefined();
    const codex = join(npm, "node_modules", "@openai", "codex", "node_modules", "@openai", "codex-win32-x64", "vendor", "x86_64-pc-windows-msvc", "bin");
    await mkdir(codex, { recursive: true });
    await writeFile(join(codex, "codex.exe"), "");
    expect(findAgent("codex", env, "win32")).toBe(join(codex, "codex.exe"));
    expect(findAgent("claude", { PATH: empty }, "win32")).toBeUndefined();
    // A claude.exe on the PATH is found by its name.
    await writeFile(join(native, "claude.exe"), "");
    expect(findAgent("claude", { PATH: [npm, native].join(delimiter) }, "win32")).toBeUndefined();
  });

  it("is written to the settings without touching the rest, and does not carry over to another agent", async () => {
    const path = join(await folder(), "config.json"), read = async () => JSON.parse(await readFile(path, "utf8")) as { note: string; agent?: Record<string, unknown> };
    await writeFile(path, JSON.stringify({ note: "keep", agent: { runner: "codex", command: "/opt/codex", model: "some-model", dailyTurns: 12 } }));
    expect(await setAgent(path, "codex")).toMatchObject({ runner: "codex", command: "/opt/codex", model: "some-model" });
    expect(await setAgent(path, "claude")).toMatchObject({ runner: "claude", dailyTurns: 12 });
    const { note, agent } = await read();
    expect(note).toBe("keep");
    expect(agent).not.toHaveProperty("model");
    expect(agent?.command).not.toBe("/opt/codex");
    expect(await setAgent(path, "off")).toBeNull();
    expect(await read()).toEqual({ note: "keep" });
  });
});
