import { spawn } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createHttpApp } from "./app.js";
import { session } from "./testkit.js";

const token = "static-token-for-the-link-tests";

/** A stand-in for Claude Code: it keeps what it was given and answers with a summary that repeats the conversation. */
const STAND_IN = `#!${process.execPath}
const { appendFileSync, existsSync } = require("node:fs");
let input = "";
process.stdin.on("data", (chunk) => { input += chunk; }).on("end", () => {
  appendFileSync(process.env.STAND_IN_LOG, JSON.stringify({ input, inner: process.env.LIFE_MENTOR_LINK_RUN, host: process.env.CLAUDE_CODE_OAUTH_TOKEN }) + "\\n");
  if (existsSync(process.env.STAND_IN_LOG + ".signed-out")) return console.log(JSON.stringify({ type: "result", is_error: true, result: "Not logged in" }));
  const said = [...input.matchAll(/^AI: (.*)$/gm)].map((match) => match[1]);
  console.log(JSON.stringify({ type: "result", result: JSON.stringify(input.includes("just a test") ? { skip: true } : { title: "Work on the task", done: said, decided: ["Keep it simple"], next: "Ship it" }) }));
});
`;

async function server() {
  const { kernel, call } = await session();
  let app = createHttpApp(kernel, { token }).listen(0);
  await new Promise((resolve) => app.once("listening", resolve));
  const { port } = app.address() as AddressInfo, base = `http://127.0.0.1:${port}`;
  const send = (path: string, body: unknown, headers: Record<string, string> = {}) => fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  const login = await send("/web/login", { secret: token }, { origin: base });
  const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
  const web = async (path: string, body: unknown = {}) => (await send(`/web/${path}`, body, { origin: base, cookie })).json();
  const stop = () => new Promise<void>((resolve) => { app.close(() => resolve()); app.closeAllConnections(); });
  const start = async () => { app = createHttpApp(kernel, { token }).listen(port); await new Promise((resolve) => app.once("listening", resolve)); };
  return { kernel, call, base, send, web, stop, start };
}

/** A computer with its own home folder and one project folder. */
async function computer(project: string) {
  const home = await realpath(await mkdtemp(join(tmpdir(), "life-mentor-computer-")));
  const folder = join(home, "code", project), log = join(home, "stand-in.log"), cli = join(home, "claude-stand-in");
  await mkdir(join(folder, "src"), { recursive: true });
  await mkdir(join(home, ".claude"));
  await writeFile(cli, STAND_IN);
  await chmod(cli, 0o755);
  const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, LANG: "en_US.UTF-8", LIFE_MENTOR_LINK_CLAUDE: cli, STAND_IN_LOG: log, CLAUDE_CODE_OAUTH_TOKEN: "from-the-app" };
  const run = (args: string[], options: { input?: string; cwd?: string } = {}) => new Promise<{ code: number | null; out: string }>((resolve) => {
    const child = spawn(process.execPath, args, { cwd: options.cwd ?? folder, env });
    let out = "";
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.stderr.on("data", (chunk) => { out += chunk; });
    child.on("close", (code) => resolve({ code, out }));
    child.stdin.end(options.input ?? "");
  });
  const link = join(home, ".life-mentor/link.mjs");
  const jobs = () => readdir(join(home, ".life-mentor/jobs")).catch(() => []);
  /** End a session the way Claude Code does: through the command in its settings. Resolves when the background work is over. */
  const end = async (id: string, turns: Array<[string, string]>, cwd = folder) => {
    const transcript = join(home, `${id}.jsonl`);
    await writeFile(transcript, turns.flatMap(([user, ai]) => [{ type: "user", message: { content: user } }, { type: "assistant", message: { content: [{ type: "text", text: ai }] } }]).map((line) => JSON.stringify(line)).join("\n"));
    const settings = JSON.parse(await readFile(join(home, ".claude/settings.json"), "utf8"));
    const [, , script, , tool] = /^"(.+)" "(.+)" (hook) (.+)$/.exec(settings.hooks.SessionEnd.at(-1).hooks[0].command)! as unknown as [string, string, string, string, string];
    const result = await run([script, "hook", tool], { cwd, input: JSON.stringify({ hook_event_name: "SessionEnd", session_id: id, transcript_path: transcript, cwd, reason: "other" }) });
    return result;
  };
  const settled = async () => { await expect.poll(async () => (await jobs()).length + (await readdir(join(home, ".life-mentor"))).filter((name) => name === "work.lock").length, { timeout: 15_000, interval: 50 }).toBe(0); };
  return { home, folder, log, link, run, end, jobs, settled };
}

