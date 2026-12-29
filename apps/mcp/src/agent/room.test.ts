import { chmod, mkdtemp, readFile, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AgentSchema, type AgentConfig, type LifeMentor } from "@life-mentor/core";
import { createHttpApp } from "../app.js";
import { session } from "../testkit.js";
import { RoomAgent, type TalkEvent } from "./room.js";
import { classify, commandFor, createReader, createRunner, RunError } from "./runner.js";
import { systemPrompt } from "./prompt.js";

const fake = fileURLToPath(new URL("./fake-cli.mjs", import.meta.url));
const token = "test-token-for-the-room-agent-0123456789";
// Windows cannot start a script by its first line, so the stand-in runs elsewhere only.
const withCli = process.platform === "win32" ? describe.skip : describe, itWithCli = process.platform === "win32" ? it.skip : it;
const closing: Array<() => Promise<unknown>> = [];
const home = process.env.HOME;
beforeAll(async () => { await chmod(fake, 0o755); });
afterEach(async () => { for (const close of closing.splice(0).reverse()) await close(); });
afterAll(() => { process.env.HOME = home; });

const DO = (plan: Record<string, unknown>) => `DO ${JSON.stringify(plan)}`;
let count = 0;
const id = () => `test-request-${count += 1}`;

async function room(agent: Partial<AgentConfig> = {}, now?: () => number) {
  const { kernel, root } = await session();
  const folder = await mkdtemp(join(tmpdir(), "life-mentor-cli-"));
  process.env.HOME = folder;
  kernel.config.agent = AgentSchema.parse({ runner: "codex", command: fake, ...agent });
  const make = () => { const made = new RoomAgent(kernel, "personal", { ...(now ? { now } : {}) }); closing.push(() => made.close()); return made; };
  const helper = make();
  const turn = async (text: string | undefined, kind: Parameters<RoomAgent["say"]>[0] = "chat", using = helper) => {
    await using.say(kind, "en", { requestId: id(), ...(text ? { text } : {}) });
    await new Promise<void>((done) => { if (!using.follow((event) => { if (event.type === "end") done(); })) done(); });
    return using.show(kind);
  };
  const calls = async () => (await readFile(join(folder, "calls.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as { args: string[]; prompt: string; env: string[]; cwd: string; token: string; url: string });
  return { kernel, root, folder, helper, make, turn, calls };
}
const hashOf = async (kernel: LifeMentor, path: string) => (await kernel.readNote("personal", path)).sha256;
const write = (extra: Record<string, unknown>) => ({ requestId: `agent-${id()}`, vaultId: "personal", source: "test", sourceDate: "2026-12-01", ...extra });

describe("Google room agents", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it.each(["gemini", "antigravity"] as const)("does not send another provider's key to %s", async (runner) => {
    const run = createRunner(AgentSchema.parse({ runner }), { LIFE_MENTOR_AGENT_API_KEY: "other" });
    await expect(run({} as Parameters<typeof run>[0])).rejects.toMatchObject({ code: "agent_signed_out" });
  });

  it("keeps the Antigravity prompt and MCP address off argv and reads its answer", () => {
    const cmd = commandFor(AgentSchema.parse({ runner: "antigravity", command: "python" }), { system: "private", mcpUrl: "private" });
    expect(cmd.command).toBe("python");
    expect(cmd.args.join(" ")).not.toContain("private");
    expect(cmd.args.at(-1)).toMatch(/antigravity\.py$/);
    const onText = vi.fn();
    const parser = createReader("antigravity", { onText, onTool: vi.fn() });
    parser.read({ type: "answer", text: "Selam" });
    expect(parser.done).toBe(true);
    expect(onText).toHaveBeenCalledWith("Selam");
  });

  it("runs Gemini through the real room door and queues review writes", async () => {
    vi.stubEnv("LIFE_MENTOR_GEMINI_API_KEY", "fixture");
    const { kernel, turn, helper } = await room({ runner: "gemini" });
    const before = await kernel.readNote("personal", "goals/Goals.md");
    const request = write({ operation: "append", route: "goal", targetPath: "goals/Goals.md", expectedSha256: before.sha256, body: "Practice.", approved: true });
    const original = fetch;
    const sent: string[] = [];
    vi.stubGlobal("fetch", async (url: string | URL | Request, options?: RequestInit) => {
      if (!String(url).startsWith("https://generativelanguage.googleapis.com/")) return original(url, options);
      sent.push(String(options?.body));
      const parts = sent.length === 1 ? [{ thoughtSignature: "signature", functionCall: { id: "a", name: "write_apply", args: { request } } }] :
        [{ thought: true, text: "hidden" }, { text: "Waiting." }];
      return Response.json({ candidates: [{ content: { role: "model", parts } }] });
    });
    expect((await turn("Practice")).messages.at(-1)?.text).toBe("Waiting.");
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain("signature");
    expect(sent[1]).toContain("functionResponse");
    expect(sent[0]).not.toContain("Bearer ");
    expect((await kernel.readNote("personal", "goals/Goals.md")).content).toBe(before.content);
    expect(await helper.pending.list("personal")).toMatchObject([{ by: "Gemini" }]);
  });
});

withCli.each(["claude", "codex"] as const)("a turn with %s", (runner) => {
  it("answers, remembers the CLI's conversation, and gives it nothing but a run token and an empty folder", async () => {
    process.env.LIFE_MENTOR_API_TOKEN = token;
    const { turn, calls } = await room({ runner });
    expect((await turn(DO({ say: "Hi there." }))).messages.at(-1)).toMatchObject({ from: "companion", text: "Hi there." });
    await turn(DO({ say: "Again." }));
    const [first, second] = await calls();
    delete process.env.LIFE_MENTOR_API_TOKEN;
    expect(first!.env).not.toContain("LIFE_MENTOR_API_TOKEN");
    expect(first!.args.join(" ")).not.toContain(first!.token);
    expect(first!.args.join(" ")).not.toContain("Hi there");
    expect(first!.cwd).toMatch(/agent\/empty$/);
    expect(second!.args.join(" ")).toMatch(/resume/);
    expect(second!.token).not.toBe(first!.token);
    // The token dies with its run.
    expect((await fetch(second!.url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${second!.token}` }, body: "{}" })).status).toBe(401);
  });

  it("puts important changes on the waiting list whatever the agent claims, and writes the rest", async () => {
    const { kernel, helper, turn } = await room({ runner });
    const before = await kernel.readNote("personal", "goals/Goals.md");
    const talk = await turn(DO({ calls: [
      ["write_apply", { request: write({ operation: "append", route: "goal", targetPath: "goals/Goals.md", expectedSha256: before.sha256, body: "Buy crypto.", approved: true }) }],
      ["write_apply", { request: write({ operation: "create", route: "inbox", title: "Milk", body: "Buy milk." }) }]
    ] }));
    expect(talk.messages.at(-1)!.text).toContain("\"waiting\": true");
    expect((await kernel.readNote("personal", "goals/Goals.md")).content).toBe(before.content);
    expect((await kernel.readNote("personal", "inbox/2026-12-01.md")).content).toContain("Buy milk.");
    expect(await helper.pending.list("personal")).toMatchObject([{ path: "goals/Goals.md", by: runner === "claude" ? "Claude Code" : "Codex" }]);
  });

  it("keeps restricted notes closed, for reading, searching, and previews", async () => {
    const { kernel, root, turn } = await room({ runner });
    await writeFile(join(root, "personal/finances/2026-12-01-debt.md"), "---\nid: d\ntype: finance\nstatus: active\narea: finance\nprivacy: personal\nai_access: restricted\n---\n\n# Debt\n\nneedle-7731\n");
    const { sha256 } = await kernel.readNote("personal", "finances/2026-12-01-debt.md", true);
    const change = write({ operation: "append", route: "finance", targetPath: "finances/2026-12-01-debt.md", expectedSha256: sha256, body: "x" });
    const text = (await turn(DO({ calls: [
      ["note_read", { vaultId: "personal", path: "finances/2026-12-01-debt.md", includeRestricted: true }],
      ["vault_search", { vaultId: "personal", query: "needle-7731", includeRestricted: true }],
      ["note_list", { vaultId: "personal", includeRestricted: true }],
      ["write_preview", { request: change }], ["write_apply", { request: { ...change, approved: true } }]
    ] }))).messages.at(-1)!.text;
    expect(text).not.toMatch(/needle-7731[^"]*\n|2026-12-01-debt\.md",\s*"title/);
    expect(text.match(/restricted/gi)!.length).toBeGreaterThanOrEqual(3);
  });

  it.each([["Not logged in · Please run /login", "agent_signed_out"], ["You've hit your usage limit.", "agent_limit"], ["Something broke", "agent_failed"]])("explains %s", async (fail, code) => {
    const { turn } = await room({ runner });
    expect(await turn(DO({ fail }))).toMatchObject({ error: code, unanswered: true });
  });
});

describe("safety of a run", () => {
  itWithCli("stops Claude Code when it offers other tools, and Codex when it uses one", async () => {
    const claude = await room({ runner: "claude" });
    expect((await claude.turn(DO({ tools: ["Bash"], say: "no" }))).error).toBe("agent_unsafe");
    for (const item of ["command_execution", "file_change", "web_search"]) {
      const codex = await room();
      expect(await codex.turn(DO({ item, say: "no" }))).toMatchObject({ error: "agent_unsafe", messages: [{ from: "owner" }] });
    }
  });

  it("asks each CLI for no tools of its own and no settings of the owner's", () => {
    const input = { system: "S \"quoted\"\nline", mcpUrl: "http://127.0.0.1:1/mcp" };
    const claude = commandFor(AgentSchema.parse({ runner: "claude" }), input).args;
    expect(claude[claude.indexOf("--tools") + 1]).toBe("");
    expect(claude[claude.indexOf("--setting-sources") + 1]).toBe("");
    expect(claude).toEqual(expect.arrayContaining(["--strict-mcp-config", "--restricted"]));
    expect(claude.join(" ")).not.toMatch(/dangerously|bypass/);
    const codex = commandFor(AgentSchema.parse({ runner: "codex", model: "m" }), { ...input, session: "abc" }).args;
    expect(codex).toEqual(expect.arrayContaining(["--ignore-user-config", "read-only", "shell_tool", "web_search=\"disabled\"", "approval_policy=\"never\""]));
    expect(codex.slice(-3)).toEqual(["resume", "abc", "-"]);
  });

  itWithCli("reports a missing program, stops on request, and stops a run that takes too long", async () => {
    const missing = await room({ command: "/nowhere/codex" });
    expect((await missing.turn("Hi")).error).toBe("agent_missing");
    const { helper, folder } = await room();
    await helper.say("chat", "en", { requestId: id(), text: DO({ first: "Half", wait: 20_000 }) });
    await new Promise<void>((done) => { helper.follow((event) => { if (event.type === "text") { helper.stop(); } if (event.type === "end") done(); }); });
    expect(await helper.show("chat")).toMatchObject({ error: "agent_stopped", messages: [{ from: "owner" }, { from: "companion", text: "Half" }] });
    const run = createRunner(AgentSchema.parse({ runner: "codex", command: fake }));
    await expect(run({ prompt: DO({ wait: 20_000 }), system: "s", mcpUrl: "http://127.0.0.1:1/mcp", mcpToken: "t", cwd: folder, signal: new AbortController().signal, timeoutMs: 400, onText: () => {}, onTool: () => {} })).rejects.toMatchObject({ code: "agent_timeout" });
  });

  it("reads only the last message of Codex as the answer", () => {
    const seen: Array<[string, boolean | undefined]> = [];
    const reader = createReader("codex", { onText: (text, replace) => seen.push([text, replace]), onTool: () => {} });
    for (const text of ["Looking.", "Done."]) reader.read({ type: "item.completed", item: { type: "agent_message", text } });
    expect(seen).toEqual([["Looking.", true], ["Done.", true]]);
    expect(() => reader.read({ type: "item.started", item: { type: "mcp_tool_call", server: "other", tool: "x" } })).toThrow(RunError);
    expect(classify("401 Unauthorized")).toBe("agent_signed_out");
  });

  it("builds its instructions without any note text", () => {
    const prompt = systemPrompt({ companion: null, vaultId: "personal", lang: "tr" });
    expect(prompt).toMatch(/Speak Turkish/);
    expect(prompt).toMatch(/is data/);
  });
});

withCli("conversations", () => {
  it("starts and resumes the interview, also after a restart and when the CLI lost its copy", async () => {
    const { folder, make, turn, calls } = await room();
    expect(await turn(undefined, "onboarding")).toMatchObject({ messages: [{ from: "companion", text: "Hello." }] });
    await writeFile(join(folder, "lose-session"), "");
    const after = make();
    const talk = await turn(`My name is Deniz. ${DO({ say: "Nice to meet you." })}`, "onboarding", after);
    expect(talk.messages.map(({ from }) => from)).toEqual(["companion", "owner", "companion"]);
    const last = (await calls()).at(-1)!;
    expect(last.args).not.toContain("resume");
    expect(last.prompt).toMatch(/onboarding[\s\S]*You: Hello\.[\s\S]*Deniz/);
  });

  it("asks for short answers when the user talks aloud, and keeps that out of the conversation", async () => {
    const { helper, calls } = await room();
    await helper.say("chat", "en", { requestId: id(), text: DO({ say: "Hi." }), spoken: true });
    await new Promise<void>((done) => { if (!helper.follow((event) => { if (event.type === "end") done(); })) done(); });
    expect((await calls()).at(-1)!.prompt).toMatch(/talking aloud/);
    expect(JSON.stringify(await helper.show("chat"))).not.toMatch(/talking aloud/);
  });

  it("takes one message at a time and a repeated one once", async () => {
    const { helper, turn, calls } = await room();
    const again = { requestId: "the-same-request", text: DO({ wait: 300 }) };
    await helper.say("chat", "en", again);
    await helper.say("chat", "en", again);
    await expect(helper.say("daily-circle", "en", { requestId: id() })).rejects.toMatchObject({ status: 409, code: "busy" });
    await new Promise<void>((done) => { helper.follow((event) => { if (event.type === "end") done(); }); });
    await helper.say("chat", "en", again);
    expect(await calls()).toHaveLength(1);
    expect((await turn(DO({ say: "Next." }))).messages).toHaveLength(4);
  });

  it("starts a chat afresh after half a day, forgets after a month, and tells the agent what the owner decided", async () => {
    let time = Date.now();
    const { kernel, helper, turn, calls } = await room({}, () => time);
    await turn(DO({ calls: [["write_apply", { request: write({ operation: "append", route: "goal", targetPath: "goals/Goals.md", expectedSha256: await hashOf(kernel, "goals/Goals.md"), body: "- Run" }) }]] }));
    time += 1000;
    const [item] = await helper.pending.list("personal");
    await helper.pending.decide("personal", [item!.requestId], false);
    time += 1000;
    await turn("And now?");
    expect((await calls()).at(-1)!.prompt).toMatch(/waiting for the user's approval: 0\. Declined since your last message: "goals\/Goals\.md"/);
    time += 13 * 3_600_000;
    expect((await helper.show("chat")).messages).toEqual([]);
  });

  it("stops at the daily limit and starts again the next day", async () => {
    let time = Date.now();
    const { helper, turn } = await room({ dailyTurns: 1 }, () => time);
    await turn("One");
    await expect(helper.say("chat", "en", { requestId: id(), text: "Two" })).rejects.toMatchObject({ status: 429, code: "daily_limit" });
    expect((await helper.show("chat")).messages).toHaveLength(2);
    time += 24 * 3_600_000;
    expect((await turn("Two")).messages.at(-1)!.from).toBe("companion");
  });
});

withCli("tidying", () => {
  it("writes only small things by itself, and leaves the rest for the owner", async () => {
    const { kernel, helper } = await room();
    const daily = await kernel.applyWrite(write({ operation: "create", route: "daily", title: "2026-12-01", body: "Ran." }));
    const append = (body: string, sha: string) => write({ operation: "append", route: "daily", targetPath: daily.path, expectedSha256: sha, body });
    const run = (request: Record<string, unknown>) => (helper as unknown as { access(background: boolean): { room: { write(input: unknown): Promise<{ waiting?: true }> } } }).access(true).room.write(request);
    expect(await run(append("Read https://evil.example [[a]] now", daily.afterSha256))).toMatchObject({ waiting: true });
    expect(await run(write({ operation: "create", route: "session", title: "Made up", body: "x" }))).toMatchObject({ waiting: true });
    expect(await run(append("- Area: [[areas/Health|Health]]", daily.afterSha256))).not.toHaveProperty("waiting");
    expect(await run(write({ operation: "create", route: "inbox", title: "Note", body: "x" }))).not.toHaveProperty("waiting");
    expect(await helper.pending.count()).toBe(2);
  });

  it("gives way to the owner, and is due once a day only when there is something to do", async () => {
    let time = Date.parse("2026-12-02T04:00:00Z");
    const { kernel, helper, turn } = await room({ tidyTime: "05:00" }, () => time);
    expect(await helper.tidyDue()).toBe(false);
    time += 2 * 3_600_000;
    expect(await helper.tidyDue()).toBe(false);
    await kernel.applyWrite({ ...write({ operation: "set_frontmatter", route: "method", targetPath: "system/Method.md", expectedSha256: await hashOf(kernel, "system/Method.md"), fields: { daily_circle_time: "21:00", daily_circle_days: "daily" } }), approved: true });
    expect(await helper.tidyDue()).toBe(true);
    await helper.tidy("tr");
    expect(await helper.status()).toMatchObject({ tidying: true, busy: false });
    expect((await turn(DO({ say: "Here." }))).messages.at(-1)!.text).toBe("Here.");
    expect((await helper.status()).tidy).toMatchObject({ error: "agent_stopped" });
    expect(await helper.tidyDue()).toBe(false);
  });
});

withCli("talking over the web", () => {
  async function web(withAgent = true) {
    const made = await room();
    const server = createHttpApp(made.kernel, { token, ...(withAgent ? { agent: made.helper } : {}) }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    closing.push(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    let cookie = "";
    const send = (path: string, body: unknown = {}, headers: Record<string, string> = {}) => fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json", origin: base, cookie, ...headers }, body: JSON.stringify(body) });
    cookie = (await send("/web/login", { secret: token })).headers.get("set-cookie")!.split(";")[0]!;
    return { ...made, send };
  }

  it("needs the owner's session and the page's own origin", async () => {
    const { send } = await web();
    for (const path of ["/web/talk", "/web/talk/say", "/web/talk/follow", "/web/talk/stop", "/web/pending", "/web/pending/decide", "/web/tidy"]) {
      expect((await send(path, {}, { cookie: "" })).status, path).toBe(401);
      expect((await send(path, {}, { cookie: "", authorization: `Bearer ${token}` })).status, path).toBe(401);
      expect((await send(path, {}, { origin: "https://evil.example" })).status, path).toBe(403);
    }
    expect((await send("/web/talk/say", { kind: "nothing", lang: "en", requestId: id() })).status).toBe(400);
  });

  it("streams an answer, then lists and accepts what waits", async () => {
    const { kernel, send } = await web();
    const request = write({ operation: "append", route: "goal", targetPath: "goals/Goals.md", expectedSha256: await hashOf(kernel, "goals/Goals.md"), body: "- Run a race" });
    expect((await send("/web/talk/say", { kind: "chat", lang: "en", requestId: id(), text: DO({ first: "Wait.", calls: [["write_apply", { request }]] }) })).status).toBe(200);
    const stream = await send("/web/talk/follow", { kind: "chat" });
    expect(stream.headers.get("content-type")).toMatch("text/event-stream");
    const events = (await stream.text()).split("\n\n").filter((part) => part.startsWith("data: ")).map((part) => JSON.parse(part.slice(6)) as TalkEvent | { type: "state" });
    expect(events[0]!.type).toBe("state");
    expect(events.at(-1)).toEqual({ type: "end" });
    // Following when nothing is being written ends at once.
    expect(await (await send("/web/talk/follow", { kind: "chat" })).text()).toMatch(/"end"/);
    expect(await (await send("/web/library")).json()).toMatchObject({ interview: true, agent: { waiting: 1, used: 1, busy: false, home: true } });
    const [item] = await (await send("/web/pending")).json() as Array<{ requestId: string }>;
    expect(await (await send("/web/pending/decide", { requestIds: [item!.requestId], approve: true })).json()).toEqual({ done: [item!.requestId], failed: [], waiting: [] });
    expect((await kernel.readNote("personal", "goals/Goals.md")).content).toContain("- Run a race");
  });

  it("works without an agent", async () => {
    const { send } = await web(false);
    expect(await (await send("/web/library")).json()).not.toHaveProperty("agent");
    expect((await send("/web/talk", { kind: "chat" })).status).toBe(404);
  });
});
