import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createHttpApp, type HttpAppOptions } from "./app.js";
import { session } from "./testkit.js";
import { LOOK_FIELDS } from "./web.js";

const token = "static-token-for-the-web-tests";
const ownerSecret = "owner-secret-for-the-web-tests";

async function studio(options: Partial<HttpAppOptions> = {}) {
  const { kernel, root } = await session();
  const server = createHttpApp(kernel, { token, ...options }).listen(0);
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
  name: "Mavi", settings: { warmth: 5, directness: 1, humor: 3, talkativeness: 3, accountability: 3, outlook: 3 }, look, purposes: ["learning", "life"], ...extra
});

describe("web sign-in", () => {
  it("serves the pages to anyone but no data without a session", async () => {
    const s = await studio();
    try {
      expect((await s.send("GET", "/")).headers.get("location")).toBe("/studio/");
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
