import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { findAgent, setAgent } from "./agent.js";

const folder = () => mkdtemp(join(tmpdir(), "life-mentor-agent-"));

describe("the agent's program", () => {
  it("is npm's own program on Windows, where the npm command is a script that cannot be started directly", async () => {
    const [empty, npm, native] = [await folder(), await folder(), await folder()];
    const bin = join(npm, "node_modules", "@anthropic-ai", "claude-code", "bin");
    await mkdir(bin, { recursive: true });
    await writeFile(join(bin, "claude.exe"), "");
    const env = { PATH: [empty, npm].join(delimiter) };
    expect(findAgent("claude", env, "win32")).toBe(join(bin, "claude.exe"));
    expect(findAgent("claude", env, "linux")).toBeUndefined();
    expect(findAgent("codex", env, "win32")).toBeUndefined();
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
