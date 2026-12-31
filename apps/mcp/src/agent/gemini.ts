import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { withText } from "./files.js";
import type { RunInput } from "./runner.js";

/** What the room calls a search of the web, whoever does it. */
export const WEB_TOOL = "web_search";

interface Part {
  text?: string;
  thought?: boolean;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
}
interface Answer { candidates?: { content?: { parts: Part[] }; finishReason?: string; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[] }

const SEARCH = { name: WEB_TOOL, description: "Search the web with Google. Returns a short answer with its sources.", parametersJsonSchema: { type: "object" as const, properties: { query: { type: "string", description: "What to look for, without personal details from the notes." } }, required: ["query"] } };

/** Only the short-lived room MCP client sees the bearer token. Never forward transport metadata to Google. */
export async function gemini(input: RunInput, key: string, model = "gemini-3.5-flash", request = fetch) {
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error("Invalid Gemini model");
  const client = new Client({ name: "life-mentor-gemini", version: "1" });
  const signal = input.signal;
  const options = { signal };
  const ask = async (body: unknown) => {
    const response = await request("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST", signal, redirect: "error", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body)
    });
    if (!response.ok) {
      // A wrong key is answered with 400. Nothing else of the body is used: it can repeat the request.
      const wrongKey = /"API_KEY_INVALID"/.test(await response.text().catch(() => ""));
      throw new Error(wrongKey || response.status === 403 ? "401" : String(response.status));
    }
    return (await response.json() as Answer).candidates?.[0];
  };
  // Google's search does not mix with other tools on every model, so it is a request of its own. It sees only the query.
  const search = async (query: unknown) => {
    try {
      const found = await ask({ contents: [{ role: "user", parts: [{ text: String(query).slice(0, 500) }] }], tools: [{ googleSearch: {} }] });
      return {
        text: found?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? "").join("") ?? "",
        sources: (found?.groundingMetadata?.groundingChunks ?? []).flatMap(({ web }) => web?.uri ? [{ title: web.title ?? web.uri, url: web.uri }] : []).slice(0, 10)
      };
    } catch (error) {
      signal.throwIfAborted();
      return { error: `The search failed (${error instanceof Error ? error.message : "unknown"}). Tell the user.` };
    }
  };
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(input.mcpUrl), {
      requestInit: { headers: { Authorization: "Bearer " + input.mcpToken }, redirect: "error" }
    }), options);
    const { tools } = await client.listTools({}, options);
    const functionDeclarations = tools.map(({ name, description, inputSchema }) => {
      const { $schema: _, ...parametersJsonSchema } = inputSchema;
      return { name, description, parametersJsonSchema };
    });
    if (input.web) functionDeclarations.push(SEARCH);
    const { prompt, rest } = await withText(input.prompt, input.files);
    const contents: unknown[] = [{ role: "user", parts: [...rest.map(({ type, data }) => ({ inlineData: { mimeType: type, data: data.toString("base64") } })), { text: prompt }] }];
    let remaining = 48;
    for (;;) {
      const candidate = await ask({ systemInstruction: { parts: [{ text: input.system }] }, contents, tools: [{ functionDeclarations }] });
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
      if (calls.some(call => !functionDeclarations.some(tool => tool.name === call.name))) throw new Error("unsafe");
      remaining -= calls.length;
      // Keep the whole model turn, including thought signatures, when responding to parallel calls.
      contents.push({ role: "model", parts });
      const results = [];
      for (const { name, args, id } of calls) {
        signal.throwIfAborted();
        input.onTool(name);
        if (name === WEB_TOOL && input.web) { results.push({ functionResponse: { name, id, response: await search(args?.query) } }); continue; }
        const result = await client.callTool({ name, arguments: args ?? {} }, undefined, options);
        results.push({ functionResponse: { name, id, response: { content: result.content, isError: result.isError } } });
      }
      contents.push({ role: "user", parts: results });
    }
  } finally { await client.close(); }
}
