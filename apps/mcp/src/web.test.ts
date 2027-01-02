import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { describe, expect, it } from "vitest";
import { AgentSchema, Backups, PURPOSES, SLIDERS, startHistory, MENTORSHIP_KINDS } from "@life-mentor/core";
import { RoomAgent } from "./agent/room.js";
import { createHttpApp, type HttpAppOptions } from "./app.js";
import { session } from "./testkit.js";
import { LOOK_FIELDS, mountWeb } from "./web.js";

const token = "static-token-for-the-web-tests";
const ownerSecret = "owner-secret-for-the-web-tests";

it("offers every slider and purpose in the studio", async () => {
  const { STRINGS } = await import(new URL("../../web/public/strings.js", import.meta.url).href) as { STRINGS: Record<string, { sliders: object; purposes: object; rooms: { kinds: object; } }> };
  expect(Object.keys(STRINGS.en!.sliders)).toEqual([...SLIDERS]);
  expect(Object.keys(STRINGS.en!.purposes)).toEqual([...PURPOSES]);
  const { rooms } = STRINGS.en!;
  expect(Object.keys(rooms.kinds)).toEqual([...MENTORSHIP_KINDS]);
});

async function studio(options: Partial<HttpAppOptions> = {}) {
  const { kernel, root } = await session();
  const server = createHttpApp(kernel, { token, ...options }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const send = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}`, { method, redirect: "manual", headers: { "content-type": "application/json", ...(method === "GET" ? {} : { origin: base }), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const signIn = async (secret = token) => {
    const response = await send("POST", "/web/login", { secret });
    return { response, cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "" };
  };
  return { kernel, root, base, send, signIn, close: () => new Promise((resolve) => server.close(resolve)) };
}

type State = { companionSha256: string; methodSha256: string; name: string; settings: Record<string, number>; look: Record<string, string>; purposes: string[]; voice: string[] };
const look = { skin: "tan", hair: "bob", hair_color: "ginger", headwear: "none", headwear_color: "red", face: "round-glasses", top: "robe", top_color: "purple", bottom: "trousers", bottom_color: "ink", accessory: "owl", accessory_color: "yellow" };
const change = (state: State, extra: Record<string, unknown> = {}) => ({
  requestId: "11111111-aaaa", companionSha256: state.companionSha256, methodSha256: state.methodSha256,
  name: "Mavi", settings: { warmth: 5, directness: 1, humor: 3, talkativeness: 3, accountability: 3, outlook: 3, curiosity: 3, initiative: 3, structure: 3, pace: 3 }, look, purposes: ["learning", "life"], ...extra
});

describe("web sign-in", () => {
  it("serves the pages to anyone but no data without a session", async () => {
    const s = await studio();
    try {
      expect((await s.send("GET", "/")).headers.get("location")).toBe("/room/");
      const page = await s.send("GET", "/studio/");
      expect(page.status).toBe(200);
      expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect((await s.send("GET", "/web/companion")).status).toBe(401);
      expect((await s.send("PUT", "/web/companion", {})).status).toBe(401);
      // An API token is not a browser session, and a browser session is not an API token.
      expect((await s.send("GET", "/web/companion", undefined, { authorization: `Bearer ${token}` })).status).toBe(401);
      const { cookie } = await s.signIn();
      expect((await s.send("GET", "/web/companion", undefined, { cookie })).status).toBe(200);
      expect((await s.send("GET", "/v1/vaults", undefined, { cookie })).status).toBe(401);
    } finally { await s.close(); }
  });

  it("serves an app manifest whose icons and start page exist", async () => {
    const s = await studio();
    try {
      for (const folder of ["/room/", "/studio/"]) {
        const file = await s.send("GET", `${folder}app.webmanifest`);
        expect(file.headers.get("content-type")).toContain("application/manifest+json");
        const app = await file.json() as { start_url: string; icons: { src: string }[] };
        for (const path of [app.start_url, "apple-touch-icon.png", ...app.icons.map((icon) => icon.src)]) {
          expect((await s.send("GET", new URL(path, `http://library${folder}`).pathname)).status, path).toBe(200);
        }
      }
    } finally { await s.close(); }
  });

  it("refuses requests from another site", async () => {
    const s = await studio();
    try {
      const { cookie } = await s.signIn();
      for (const origin of ["https://evil.example", "null", ""]) {
        expect((await s.send("POST", "/web/login", { secret: token }, { origin })).status).toBe(403);
        expect((await s.send("PUT", "/web/companion", {}, { origin, cookie })).status).toBe(403);
      }
    } finally { await s.close(); }
  });

  it("sets a strict cookie, and signing out ends the session", async () => {
    const s = await studio();
    try {
      const { response, cookie } = await s.signIn();
      expect(response.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Strict/);
      await s.send("POST", "/web/logout", undefined, { cookie });
      expect((await s.send("GET", "/web/companion", undefined, { cookie })).status).toBe(401);
    } finally { await s.close(); }
  });

  it("takes only the owner secret when OAuth is on, over https only, and shares its lockout with the consent page", async () => {
    const s = await studio({ oauth: { publicUrl: new URL("https://memory.example.com"), ownerSecret, stateDir: "" } });
    try {
      const good = await s.signIn(ownerSecret);
      expect(good.response.headers.get("set-cookie")).toMatch(/^__Host-life-mentor=.*Secure$/);
      expect((await s.signIn(token)).response.status).toBe(401);
      for (let attempt = 0; attempt < 4; attempt += 1) await s.signIn("wrong");
      expect((await s.signIn(ownerSecret)).response.status).toBe(429);
      const log = await readFile(join(s.kernel.config.stateDir, "audit.jsonl"), "utf8");
      expect(log).toContain("web_login_failed");
      expect(log).not.toContain(token);
    } finally { await s.close(); }
  });
});

