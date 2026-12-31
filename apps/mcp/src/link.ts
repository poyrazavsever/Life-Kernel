import { fileURLToPath } from "node:url";
import type { Express, Request, RequestHandler, Response } from "express";
import { LinkError, SessionLinks, type LifeMentor } from "@life-mentor/core";
import type { AttemptGuard } from "./attempts.js";
import type { Desks } from "./desks.js";

/** The compiled program that a connected computer runs; one file without dependencies. */
const PROGRAM = "link-client.js", FOLDER = fileURLToPath(new URL(".", import.meta.resolve("@life-mentor/core")));

/**
 * Connections from other computers. The device and project keys used here open nothing else: they are not bearer
 * tokens for MCP or the REST API, and no answer carries anything from a note.
 */
export function mountLinks(app: Express, kernel: LifeMentor, attempts: AttemptGuard, desks?: Desks): void {
  const links = new SessionLinks(kernel);
  const handle = (work: (req: Request) => Promise<unknown>): RequestHandler => async (req, res: Response) => {
    res.set("Cache-Control", "no-store");
    // The program is not a web page; a browser has no business here.
    if (req.header("origin") !== undefined) return void res.status(403).json({ error: "origin", message: "Not available to web pages." });
    const address = req.ip ?? "unknown";
    if (attempts.locked(address)) return void res.status(429).json({ error: "locked", message: "Too many failed attempts. Try again in 15 minutes." });
    try { res.json(await work(req)); } catch (error) {
      if (!(error instanceof LinkError)) {
        process.stderr.write(`Connection request failed: ${error instanceof Error ? error.message : String(error)}\n`);
        return void res.status(500).json({ error: "failed", message: "The server could not do this now." });
      }
      res.status(error.status).json({ error: "refused", message: error.message });
    }
  };
  const key = (req: Request) => /^Bearer (lm[dp]_[A-Za-z0-9_-]{43})$/.exec(req.header("authorization") ?? "")?.[1] ?? "";

  app.get("/link.mjs", (_req, res) => { res.set({ "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" }).type("text/javascript").sendFile(PROGRAM, { root: FOLDER }); });
  app.post("/v1/link/pair", handle(async (req) => {
    try { return await links.pair(req.body?.code, req.body?.device); } catch (error) {
      if (error instanceof LinkError && error.status === 401) attempts.failed(req.ip ?? "unknown");
      throw error;
    }
  }));
  app.post("/v1/link/projects", handle((req) => links.enroll(key(req), req.body?.name)));
  // An open homework folder. The key is checked with every request, so removing the computer closes its folders.
  const desk = (work: (desks: Desks, device: Awaited<ReturnType<SessionLinks["device"]>>, body: Record<string, unknown>) => unknown) => handle(async (req) => {
    const device = await links.device(key(req));
    if (!desks) throw new LinkError(409, "Nobody answers in the library yet, so there is nobody to look at homework.");
    return work(desks, device, req.body ?? {});
  });
  app.post("/v1/link/desk", desk(async (all, device, body) => { const opened = all.open(device, body); await links.audit("homework_opened", { vaultId: device.vaultId, device: device.name }); return opened; }));
  app.post("/v1/link/desk/next", desk((all, device, body) => all.next(device, body.desk)));
  app.post("/v1/link/desk/answer", desk((all, device, body) => all.answer(device, body.desk, body.task, body.result)));
  app.post("/v1/link/desk/close", desk((all, device, body) => all.close(device, body.desk)));
  app.post("/v1/link/sessions", handle((req) => links.report(key(req), req.body)));
  for (const path of ["/v1/link/device", "/v1/link/project"]) app.delete(path, handle(async (req) => {
    if (!await links.remove({ key: key(req) })) throw new LinkError(401, "This key is not connected.");
    return { ok: true };
  }));
}
