import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { agentEnv, AgentSchema, diffLines, LifeMentor, loadConfig, PendingWrites } from "./index.js";

const repo = new URL("../../../", import.meta.url);
async function vault() {
  const root = await mkdtemp(join(tmpdir(), "life-mentor-pending-"));
  await cp(new URL("templates/starter-vault", repo), join(root, "personal"), { recursive: true });
  const config = JSON.parse(await readFile(new URL("life-mentor.config.example.json", repo), "utf8"));
  config.vaults[0].path = "./personal";
  await writeFile(join(root, "life-mentor.config.json"), JSON.stringify(config));
  const kernel = new LifeMentor(await loadConfig(join(root, "life-mentor.config.json")));
  const file = join(root, "personal", "profile/Profile.md");
  await writeFile(file, "---\nid: p\ntype: profile\nstatus: active\n---\n\n# Profile\n\n## Work\n\nOld job.\n\n## Rest\n\nSleep.\n");
  const read = () => readFile(file, "utf8");
  const section = async (requestId: string, name: string, body: string) => ({ requestId, vaultId: "personal", operation: "update_section", route: "profile", targetPath: "profile/Profile.md", section: name, body, expectedSha256: (await kernel.readNote("personal", "profile/Profile.md")).sha256, source: "test", sourceDate: "2026-12-01", approved: true });
  return { kernel, file, read, section, pending: new PendingWrites(kernel) };
}

describe("writes that wait for the owner", () => {
  it("changes nothing until the owner accepts, whatever the request claims", async () => {
    const { pending, read, section } = await vault(), before = await read();
    await pending.propose(await section("request-0001", "Work", "New job."));
    expect(await read()).toBe(before);
    const [item] = await pending.list("personal");
    expect(item).toMatchObject({ path: "profile/Profile.md", kind: "update_section", type: "profile" });
    expect(item!.diff.filter(({ kind }) => kind === "add").map(({ text }) => text)).toContain("New job.");
    expect(await pending.decide("personal", ["request-0001"], true)).toMatchObject({ done: ["request-0001"], failed: [] });
    expect(await read()).toContain("New job.");
    expect(await pending.count("personal")).toBe(0);
  });

  it("declines without touching the note, and does not take the same request again", async () => {
    const { pending, read, section } = await vault(), before = await read(), request = await section("request-0002", "Work", "No.");
    await pending.propose(request);
    await pending.decide("personal", ["request-0002"], false);
    await pending.propose(request);
    expect([await read(), await pending.count()]).toEqual([before, 0]);
    expect(await pending.decidedSince("2000")).toMatchObject([{ requestId: "request-0002", approved: false }]);
    await expect(pending.propose({ ...request, body: "Other." })).rejects.toThrow("different content");
  });

  it("applies several changes to one note although each one moves its hash", async () => {
    const { pending, read, section } = await vault();
    await pending.propose(await section("request-0003", "Work", "One."));
    await pending.propose(await section("request-0004", "Rest", "Two."));
    expect((await pending.decide("personal", ["request-0003", "request-0004"], true)).failed).toEqual([]);
    expect(await read()).toMatch(/One\.[\s\S]*Two\./);
  });

  it("refuses when the owner edited the same place meanwhile, and keeps the owner's text", async () => {
    const { pending, file, read, section } = await vault();
    await pending.propose(await section("request-0005", "Work", "Agent."));
    await writeFile(file, (await read()).replace("Old job.", "Owner."));
    expect(await pending.list("personal")).toMatchObject([{ stale: true, diff: [] }]);
    expect((await pending.decide("personal", ["request-0005"], true)).failed).toHaveLength(1);
    expect(await read()).toContain("Owner.");
    expect(await pending.count()).toBe(1);
    await pending.decide("personal", ["request-0005"], false);
    expect(await pending.count()).toBe(0);
  });

  it("keeps only the newest proposal for a section, and joins proposals for details", async () => {
    const { kernel, pending, section } = await vault();
    await pending.propose(await section("request-0006", "Work", "First."));
    await pending.propose(await section("request-0007", "Work", "Second."));
    expect((await pending.list("personal")).map(({ requestId }) => requestId)).toEqual(["request-0007"]);
    const { sha256 } = await kernel.readNote("personal", "system/Method.md");
    const fields = (requestId: string, value: Record<string, string>) => ({ requestId, vaultId: "personal", operation: "set_frontmatter", route: "method", targetPath: "system/Method.md", fields: value, expectedSha256: sha256, source: "test", sourceDate: "2026-12-01" });
    await pending.propose(fields("request-0008", { daily_circle_time: "21:00" }));
    await pending.propose(fields("request-0009", { daily_circle_days: "daily" }));
    expect((await pending.decide("personal", ["request-0009"], true)).done).toEqual(["request-0009"]);
    expect((await kernel.readNote("personal", "system/Method.md")).content).toMatch(/daily_circle_time: "?21:00[\s\S]*daily_circle_days: "?daily/);
  });

  it("lets two tabs accept at once and writes once", async () => {
    const { pending, read, section } = await vault();
    await pending.propose(await section("request-0010", "Work", "Once."));
    const both = await Promise.all([1, 2].map(() => pending.decide("personal", ["request-0010"], true)));
    expect(both.flatMap(({ done }) => done)).toEqual(["request-0010"]);
    expect((await read()).match(/Once\./g)).toHaveLength(1);
  });

  it("refuses a bad write at once and never lists another vault's", async () => {
    const { pending, section } = await vault();
    await expect(pending.propose({ ...await section("request-0011", "Work", "x"), targetPath: "../outside.md" })).rejects.toThrow();
    await pending.propose(await section("request-0012", "Work", "x"));
    expect(await pending.list("other")).toEqual([]);
    expect((await pending.decide("other", ["request-0012"], true)).done).toEqual([]);
  });
});

describe("diffLines", () => {
  it("shows changed lines with a little around them", () => {
    const lines = Array.from({ length: 20 }, (_, index) => `line ${index}`);
    const diff = diffLines(lines.join("\n"), lines.map((line, index) => index === 2 ? "new" : index === 15 ? "end" : line).join("\n"));
    expect(diff.filter(({ kind }) => kind !== "same")).toEqual([{ kind: "remove", text: "line 2" }, { kind: "add", text: "new" }, { kind: "gap", text: "" }, { kind: "remove", text: "line 15" }, { kind: "add", text: "end" }]);
    expect(diffLines("same\n", "same\n")).toEqual([]);
    expect(diffLines("", "a\nb\n")).toEqual([{ kind: "add", text: "a" }, { kind: "add", text: "b" }]);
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