describe("companion studio", () => {
  it("saves the look, personality, and purposes to the vault, where agents hear the new voice", async () => {
    const s = await studio();
    try {
      const { cookie } = await s.signIn();
      const before = await (await s.send("GET", "/web/companion", undefined, { cookie })).json() as State;
      expect(before).toMatchObject({ name: "", look: {}, purposes: [], voice: [] });
      const saved = await s.send("PUT", "/web/companion", change(before), { cookie });
      expect(saved.status).toBe(200);
      const after = await saved.json() as State;
      expect(after).toMatchObject({ name: "Mavi", look, purposes: ["life", "learning"] });
      expect(await readFile(join(s.root, "personal/companion/Companion.md"), "utf8")).toContain('hair: "bob"');
      const bundle = await s.kernel.contextBundle("personal");
      expect(bundle.companion).toMatchObject({ name: "Mavi", voice: ["Be warm and familiar, like a close friend. (strongly)", "Raise problems gently and as questions. (strongly)"] });
      expect(bundle.purposes).toEqual(["life", "learning"]);

      // The same request again, or the same choices under a new one, writes nothing more.
      expect((await s.send("PUT", "/web/companion", change(before), { cookie })).status).toBe(200);
      expect((await s.send("PUT", "/web/companion", change(after, { requestId: "22222222-aaaa" }), { cookie })).status).toBe(200);
      expect((await s.kernel.recentAudit(50)).filter((event) => event.event === "write_applied")).toHaveLength(2);
    } finally { await s.close(); }
  });

  it("does not overwrite a companion that changed elsewhere, and refuses values it does not know", async () => {
    const s = await studio();
    try {
      const { cookie } = await s.signIn();
      const before = await (await s.send("GET", "/web/companion", undefined, { cookie })).json() as State;
      const put = async (body: unknown) => { const response = await s.send("PUT", "/web/companion", body, { cookie }); return [response.status, (await response.json() as { error?: string }).error]; };
      for (const bad of [{ name: "a: b\n---" }, { settings: { warmth: 9 } }, { look: { ...look, ai_access: "none" } }, { look: { ...look, hair: "../x" } }, { purposes: ["spying"] }]) {
        expect(await put(change(before, bad)), JSON.stringify(bad)).toEqual([400, "invalid"]);
      }
      expect((await put(change(before)))[0]).toBe(200);
      expect(await put(change(before, { requestId: "33333333-aaaa", name: "Other" }))).toEqual([409, "changed"]);
    } finally { await s.close(); }
  });

  it("stores exactly the look fields that the drawings and the example configs use", async () => {
    const repo = new URL("../../../", import.meta.url);
    const { DEFAULT_LOOK } = await import(new URL("apps/web/public/companion.js", repo).href) as { DEFAULT_LOOK: Record<string, string> };
    expect(Object.keys(DEFAULT_LOOK).sort()).toEqual([...LOOK_FIELDS].sort());
    for (const file of ["life-mentor.config.example.json", "life-mentor.config.docker.example.json"]) {
      const config = JSON.parse(await readFile(new URL(file, repo), "utf8"));
      expect(config.vaults[0].routes.companion.fields).toEqual(expect.arrayContaining([...LOOK_FIELDS]));
    }
  });
});

