import { createHash } from "node:crypto";
import { access, cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { agentEnv, AgentSchema, applyWaiting, LifeMentor, loadConfig } from "./index.js";

const repo = new URL("../../../", import.meta.url);
const hash = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const at = "2026-12-01";

describe("changes that waited in an older version", () => {
  it("writes what still fits, once, and leaves out what was changed since", async () => {
    const root = await mkdtemp(join(tmpdir(), "life-mentor-pending-"));
    await cp(new URL("templates/starter-vault", repo), join(root, "personal"), { recursive: true });
    const config = JSON.parse(await readFile(new URL("life-mentor.config.example.json", repo), "utf8"));
    config.vaults[0].path = "./personal";
    await writeFile(join(root, "life-mentor.config.json"), JSON.stringify(config));
    const kernel = new LifeMentor(await loadConfig(join(root, "life-mentor.config.json"))), file = join(root, "personal/profile/Profile.md");
    await writeFile(file, "---\nid: p\ntype: profile\nstatus: active\n---\n\n# Profile\n\n## Work\n\nOld job.\n\n## Rest\n\nSleep.\n");
    const wait = (requestId: string, section: string, body: string, was: string) => ({ path: "profile/Profile.md", context: {}, base: hash(`section:${was}`),
      request: { requestId, vaultId: "personal", operation: "update_section", route: "profile", targetPath: "profile/Profile.md", section, body, expectedSha256: "0".repeat(64), source: "test", sourceDate: at } });
    const { readSection } = await import("./sections.js"), before = await readFile(file, "utf8");
    const agent = join(kernel.config.stateDir, "agent");
    await mkdir(agent, { recursive: true });
    await writeFile(join(agent, "pending.json"), JSON.stringify({ decided: [], seen: {}, waiting: [wait("request-0001", "Work", "New job.", readSection(before, "Work")!), wait("request-0002", "Rest", "Never.", "something else")] }));
    expect(await applyWaiting(kernel)).toEqual(["profile/Profile.md"]);
    expect(await readFile(file, "utf8")).toMatch(/New job\.[\s\S]*Sleep\./);
    await access(join(agent, "pending.applied.json"));
    expect(await applyWaiting(kernel)).toEqual([]);
  });
});

describe("the agent's settings", () => {
  it("passes on only what the CLI needs, never the server's secrets", () => {
    const env = { PATH: "/bin", HOME: "/h", LIFE_MENTOR_API_TOKEN: "secret", LIFE_MENTOR_OAUTH_SECRET: "secret", ANTHROPIC_API_KEY: "briefs", NODE_OPTIONS: "--require x" };
    expect(agentEnv("claude", env)).toEqual({ PATH: "/bin", HOME: "/h" });
    expect(agentEnv("claude", { ...env, LIFE_MENTOR_AGENT_API_KEY: "k" })).toEqual({ PATH: "/bin", HOME: "/h", ANTHROPIC_API_KEY: "k" });
    expect(agentEnv("codex", { LIFE_MENTOR_AGENT_API_KEY: "k" })).toEqual({ CODEX_API_KEY: "k" });
  });
  it("checks the config", () => {
    expect(AgentSchema.parse({ runner: "codex" })).toEqual({ runner: "codex", dailyTurns: 80 });
    for (const bad of [{ runner: "other" }, { runner: "claude", tidyTime: "5:00" }, { runner: "claude", model: "--dangerous" }, { runner: "claude", args: [] }]) expect(AgentSchema.safeParse(bad).success).toBe(false);
  });
});
