import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { createHttpApp } from "./app.js";
import { Ear, spell } from "./ear.js";
import { session } from "./testkit.js";

const closing: Array<() => Promise<unknown>> = [];
afterEach(async () => { for (const close of closing.splice(0).reverse()) await close(); });

/** Stands in for the Python helper: the same lines in, the same lines out. */
const FAKE = `
let rest = Buffer.alloc(0), ask = null;
process.stdout.write(JSON.stringify({ ready: true }) + "\\n");
process.stdin.on("data", (chunk) => {
  rest = Buffer.concat([rest, chunk]);
  for (;;) {
    if (!ask) { const end = rest.indexOf(10); if (end < 0) return; ask = JSON.parse(rest.subarray(0, end)); rest = rest.subarray(end + 1); }
    if (rest.length < ask.bytes) return;
    const sound = rest.subarray(0, ask.bytes); rest = rest.subarray(ask.bytes);
    if (sound[0] === 9) process.exit(1);
    process.stdout.write(JSON.stringify(sound[0] === 7 ? { id: ask.id, error: "broken" } : { id: ask.id, text: ask.lang + " " + ask.bytes + " " + ask.prompt }) + "\\n");
    ask = null;
  }
});`;
class TestEar extends Ear { protected override command(): [string, string[]] { return [process.execPath, ["-e", FAKE]]; } }

async function open(withEar = true) {
  const { kernel } = await session(), folder = await mkdtemp(join(tmpdir(), "ear-")), token = "test-token-for-the-recognizer-0123456";
  closing.push(() => rm(folder, { recursive: true, force: true }));
  const model = join(folder, "model");
  await writeFile(model, "");
  const ear = withEar ? new TestEar({ python: process.execPath, model }) : undefined;
  closing.push(async () => ear?.close());
  const server = createHttpApp(kernel, { token, ...(ear ? { ear } : {}) }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  closing.push(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const login = await fetch(`${base}/web/login`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ secret: token }) });
  const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
  const hear = (sound: Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}) => fetch(`${base}/web/hear`, { method: "POST", headers: { "content-type": "application/octet-stream", origin: base, cookie, "x-lang": "tr", ...headers }, body: sound });
  return { hear };
}

it("writes down what is said, piece after piece, and comes back after it broke", async () => {
  const { hear } = await open();
  const both = await Promise.all([hear(new Uint8Array(3200)), hear(new Uint8Array(6400), { "x-lang": "en" })]);
  expect(await both[0].json()).toMatchObject({ text: expect.stringMatching(/^tr 3200 /) as string });
  expect(await both[1].json()).toMatchObject({ text: expect.stringMatching(/^en 6400 /) as string });
  expect((await hear(new Uint8Array([7, 0]))).status).toBe(503);
  expect((await hear(new Uint8Array([9, 0]))).status).toBe(503);
  expect((await hear(new Uint8Array(3200))).status).toBe(200);
  expect((await hear(new Uint8Array(3))).status).toBe(400);
  expect((await hear(new Uint8Array(30 * 32_000 + 2))).status).toBeGreaterThanOrEqual(400);
  expect((await hear(new Uint8Array(3200), { cookie: "" })).status).toBe(401);
});
it("is not there when nothing was installed", async () => {
  expect((await (await open(false)).hear(new Uint8Array(3200))).status).toBe(404);
});
it("drops a sentence that the model wrote down twice", () => {
  expect(spell("Sonra LINQ ve SQL çalışalım. Sonra LINQ ve SQL çalışalım. Tamam.")).toBe("Sonra LINQ ve SQL çalışalım. Tamam.");
  expect(spell("Hayır. Hayır. ASP.NET Core kalsın.")).toBe("Hayır. Hayır. ASP.NET Core kalsın.");
});
it("spells technical names as they are written", () => {
  expect(spell("Ben C Sharp öğreniyorum, si şarp güzel. Dot net ve link q da.")).toBe("Ben C# öğreniyorum, C# güzel. .NET ve LINQ da.");
  expect(spell("Dün linki açtım, ASP.NET Core ve C-Sharp'ta async a wait var")).toBe("Dün linki açtım, ASP.NET Core ve C#'ta async await var");
});