describe("library room", () => {
  const secretNote = "---\nid: s\ntype: note\nstatus: active\narea: life\nprivacy: private\nai_access: none\n---\n\n# Sealed letter\n\nneedle in the letter\n";

  it("shows closed notes to the signed-in owner only", async () => {
    const s = await studio();
    try {
      await writeFile(join(s.root, "personal/state/Letter.md"), secretNote, "utf8");
      const asks: Array<[string, unknown]> = [["library", {}], ["note", { path: "state/Letter.md" }], ["search", { query: "needle" }], ["map", {}], ["changes", {}], ["change", { requestId: "12345678" }], ["undo", { requestId: "12345678" }]];
      for (const [path, body] of asks) {
        expect((await s.send("POST", `/web/${path}`, body)).status, path).toBe(401);
        expect((await s.send("POST", `/web/${path}`, body, { authorization: `Bearer ${token}` })).status, path).toBe(401);
      }
      const { cookie } = await s.signIn();
      const ask = async (path: string, body: unknown) => { const response = await s.send("POST", `/web/${path}`, body, { cookie }); return { status: response.status, body: await response.json() }; };
      const { body: room } = await ask("library", {});
      expect(room.books).toContainEqual(expect.objectContaining({ path: "state/Letter.md", locked: "none" }));
      expect(room).toMatchObject({ vault: "personal", companion: { name: "" }, now: expect.any(String) });
      expect((await ask("library", { version: room.version, quiet: true })).body.books).toBeUndefined();
      expect((await ask("note", { path: "state/Letter.md" })).body).toMatchObject({ locked: "none", body: expect.stringContaining("needle") });
      expect((await ask("search", { query: "needle" })).body).toMatchObject([{ path: "state/Letter.md", locked: "none" }]);
      expect((await ask("note", { path: "state/Nothing.md" })).status).toBe(404);
      expect((await ask("note", { path: "../life-mentor.config.json" })).status).toBe(400);
      expect((await ask("library", { vault: "nobody" })).status).toBe(404);

      // The same text stays closed on every agent path.
      const agent = { authorization: `Bearer ${token}` };
      const found = await fetch(`${s.base}/v1/search`, { method: "POST", headers: { "content-type": "application/json", ...agent }, body: JSON.stringify({ query: "needle", includeRestricted: true }) });
      expect(await found.json()).toEqual([]);
    } finally { await s.close(); }
  });

  it("undoes a change for the owner once, and says no when the note moved on", async () => {
    const s = await studio();
    try {
      const vault = join(s.root, "personal");
      expect(await startHistory(vault)).toBe(true);
      s.kernel.config.vaults[0]!.history = "git";
      const write = async (requestId: string, body: string) => {
        const note = await s.kernel.readNote("personal", "state/Current State.md");
        const section = /^## (.+)$/m.exec(note.content)![1]!;
        await s.kernel.applyWrite({ requestId, vaultId: "personal", operation: "update_section", route: "state", targetPath: note.path, section, expectedSha256: note.sha256, body, source: "test", sourceDate: "2026-10-01" });
      };
      await write("room-undo-0001", "Alpha.");
      await write("room-undo-0002", "Beta.");
      const { cookie } = await s.signIn();
      const undo = (requestId: string, headers = {}) => s.send("POST", "/web/undo", { requestId }, { cookie, ...headers });
      expect((await undo("room-undo-0002", { origin: "https://evil.example" })).status).toBe(403);
      expect((await undo("room-undo-0001")).status).toBe(409);
      const done = await undo("room-undo-0002");
      expect(done.status).toBe(200);
      expect(await done.json()).toMatchObject({ undone: true, undoable: false });
      expect(await readFile(join(vault, "state/Current State.md"), "utf8")).toContain("Alpha.");
      expect((await undo("room-undo-0002")).status).toBe(409);
      expect((await undo("room-undo-9999")).status).toBe(404);
    } finally { await s.close(); }
  });
});

