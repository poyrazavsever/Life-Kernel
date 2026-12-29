import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { RunInput } from "./runner.js";

interface Part {
  text?: string;
  thought?: boolean;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
}
interface Answer { candidates?: { content?: { parts: Part[] }; finishReason?: string }[] }

/** Only the short-lived room MCP client sees the bearer token. Never forward transport metadata to Google. */
export async function gemini(input: RunInput, key: string, model = "gemini-3.5-flash", request = fetch) {
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error("Invalid Gemini model");
  const client = new Client({ name: "life-mentor-gemini", version: "1" });
  const signal = input.signal;
  const options = { signal };
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(input.mcpUrl), {
      requestInit: { headers: { Authorization: "Bearer " + input.mcpToken }, redirect: "error" }
    }), options);
    const { tools } = await client.listTools({}, options);
    const functionDeclarations = tools.map(({ name, description, inputSchema }) => {
      const { $schema: _, ...parametersJsonSchema } = inputSchema;
      return { name, description, parametersJsonSchema };
    });
    const contents: unknown[] = [{ role: "user", parts: [{ text: input.prompt }] }];
    let remaining = 48;
    for (;;) {
      const response = await request("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST", signal, redirect: "error", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: input.system }] }, contents, tools: [{ functionDeclarations }] })
      });
      if (!response.ok) {
        const status = response.status;
        await response.body?.cancel();
        throw new Error(status === 403 ? "401" : String(status));
      }
      const candidate = (await response.json() as Answer).candidates?.[0];
      const parts = candidate?.content?.parts;
      if (!candidate || !parts?.length || (candidate.finishReason && candidate.finishReason !== "STOP")) throw new Error("Incomplete Gemini response");
      const calls = parts.flatMap(part => part.functionCall ? [part.functionCall] : []);
      if (!calls.length) {
        const answer = parts.filter(part => !part.thought).map(part => part.text ?? "").join("");
        if (!answer.trim()) throw new Error("Empty Gemini response");
        input.onText(answer);
        return {};
      }
      if (calls.length > remaining) throw new Error("Tool limit reached");
      if (calls.some(call => !tools.some(tool => tool.name === call.name))) throw new Error("unsafe");
      remaining -= calls.length;
      // Keep the whole model turn, including thought signatures, when responding to parallel calls.
      contents.push({ role: "model", parts });
      const results = [];
      for (const { name, args, id } of calls) {
        signal.throwIfAborted();
        input.onTool(name);
        const result = await client.callTool({ name, arguments: args ?? {} }, undefined, options);
        results.push({ functionResponse: { name, id, response: { content: result.content, isError: result.isError } } });
      }
      contents.push({ role: "user", parts: results });
    }
  } finally { await client.close(); }
}
