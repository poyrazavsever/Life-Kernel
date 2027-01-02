import { appendFile, chmod, mkdtemp, readFile, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AgentSchema, type AgentConfig, type LifeMentor, readCompanion } from "@life-mentor/core";
import { createHttpApp } from "../app.js";
import { session } from "../testkit.js";
import { RunDoor } from "./door.js";
import { RoomAgent, type TalkEvent } from "./room.js";
import { gemini } from "./gemini.js";
import { classify, commandFor, createReader, createRunner, RunError, stdinFor, type RunInput } from "./runner.js";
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

  it("runs Gemini through the real room door and writes without a waiting list", async () => {
    vi.stubEnv("LIFE_MENTOR_GEMINI_API_KEY", "fixture");
    const { kernel, turn } = await room({ runner: "gemini" });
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
    expect((await kernel.readNote("personal", "goals/Goals.md")).content).toContain("Practice.");
  });
});

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
describe("web search and files", () => {
  const input = { prompt: "Hi", system: "S", mcpUrl: "http://127.0.0.1:1/mcp" };
  const picture = { name: "a.png", type: "image/png" as const, data: PNG, path: "/tmp/a.png" };
  const args = (runner: "claude" | "codex", extra = {}) => commandFor(AgentSchema.parse({ runner }), { ...input, ...extra }).args;

  it("opens nothing but the search, and only when asked to", () => {
    const claude = args("claude", { web: true });
    expect(claude[claude.indexOf("--tools") + 1]).toBe("WebSearch");
    expect(claude[claude.indexOf("--allowedTools") + 1]).toBe("mcp__life-mentor,WebSearch");
    expect(args("codex", { web: true })).toContain("web_search=\"cached\"");
    const offer = { type: "system", subtype: "init", tools: ["WebSearch"], mcp_servers: [] }, on = { onText: vi.fn(), onTool: vi.fn() };
    expect(() => createReader("claude", on).read(offer)).toThrow(RunError);
    expect(() => createReader("claude", { ...on, web: true }).read(offer)).not.toThrow();
    expect(() => createReader("claude", { ...on, web: true }).read({ ...offer, tools: ["WebSearch", "WebFetch"] })).toThrow(RunError);
    createReader("codex", { ...on, web: true }).read({ type: "item.started", item: { type: "web_search" } });
    createReader("antigravity", { ...on, web: true }).read({ type: "tool", name: "search_web" });
    expect(on.onTool.mock.calls).toEqual([["web_search"], ["web_search"]]);
  });

  it("hands files over the way each program takes them", () => {
    expect(args("claude")).not.toContain("--input-format");
    expect(args("claude", { files: [picture] })).toContain("--input-format");
    expect(args("codex", { files: [picture] }).slice(0, 4)).toEqual(["exec", "--image", "/tmp/a.png", "--json"]);
    expect(args("codex", { files: [picture], session: "abc" }).slice(-5)).toEqual(["resume", "--image", "/tmp/a.png", "abc", "-"]);
    const sent = JSON.parse(stdinFor(AgentSchema.parse({ runner: "claude" }), { ...input, files: [picture, { ...picture, type: "application/pdf", name: "b.pdf" }] })) as { message: { content: Array<{ type: string }> } };
    expect(sent.message.content.map(({ type }) => type)).toEqual(["image", "document", "text"]);
    expect(stdinFor(AgentSchema.parse({ runner: "claude" }), input)).toBe("Hi");
    expect(JSON.parse(stdinFor(AgentSchema.parse({ runner: "antigravity" }), { ...input, web: true, files: [picture] }))).toMatchObject({ web: true, files: [{ name: "a.png", type: "image/png" }] });
  });

  it("gives Google's search the query alone, and Gemini its answer with sources", async () => {
    const { door, close } = await (async () => { const { kernel } = await session(), made = new RunDoor(); const run = await made.open(kernel, { mayTouch: async () => {}, write: async () => ({}) }); return { door: run, close: () => made.close() }; })();
    closing.push(close);
    const sent: Array<Record<string, unknown>> = [], onTool = vi.fn(), onText = vi.fn();
    const answers = [
      { content: { parts: [{ functionCall: { name: "web_search", args: { query: "capital of Australia" } } }] } },
      { content: { parts: [{ text: "Canberra." }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://a.example", title: "A" } }] } },
      { content: { parts: [{ text: "It is Canberra." }] } }
    ];
    const request = (async (_url: unknown, options: RequestInit) => { sent.push(JSON.parse(String(options.body)) as Record<string, unknown>); return Response.json({ candidates: [answers[sent.length - 1]] }); }) as typeof fetch;
    const run: RunInput = { prompt: "private note", system: "S", mcpUrl: door.url, mcpToken: door.token, cwd: ".", signal: new AbortController().signal, timeoutMs: 1000, web: true, files: [picture], onText, onTool };
    await gemini(run, "key", undefined, request);
    expect(JSON.stringify(sent[0])).toContain("inlineData");
    expect(sent[1]).toEqual({ contents: [{ role: "user", parts: [{ text: "capital of Australia" }] }], tools: [{ googleSearch: {} }] });
    expect(JSON.stringify(sent[2])).toContain("https://a.example");
    expect(onTool).toHaveBeenCalledWith("web_search");
    expect(onText).toHaveBeenCalledWith("It is Canberra.");
    const wrong = (async () => new Response('{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', { status: 400 })) as typeof fetch;
    await expect(gemini(run, "key", undefined, wrong)).rejects.toThrow("401");
  });
});

describe("conversations with files, over the web", () => {
  async function open(agent: Partial<AgentConfig> = {}) {
    const { kernel } = await session(), runs: RunInput[] = [];
    kernel.config.agent = AgentSchema.parse({ runner: "claude", ...agent });
    let lose = false;
    const helper = new RoomAgent(kernel, "personal", { run: async (input) => { runs.push(input); if (lose && input.session) throw new RunError("agent_failed", "lost"); input.onText("Seen."); return { session: "s" }; } });
    closing.push(() => helper.close());
    const server = createHttpApp(kernel, { token, agent: helper }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    closing.push(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    let cookie = "";
    const send = (path: string, body: unknown = {}, headers: Record<string, string> = {}) => fetch(`${base}/web/${path}`, { method: "POST", headers: { "content-type": "application/json", origin: base, cookie, ...headers }, body: Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body) });
    const upload = (name: string, data: Buffer, headers = {}) => send("talk/file", data, { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(name), ...headers });
    cookie = (await send("login", { secret: token })).headers.get("set-cookie")!.split(";")[0]!;
    const say = async (body: Record<string, unknown>) => {
      const answer = await (await send("talk/say", { kind: "chat", lang: "en", requestId: id(), ...body })).json() as { id: string };
      await (await send("talk/follow", { kind: "chat", id: answer.id })).text();
      return answer.id;
    };
    return { runs, send, upload, say, lose: () => { lose = true; }, picture: (file: string) => fetch(`${base}/web/talk/file/${file}`, { headers: { cookie } }) };
  }

  it("takes a file from the owner only, by its content, and shows only pictures", async () => {
    const { send, upload, picture } = await open();
    expect((await upload("a.png", PNG, { cookie: "" })).status).toBe(401);
    expect((await upload("a.png", PNG, { origin: "https://evil.example" })).status).toBe(403);
    expect(await (await upload("a.png", Buffer.from([0, 1, 2]))).json()).toMatchObject({ error: "file_kind" });
    expect((await upload("a.txt", Buffer.alloc(11 * 1024 * 1024, 65))).status).toBe(413);
    const kept = await (await upload("../ş\"x.png", PNG)).json() as { id: string; name: string };
    expect(kept).toMatchObject({ name: ".. ş x.png", type: "image/png", size: PNG.length });
    expect((await picture(kept.id)).headers.get("content-type")).toBe("image/png");
    const page = await (await upload("a.png", Buffer.from("<script>alert(1)</script>"))).json() as { id: string; type: string };
    expect(page.type).toBe("text/plain");
    expect((await picture(page.id)).status).toBe(404);
    expect((await picture("..%2F..%2Fusage")).status).toBe(404);
    expect((await send("talk/say", { kind: "chat", lang: "en", requestId: id(), files: ["11111111-2222-4333-8444-555555555555"] })).status).toBe(404);
  });

  it("sends a file once while the program remembers it, and again when it does not", async () => {
    const { runs, upload, say, lose } = await open();
    const { id: file } = await (await upload("a.png", PNG)).json() as { id: string };
    const talk = await say({ files: [file], web: false });
    expect(runs[0]).toMatchObject({ files: [{ name: "a.png" }] });
    expect(runs[0]!.web).toBeUndefined();
    expect(runs[0]!.prompt).toContain("a.png");
    await say({ text: "And now?", id: talk });
    expect(runs[1]).toMatchObject({ session: "s", web: true });
    expect(runs[1]!.files).toBeUndefined();
    lose();
    await say({ text: "Once more", id: talk });
    expect(runs[3]).toMatchObject({ files: [{ name: "a.png" }] });
    expect(runs[3]!.session).toBeUndefined();
  });

  it("lists earlier conversations and goes on with the one that was picked", async () => {
    const { runs, send, say } = await open({ web: false });
    const first = await say({ text: "About the garden" }), second = await say({ text: "About the trip", fresh: true });
    expect(second).not.toBe(first);
    expect(await (await send("talks")).json()).toMatchObject([{ id: second, title: "About the trip" }, { id: first, title: "About the garden" }]);
    expect(await say({ text: "More", id: first })).toBe(first);
    expect(await (await send("talk", { kind: "chat", id: first })).json()).toMatchObject({ messages: [{}, {}, { text: "More" }, {}] });
    expect((await send("talk", { kind: "chat", id: "11111111-2222-4333-8444-555555555555" })).status).toBe(404);
    // The settings close the search whatever the page asks for.
    expect(runs.every(({ web }) => !web)).toBe(true);
    expect(await (await send("library")).json()).toMatchObject({ agent: { web: false } });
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

  it("writes important notes without asking, under its own name, but never past a closed route", async () => {
    const { kernel, turn } = await room({ runner });
    kernel.config.vaults[0]!.routes.decision!.policy = "deny";
    const before = await kernel.readNote("personal", "goals/Goals.md");
    const talk = await turn(DO({ calls: [
      ["write_apply", { request: write({ operation: "append", route: "goal", targetPath: "goals/Goals.md", expectedSha256: before.sha256, body: "Run a marathon." }) }],
      ["write_apply", { request: write({ operation: "create", route: "decision", title: "No", body: "x", approved: true }) }]
    ] }));
    expect(talk.messages.at(-1)!.text).toContain("denied by policy");
    expect((await kernel.readNote("personal", "goals/Goals.md")).content).toContain("Run a marathon.");
    expect((await kernel.recentAudit(1))[0]).toMatchObject({ event: "write_applied", path: "goals/Goals.md", client: { name: runner === "claude" ? "Claude Code" : "Codex" } });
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
      const codex = await room({ web: false });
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
    expect(codex).toEqual(expect.arrayContaining(["--ignore-user-config", "read-only", "shell_tool", "web_search=\"disabled\"", "approval_policy=\"never\"", "skills.include_instructions=false", "include_environment_context=false"]));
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
    // The life mentor points to a room of its own for a subject; inside such a room, and with nobody reading, there is nothing to suggest.
    expect(prompt).toMatch(/Mentorluklar/);
    expect(systemPrompt({ companion: null, vaultId: "personal", lang: "tr", mentorship: { kind: "software" } })).not.toMatch(/Mentorluklar/);
    // The one character decides how every room teaches.
    expect(systemPrompt({ companion: readCompanion({ curiosity: 5, pace: 1 }), vaultId: "personal", lang: "tr", mentorship: { kind: "software" } })).toMatch(/Lead with questions.*one small idea at a time/);
    expect(systemPrompt({ companion: null, vaultId: "personal", lang: "tr", background: true })).not.toMatch(/Mentorluklar/);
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

  it("warns of mishearings when the message was dictated, and keeps that out of the conversation", async () => {
    const { helper, calls } = await room();
    await helper.say("chat", "en", { requestId: id(), text: DO({ say: "Hi." }), spoken: true });
    await new Promise<void>((done) => { if (!helper.follow((event) => { if (event.type === "end") done(); })) done(); });
    expect((await calls()).at(-1)!.prompt).toMatch(/dictated/);
    expect(JSON.stringify(await helper.show("chat"))).not.toMatch(/dictated/);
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

  it("starts a chat afresh after half a day, forgets after a month, and tells the agent what the owner undid", async () => {
    let time = Date.now();
    const { kernel, helper, turn, calls } = await room({}, () => time);
    await turn(DO({ calls: [["write_apply", { request: write({ operation: "append", route: "goal", targetPath: "goals/Goals.md", expectedSha256: await hashOf(kernel, "goals/Goals.md"), body: "- Run" }) }]] }));
    time += 1000;
    await appendFile(join(kernel.config.stateDir, "audit.jsonl"), `${JSON.stringify({ event: "write_undone", vaultId: "personal", path: "goals/Goals.md", at: new Date(time).toISOString() })}\n`);
    time += 1000;
    await turn("And now?");
    expect((await calls()).at(-1)!.prompt).toMatch(/undid your changes to these notes since your last message: "goals\/Goals\.md"/);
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
    for (const path of ["/web/talk", "/web/talk/draft", "/web/talks", "/web/talk/say", "/web/talk/follow", "/web/talk/stop", "/web/tidy", "/web/agent/model"]) {
      expect((await send(path, {}, { cookie: "" })).status, path).toBe(401);
      expect((await send(path, {}, { cookie: "", authorization: `Bearer ${token}` })).status, path).toBe(401);
      expect((await send(path, {}, { origin: "https://evil.example" })).status, path).toBe(403);
    }
    expect((await send("/web/talk/say", { kind: "nothing", lang: "en", requestId: id() })).status).toBe(400);
  });

  it("hands off only text, prevents stale edits and consumes a draft once across two sessions", async () => {
    const { send, helper } = await web();
    const cookie = (await send("/web/login", { secret: token })).headers.get("set-cookie")!.split(";")[0]!;
    const scope = { kind: "chat" };
    const url = "/web/talk/draft";
    const first = { ...scope, change: { expected: null, text: "First" } };
    const draft = await (await send(url, first)).json();
    expect(draft.version).toBeTruthy();
    expect(await (await send(url, first, { cookie })).json()).toEqual(draft);
    expect(await (await send(url, { kind: "onboarding" })).json()).toEqual({text:"",version:null});
    expect((await send(url, { ...scope, room:"../outside.md" })).status).toBe(404);
    expect((await send(url, { ...scope, change:{ expected:null,text:"x".repeat(8001) } })).status).toBe(400);
    const update = (text: string) => send(url, { ...scope, change: { expected: draft.version, text } }, {cookie});
    const edits = await Promise.all([update("A"),update("B")]);
    expect(edits.map(r=>r.status).sort()).toEqual([200,409]);
    const latest = await (await send(url,scope,{cookie})).json();
    const message = { ...scope, lang:"en", fresh:true, text:DO({say:"OK"}), requestId:id(), draftVersion:draft.version };
    expect((await send("/web/talk/say", message)).status).toBe(409);
    message.draftVersion=latest.version;
    const submit = () => send("/web/talk/say",message,{cookie}).then(r=>r.json());
    const [a,b] = await Promise.all([submit(),submit()]);
    expect(a.id).toBeTruthy();
    expect(b.id).toBe(a.id);
    expect((await (await send(url,scope)).json()).version).toBeNull();
    expect((await send("/web/talk/say",{...message,requestId:id()})).status).toBe(409);
    await expect.poll(async () => (await helper.status()).busy).toBe(false);
    expect((await submit()).messages.map((m:{from:string})=>m.from)).toEqual(["owner","companion"]);
    expect((await helper.status()).used).toBe(1);
    const scoped = await (await send(url,{...first,id:a.id})).json();
    expect(scoped.text).toBe("First");
    expect((await (await send(url,scope)).json()).text).toBe("");
  });

  it("streams an answer, and what it wrote is there at once", async () => {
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
    expect(await (await send("/web/library")).json()).toMatchObject({ interview: true, agent: { used: 1, busy: false, home: true } });
    expect((await kernel.readNote("personal", "goals/Goals.md")).content).toContain("- Run a race");
  });

  it("offers only the agent's own models, and keeps the choice", async () => {
    const { helper, send } = await web();
    helper.config.model = "configured";
    expect(await (await send("/web/agent/model", { model: "--sandbox" })).json()).toMatchObject({ error: "invalid" });
    expect(await (await send("/web/agent/model", { model: "configured" })).json()).toMatchObject({ id: "codex", model: "configured", models: [{ id: "configured" }] });
    expect((await send("/web/agent/model", { model: null })).status).toBe(200);
  });

  it("finds conversations by what was said in them, and hands over the notes a message points to", async () => {
    const { send, kernel, turn, helper } = await web();
    await turn(DO({ say: "Büyük plan: İstanbul'a taşınmak." }));
    const list = async (query: string) => (await send("/web/talks", { query })).json() as Promise<Array<{ found: string }>>;
    expect((await list("istanbul"))[0]!.found).toContain("İstanbul");
    expect(await list("ankara")).toEqual([]);
    await expect(helper.say("chat", "en", { requestId: id(), text: "x", notes: ["../../secret.md"] })).rejects.toMatchObject({ code: "not_found" });
    const file = join(kernel.config.vaults[0]!.path, "goals/Closed.md");
    await writeFile(file, "---\nprivacy: restricted\nai_access: explicit-only\n---\n\n# Closed\n");
    expect((await send("/web/talk/say", { kind: "chat", lang: "en", requestId: id(), text: "x", notes: ["goals/Closed.md"] })).status).toBe(404);
    await send("/web/talk/say", { kind: "chat", lang: "en", requestId: id(), text: DO({ say: "ok" }), notes: ["goals/Goals.md"] });
    expect((await helper.show("chat")).messages.filter(({ from }) => from === "owner").at(-1)!.notes).toMatchObject([{ path: "goals/Goals.md" }]);
  });

  it("works without an agent", async () => {
    const { send } = await web(false);
    expect(await (await send("/web/library")).json()).not.toHaveProperty("agent");
    expect((await send("/web/talk", { kind: "chat" })).status).toBe(404);
  });
});