describe("backup", () => {
  it("shows the owner a copy with its own changes, asks, and brings both sides together", async () => {
    const s = await studio();
    try {
      await startHistory(join(s.root, "personal"));
      const { cookie } = await s.signIn(), post = (path: string, body: unknown = {}) => s.send("POST", `/web/backup${path}`, body, { cookie });
      for (const path of ["", "/now", "/resolve"]) expect((await s.send("POST", `/web/backup${path}`, {})).status).toBe(401);
      expect(await (await post("")).json()).toEqual({ vaultId: "personal", connected: false });
      expect(await (await post("/now")).json()).toMatchObject({ error: "backup_not_connected" });
      const copy = join(s.root, "copy"), other = join(s.root, "other"), git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { encoding: "utf8" });
      await new Backups(s.kernel).connect("personal", copy);
      git("clone", "--quiet", copy, other);
      await writeFile(join(other, "Laptop.md"), "# From the laptop\n");
      git("-C", other, "add", "--all");
      git("-C", other, "commit", "--quiet", "-m", "laptop");
      git("-C", other, "push", "--quiet");
      await writeFile(join(s.root, "personal/Here.md"), "# From here\n");
      const { problem } = await (await post("/now")).json() as { problem: { commit: string } };
      expect(problem).toMatchObject({ code: "diverged", commits: 1, conflicts: [] });
      expect((await post("/resolve", { keep: "here", commit: "0".repeat(40) })).status).toBe(409);
      expect(await (await post("/resolve", { keep: "here", commit: problem.commit })).json()).not.toHaveProperty("problem");
      expect(await readFile(join(s.root, "personal/Laptop.md"), "utf8")).toBe("# From the laptop\n");
      expect(git("-C", copy, "show", "main:Here.md")).toBe("# From here\n");
    } finally { await s.close(); }
  });
});

describe("putting an agent in the room", () => {
  const without = async (work: () => Promise<void>) => {
    const { PATH } = process.env;
    process.env.PATH = "";
    try { await work(); } finally { process.env.PATH = PATH; }
  };

  it("is for the signed-in owner, on a server that allows it, and takes only a known name", async () => {
    const s = await studio();
    try {
      expect((await s.send("POST", "/web/agent", {})).status).toBe(401);
      expect((await s.send("POST", "/web/agent/choose", { runner: "claude" })).status).toBe(401);
      const { cookie } = await s.signIn();
      expect((await s.send("POST", "/web/agent/choose", { runner: "claude" }, { cookie, origin: "https://evil.example" })).status).toBe(403);
      for (const body of [{ runner: "bash" }, { runner: "claude", command: "/bin/sh" }]) expect((await s.send("POST", "/web/agent/choose", body, { cookie })).status).toBe(400);
      expect((await s.send("POST", "/web/agent/choose", { runner: "claude" }, { cookie })).status).toBe(404);
    } finally { await s.close(); }
  });

  it("does not choose a program that is not on the server", async () => {
    let chosen = 0;
    const s = await studio({ chooseAgent: async () => { chosen += 1; throw new Error("not reached"); } });
    try {
      const { cookie } = await s.signIn();
      await without(async () => {
        const found = await (await s.send("POST", "/web/agent", {}, { cookie })).json() as { chosen: null; choice: boolean; agents: { runner: string; installed: boolean }[] };
        expect(found).toMatchObject({ chosen: null, choice: true, agents: [{ runner: "claude", installed: false }, { runner: "codex", installed: false }, { runner: "gemini", installed: true }, { runner: "antigravity" }] });
        const response = await s.send("POST", "/web/agent/choose", { runner: "claude" }, { cookie });
        expect([response.status, (await response.json() as { error: string }).error]).toEqual([409, "agent_missing"]);
      });
      expect(chosen).toBe(0);
    } finally { await s.close(); }
  });

  it.skipIf(process.platform === "win32")("starts the one the owner picked, once", async () => {
    const s = await studio({ chooseAgent: async (runner) => { s.kernel.config.agent = AgentSchema.parse({ runner }); return new RoomAgent(s.kernel, "personal", {}); } });
    const bin = await mkdtemp(join(tmpdir(), "life-mentor-bin-")), { PATH } = process.env;
    await writeFile(join(bin, "claude"), "#!/bin/sh\ncase \"$1\" in --version) echo 2.0.0;; *) echo '{\"loggedIn\": true}';; esac\n", { mode: 0o755 });
    process.env.PATH = `${bin}:${PATH}`;
    try {
      const { cookie } = await s.signIn();
      expect(await (await s.send("POST", "/web/agent/choose", { runner: "claude" }, { cookie })).json()).toEqual({ chosen: "claude" });
      expect((await s.send("POST", "/web/agent/choose", { runner: "codex" }, { cookie })).status).toBe(409);
      expect(await (await s.send("POST", "/web/agent", {}, { cookie })).json()).toMatchObject({ chosen: "claude" });
    } finally { process.env.PATH = PATH; await s.close(); }
  });
});