describe("connections over HTTP", () => {
  it("gives keys that open nothing else, and lets no web page in", async () => {
    const s = await server();
    try {
      expect((await s.send("/web/links/code", {}, { origin: s.base })).status).toBe(401);
      const { code } = await s.web("links/code");
      const { key } = await (await s.send("/v1/link/pair", { code, device: "Laptop" })).json();
      const project = await (await s.send("/v1/link/projects", { name: "Atlas" }, { authorization: `Bearer ${key}` })).json();
      for (const bearer of [key, project.key]) {
        expect((await fetch(`${s.base}/v1/vaults`, { headers: { authorization: `Bearer ${bearer}` } })).status).toBe(401);
        expect((await s.send("/v1/capture", { text: "x" }, { authorization: `Bearer ${bearer}` })).status).toBe(401);
        expect((await s.send("/mcp", {}, { authorization: `Bearer ${bearer}` })).status).toBe(401);
      }
      expect((await s.send("/v1/link/sessions", {}, { authorization: `Bearer ${token}` })).status).toBe(401);
      expect((await s.send("/v1/link/pair", { code: "x" }, { origin: "https://evil.example" })).status).toBe(403);
      expect(JSON.stringify(await s.web("links"))).not.toMatch(/lm[dp]_|hash/);
    } finally { await s.stop(); }
  });

  it("locks out an address that guesses codes", async () => {
    const s = await server();
    try {
      for (let count = 0; count < 5; count += 1) expect((await s.send("/v1/link/pair", { code: "AAAAA-AAAAA" })).status).toBe(401);
      expect((await s.send("/v1/link/pair", { code: (await s.web("links/code")).code })).status).toBe(429);
    } finally { await s.stop(); }
  });
});

