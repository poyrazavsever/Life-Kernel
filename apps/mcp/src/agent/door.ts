import { randomBytes, timingSafeEqual } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { LifeMentor } from "@life-mentor/core";
import { createLifeMentorMcp, type RoomAccess } from "../server.js";

/**
 * The way in for the agent in the room: an MCP server on a random loopback port, apart from the public one. Each
 * run gets its own token, which opens only the vaults and the writing rules of that run and dies with it.
 */
export class RunDoor {
  private server?: Promise<Server>;
  private readonly runs = new Map<string, { kernel: LifeMentor; room: RoomAccess }>();

  private listen(): Promise<Server> {
    return this.server ??= new Promise((resolve, reject) => {
      const app = createMcpExpressApp({ host: "127.0.0.1" });
      app.post("/mcp", async (req, res) => {
        const given = Buffer.from((req.header("authorization") ?? "").replace(/^Bearer /, ""));
        const run = [...this.runs].find(([token]) => given.length === token.length && timingSafeEqual(given, Buffer.from(token)))?.[1];
        if (!run) return void res.status(401).json({ error: "This run is over." });
        try {
          // One server per request: nothing is kept between calls, so there is no session to leak from run to run.
          const mcp = createLifeMentorMcp(run.kernel, undefined, undefined, run.room);
          const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
          res.on("close", () => { void transport.close(); void mcp.close(); });
          await mcp.connect(transport);
          await transport.handleRequest(req, res, req.body);
        } catch (error) {
          if (!res.headersSent) res.status(500).json({ error: error instanceof Error ? error.message : String(error) });
        }
      });
      app.use((_req, res) => { res.status(405).set("Allow", "POST").end(); });
      const server = app.listen(0, "127.0.0.1", () => resolve(server));
      server.once("error", reject);
      server.unref();
    });
  }

  async open(kernel: LifeMentor, room: RoomAccess): Promise<{ url: string; token: string; close: () => void }> {
    const { port } = (await this.listen()).address() as AddressInfo;
    const token = randomBytes(32).toString("base64url");
    this.runs.set(token, { kernel, room });
    return { url: `http://127.0.0.1:${port}/mcp`, token, close: () => { this.runs.delete(token); } };
  }

  async close(): Promise<void> {
    const server = await this.server;
    if (server) { server.closeAllConnections(); await new Promise((done) => server.close(done)); }
  }
}