describe("web session", () => {
  it("ends after half a day without use, even while a forgotten tab keeps refreshing", async () => {
    let now = Date.parse("2026-10-01T08:00:00Z");
    const { kernel } = await session();
    const app = express();
    app.use(express.json());
    mountWeb(app, kernel, { secret: token, now: () => now });
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const post = (path: string, body: unknown, cookie = "") => fetch(`${base}/web/${path}`, { method: "POST", headers: { "content-type": "application/json", origin: base, cookie }, body: JSON.stringify(body) });
    try {
      const cookie = (await post("login", { secret: token })).headers.get("set-cookie")!.split(";")[0]!;
      for (let hour = 0; hour < 12; hour += 1) { now += 3_600_000; expect((await post("library", { quiet: true }, cookie)).status).toBe(200); }
      now += 1000;
      expect((await post("library", { quiet: true }, cookie)).status).toBe(401);
    } finally { await new Promise((resolve) => server.close(resolve)); }
  });
});

it("lets a signed-in owner preview, save and retry a plan without a running agent", async () => {
  const s = await studio();
  try {
    const path = "/web/plan";
    const { cookie } = await s.signIn();
    expect((await s.send("GET", path)).status).toBe(401);
    expect((await s.send("POST", path, {})).status).toBe(401);
    const post = (body: unknown) => s.send("POST", path, body, { cookie });
    const list = async () => (await s.send("GET", path, undefined, { cookie })).json();
    const request = { requestId: "plan-web-01", sourceDate: (await list()).sourceDate, kind: "goal", title: "Test goal", text: "Publish a project" };
    expect((await post({ request: { ...request, vaultId: "work" } })).status).toBe(400);
    const preview = await (await post({ request })).json();
    expect(preview.preview).toContain("mentor-room");
    expect((await list()).goals).toEqual([]);
    const result = await (await post({ request, apply: true })).json();
    expect(result.appliedAt).toBeTruthy();
    expect((await (await post({ request, apply: true })).json()).replayed).toBe(true);
    expect((await list()).goals).toEqual([{ title: request.title, path: result.path, sha256: result.afterSha256 }]);
  } finally { await s.close(); }
});

it("shows the same weekly remainder in the signed-in library and calendar", async () => {
  const s = await studio();
  try {
    const { cookie } = await s.signIn();
    const get = async () => (await s.send("POST", "/web/week", { vaultId: "personal", lang: "tr" }, { cookie })).json();
    const first = await get();
    const request = { vaultId: "personal", date: first.date, requestId: "web-week-test", change: { type: "block", id: "one", date: first.date, start: "19:00", minutes: 45 } };
    expect((await s.send("POST", "/web/week/save", request)).status).toBe(401);
    expect((await s.send("POST", "/web/week/save", request, { cookie })).status).toBe(200);
    const calendar = await get();
    expect(calendar.remainingMinutes).toBe(45);
    const auth = { authorization: "Bearer " + token };
    const args = { vaultId: "personal", date: first.date };
    expect((await s.send("POST", "/v1/week", args, auth)).status).toBe(403);
    // The REST client is a separate non-browser process with bearer auth and no browser origin.
    const rest = async (path: string, body: unknown) => {
      const response = await fetch(s.base + path, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(body) });
      expect(response.status).toBe(200);
      return response.json();
    };
    expect((await rest("/v1/week", args)).sha256).toBe(calendar.sha256);
    const meeting = { vaultId: args.vaultId, ritual: "morning-plan" };
    const agenda = async () => (await (await s.send("POST", "/web/meeting", meeting, { cookie })).json()).meeting;
    const draft = { ...args, ...meeting, requestId: "meeting-web", expectedSha256: (await agenda()).sha256, outcome: "First task", complete: false };
    expect((await s.send("POST", "/web/meeting/save", draft)).status).toBe(401);
    expect((await s.send("POST", "/web/meeting/save", draft, { cookie })).status).toBe(200);
    const saved = (await rest("/v1/rituals/agenda", meeting)).meeting;
    expect(saved.status).toBe("draft");
    const close = { request: { ...draft, requestId: "meeting-rest", expectedSha256: saved.sha256, next: "Practise", complete: true } };
    const proposed = await rest("/v1/rituals/preview", close);
    expect((await rest("/v1/rituals/apply", close)).afterSha256).toBe(proposed.afterSha256);
    expect((await agenda()).status).toBe("done");
    const cancel = { request: { ...args, requestId: "rest-cancel", expectedSha256: calendar.sha256, change: { type: "cancel", id: "one" } } };
    const preview = await rest("/v1/week/preview", cancel);
    expect(preview.preview).toContain("cancel");
    expect((await (await s.send("POST", "/web/library", {}, { cookie })).json()).week).toEqual({ remaining: 45, sha256: calendar.sha256 });
    expect((await rest("/v1/week/apply", cancel)).afterSha256).toBe(preview.afterSha256);
    expect((await get()).remainingMinutes).toBe(0);
  } finally { await s.close(); }
});