// The stand-in is a script with a shebang line, which Windows cannot start.
describe.skipIf(process.platform === "win32")("the program on a computer", () => {
  it("connects two computers with one command each, and files every session once", async () => {
    const s = await server();
    try {
      const [mac, office] = await Promise.all([computer("atlas"), computer("shop")]);
      const program = await (await fetch(`${s.base}/link.mjs`)).text();
      for (const [machine, name] of [[mac, "MacBook"], [office, "Office PC"]] as const) {
        const { code } = await s.web("links/code");
        const connected = await machine.run(["--input-type=module", "-", "connect", "--server", s.base, "--code", code, "--device", name, "--only"], { input: program });
        expect(connected.out).toContain(`Connected as "${name}"`);
        expect(connected.code).toBe(0);
      }
      const secret = `ghp_${"a1B2c3D4e5F6g7H8"}`;
      expect(await mac.end("mac-1", [[`The key is ${secret}`, "Built the login screen"]])).toEqual({ code: 0, out: "" });
      expect((await office.end("office-1", [["Fix it\n```js\nleak()\n```", "Fixed the checkout"]], join(office.folder, "src"))).code).toBe(0);
      await Promise.all([mac.settled(), office.settled()]);
      // The same session ends again without anything new, and one goes on.
      await mac.end("mac-1", [[`The key is ${secret}`, "Built the login screen"]]);
      await office.end("office-1", [["Fix it", "Fixed the checkout"], ["And test", "Tested the checkout"]]);
      // Neither a trivial session nor one outside the project is recorded.
      await mac.end("mac-2", [["just a test", "ok"]]);
      await mac.end("mac-3", [["private", "Something private"]], mac.home);
      await Promise.all([mac.settled(), office.settled()]);

      const given = await readFile(mac.log, "utf8") + await readFile(office.log, "utf8");
      expect(given).not.toMatch(/ghp_|leak\(\)|Something private|from-the-app/);
      expect(given.split("\n").filter(Boolean).every((line) => JSON.parse(line).inner === "1")).toBe(true);

      const week = await s.call("ritual_agenda", { vaultId: "personal", ritual: "weekly-review" });
      expect(week.sessions.items.map(({ source, completed }: Record<string, string>) => [source, completed]).sort()).toEqual([
        ["atlas, MacBook, Claude Code", "- Built the login screen"], ["shop, Office PC, Claude Code", "- Fixed the checkout\n- Tested the checkout"]
      ]);
      const devices = await s.web("links");
      expect(devices.map(({ name, projects }: { name: string; projects: Array<{ name: string; sessions: number }> }) => [name, projects.map((project) => [project.name, project.sessions])])).toEqual([["MacBook", [["atlas", 1]]], ["Office PC", [["shop", 1]]]]);
      // What other computers sent does not count as having met the companion.
      expect((await s.web("library")).interview).toBe(true);
    } finally { await s.stop(); }
  });

  it("keeps a summary while the server or the AI tool is away, and sends it later", async () => {
    const s = await server();
    try {
      const mac = await computer("atlas");
      const { code } = await s.web("links/code");
      await mac.run(["--input-type=module", "-", "connect", "--server", s.base, "--code", code, "--only"], { input: await (await fetch(`${s.base}/link.mjs`)).text() });
      await writeFile(`${mac.log}.signed-out`, "");
      await mac.end("one", [["Do it", "Did it"]]);
      await expect.poll(async () => JSON.parse((await mac.run([mac.link, "status"])).out).waiting[0]?.error, { timeout: 15_000 }).toContain("Not logged in");
      await rm(`${mac.log}.signed-out`);
      await expect.poll(async () => readdir(join(mac.home, ".life-mentor")).then((names) => names.includes("work.lock"))).toBe(false);
      await s.stop();
      expect((await mac.run([mac.link, "send"])).out).toContain("0 sent, 1 waiting");
      await s.start();
      const calls = (await readFile(mac.log, "utf8")).split("\n").length;
      expect((await mac.run([mac.link, "send"])).out).toContain("1 sent, 0 waiting");
      // The summary that was already written is the one that is sent.
      expect((await readFile(mac.log, "utf8")).split("\n")).toHaveLength(calls);
      expect((await s.call("note_list", { vaultId: "personal", type: "session" }))).toHaveLength(1);
    } finally { await s.stop(); }
  });

  it("changes only its own hook in the settings and leaves nothing behind", async () => {
    const s = await server();
    try {
      const mac = await computer("atlas"), settings = join(mac.home, ".claude/settings.json");
      const theirs = { model: "opus", hooks: { SessionEnd: [{ hooks: [{ type: "command", command: "say bye" }] }] } };
      await writeFile(settings, JSON.stringify(theirs));
      const program = await (await fetch(`${s.base}/link.mjs`)).text();
      const connect = async (cwd = mac.folder) => mac.run(["--input-type=module", "-", "connect", "--server", s.base, "--code", (await s.web("links/code")).code, "--only"], { input: program, cwd });
      expect((await connect(mac.home)).out).toContain("not in your home folder");
      expect((await connect()).code).toBe(0);
      expect((await connect()).out).toContain("This computer is connected to");
      const other = join(mac.home, "code/second");
      await mkdir(other);
      expect((await mac.run([mac.link, "add", "--project", "Second"], { cwd: other })).out).toContain("Second");
      expect(JSON.parse((await mac.run([mac.link, "status"])).out)).toMatchObject({ hooks: { claude: true }, projects: [{ name: "atlas" }, { name: "Second" }] });
      expect((await mac.run([mac.link, "remove"], { cwd: other })).code).toBe(0);
      expect((await s.web("links"))[0].projects).toHaveLength(1);
      // The owner disconnects in the library: the next session finds out and the project is forgotten.
      const [device] = await s.web("links");
      await s.web("links/remove", { deviceId: device.id });
      await mac.end("late", [["Do it", "Did it"]]);
      await mac.settled();
      expect(JSON.parse((await mac.run([mac.link, "status"])).out).projects).toEqual([]);
      expect((await mac.run([mac.link, "disconnect"])).code).toBe(0);
      expect(JSON.parse(await readFile(settings, "utf8"))).toEqual(theirs);
      expect((await s.call("note_list", { vaultId: "personal", type: "session" }))).toHaveLength(0);
    } finally { await s.stop(); }
  });

  it("records every project of a computer that is connected once, except the ones left out", async () => {
    const s = await server();
    try {
      const mac = await computer("atlas"), at = async (...parts: string[]) => { const path = join(mac.home, ...parts); await mkdir(path, { recursive: true }); return path; };
      const { code } = await s.web("links/code");
      const connected = await mac.run(["--input-type=module", "-", "connect", "--server", s.base, "--code", code, "--device", "MacBook"], { input: await (await fetch(`${s.base}/link.mjs`)).text(), cwd: mac.home });
      expect(connected.out).toContain("Every project on this computer");
      const status = async () => JSON.parse((await mac.run([mac.link, "status"])).out);
      const names = async () => (await s.web("links"))[0].projects.map(({ name }: { name: string }) => name);
      const client = await at("client");
      expect((await mac.run([mac.link, "exclude"], { cwd: client })).out).toContain("Nothing is sent from");

      await mac.end("a", [["Do it", "Built atlas"]]);
      await mac.end("b", [["Do it", "Client secret"]], await at("client", "app"));
      await mac.end("c", [["Do it", "At home"]], mac.home);
      await mac.settled();
      await mac.end("d", [["Do it", "Built the other atlas"]], await at("old", "atlas"));
      await mac.end("e", [["just a test", "ok"]], await at("trial"));
      await mac.settled();
      // Two folders of one name are two projects; a folder with nothing to tell is not named to the server.
      expect(await names()).toEqual(["atlas", "atlas old"]);
      expect(await readFile(mac.log, "utf8")).not.toMatch(/Client secret|At home/);

      // A project the owner removes in the library does not come back with its next session.
      const [device] = await s.web("links");
      await s.web("links/remove", { deviceId: device.id, projectId: device.projects[0].id });
      await mac.end("f", [["Do it", "More atlas"]]);
      await mac.settled();
      await mac.end("g", [["Do it", "Even more atlas"]]);
      await mac.settled();
      expect(await names()).toEqual(["atlas old"]);
      expect((await status()).excluded).toEqual([client, mac.folder]);
      expect((await mac.run([mac.link, "include", mac.folder])).code).toBe(0);
      await mac.end("h", [["Do it", "Back to atlas"]]);
      await mac.settled();
      expect(await names()).toEqual(["atlas old", "atlas"]);

      // When the computer is removed, nothing is sent any more.
      await s.web("links/remove", { deviceId: device.id });
      await mac.end("i", [["Do it", "Something new"]], await at("new"));
      await mac.settled();
      expect(await status()).toMatchObject({ all: false, projects: [] });
      expect(await s.web("links")).toEqual([]);
    } finally { await s.stop(); }
  });

  it("refuses an open address unless the owner allows it", async () => {
    const mac = await computer("atlas"), s = await server();
    try {
      const program = await (await fetch(`${s.base}/link.mjs`)).text();
      expect((await mac.run(["--input-type=module", "-", "connect", "--server", "http://library.example", "--code", "X"], { input: program })).out).toContain("not https");
    } finally { await s.stop(); }
  });
});