it("shares a reviewed placement between the signed-in roadmap and REST without exposing keys", async () => {
  const s = await studio();
  try {
    const { cookie } = await s.signIn();
    const vaultId = "personal", date = "2027-01-04";
    const create = (route: string, body: string) => s.kernel.applyWrite({ vaultId, source: "fixture", sourceDate: date,
      route, operation: "create", requestId: "place-test-" + route, title: "Interview", body, approved: true });
    const goal = await create("goal", "Interview");
    const room = await create("mentorship", "## Roadmap\n\n## Notes");
    const query = { vaultId, roomPath: room.path, lang: "en" };
    const request = { ...query, lang: undefined, date, requestId: "place-web-01", expectedSha256: room.afterSha256,
      change: { type: "place", lang: "en", track: "english", answers: ["works", "led"], goalPath: goal.path } };
    const rest = async (path: string, body: unknown) => {
      const response = await fetch(s.base + "/v1/learning" + path, { method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: JSON.stringify(body) });
      expect(response.status).toBe(200);
      return response.json();
    };
    expect((await s.send("POST", "/web/learning", query)).status).toBe(401);
    expect((await s.send("POST", "/web/learning/save", { request, apply: true })).status).toBe(401);
    const view = await (await s.send("POST", "/web/learning", query, { cookie })).json();
    expect(view.goals[0].path).toBe(goal.path);
    expect(JSON.stringify(view)).not.toContain("accepted");
    const preview = await (await s.send("POST", "/web/learning/save", { request, apply: false }, { cookie })).json();
    expect(preview.proposal.next.title).toBe("Interview in English");
    expect((await rest("/preview", { request })).proposal).toEqual(preview.proposal);
    expect((await rest("", query)).empty).toBe(true);
    const applied = await (await s.send("POST", "/web/learning/save", { request, apply: true }, { cookie })).json();
    expect(applied.afterSha256).toBe(preview.afterSha256);
    const scoped = await fetch(s.base + "/v1/context", { method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ vaultId, goalPath: goal.path, date }) });
    expect(scoped.status).toBe(200);
    const bundle = await scoped.json();
    expect(bundle.notes).toMatchObject([{ path: goal.path }, { path: room.path, sourceDate: date, sha256: applied.afterSha256 }]);
    expect(bundle.notes[1].content).toContain("Interview in English");
    expect(bundle.notes[1].content).not.toContain("mentor-path-v1");
    const plan = await rest("", query);
    expect(plan.plan.verified).toBe(false);
    const library = async (data: object) => (await s.send("POST", "/web/library", data, { cookie })).json();
    const initial = await library({});
    expect(initial.overview.goals).toContainEqual({ path: goal.path, title: "Interview" });
    expect(initial.overview.rooms).toContainEqual(expect.objectContaining({ path: room.path, goalPath: goal.path,
      stages: expect.arrayContaining([expect.objectContaining({ id: plan.plan.next.id, status: "open", latest: null })]) }));
    expect(JSON.stringify(initial.overview)).not.toMatch(/mentor-path-v1|accepted|## Notes/);
    const version = initial.version;
    expect((await library({ version, day: initial.overview.date })).overview).toBeUndefined();
    expect((await library({ version, day: "2001-01-01" })).overview).toEqual(initial.overview);
    const skip = { ...request, requestId: "skip-rest-01", expectedSha256: plan.sha256, change: { type: "skip", id: plan.plan.next.id, confirmed: true } };
    expect((await rest("/apply", { request: skip })).appliedAt).toBeTruthy();
    expect((await (await s.send("POST", "/web/learning", query, { cookie })).json()).plan.next).toBeNull();
  } finally { await s.close(); }
});
