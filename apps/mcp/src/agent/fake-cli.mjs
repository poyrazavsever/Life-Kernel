#!/usr/bin/env node
// Stands in for `claude` and `codex` in tests: it speaks their JSON lines and really calls the MCP server it is given.
// The prompt says what to do: one line of JSON after "DO ".
import { appendFileSync, existsSync, readFileSync } from "node:fs";
const args = process.argv.slice(2), claude = args.includes("--mcp-config");
const setting = (name) => JSON.parse(args.find((arg) => arg.startsWith(`${name}=`)).slice(name.length + 1));
const url = claude ? JSON.parse(args[args.indexOf("--mcp-config") + 1]).mcpServers["life-mentor"].url : setting("mcp_servers.life-mentor.url");
const given = readFileSync(0, "utf8"), content = args.includes("--input-format") ? JSON.parse(given).message.content : [];
const prompt = content.at(-1)?.text ?? given;
const log = `${process.env.HOME}/calls.jsonl`;
appendFileSync(log, `${JSON.stringify({ args, prompt, files: content.slice(0, -1).map(({ type }) => type), env: Object.keys(process.env), cwd: process.cwd(), token: process.env.LIFE_MENTOR_RUN_TOKEN, url })}\n`);
const out = (line) => process.stdout.write(`${JSON.stringify(line)}\n`);
const plan = JSON.parse(/DO (\{.*\})/.exec(prompt.split("The user now says:").at(-1))?.[1] ?? "{}");
const session = "11111111-2222-4333-8444-555555555555";
const resumed = args.includes("--resume") || args.includes("resume");

if (existsSync(`${process.env.HOME}/lose-session`) && resumed) { process.stderr.write("No conversation found with session ID\n"); process.exit(1); }
if (plan.fail) {
  if (claude) out({ type: "result", subtype: "success", is_error: true, result: plan.fail });
  else out({ type: "turn.failed", error: { message: plan.fail } });
  process.exit(1);
}
if (claude) out({ type: "system", subtype: "init", session_id: session, tools: ["mcp__life-mentor__note_read", ...(args[args.indexOf("--tools") + 1] ? [args[args.indexOf("--tools") + 1]] : []), ...(plan.tools ?? [])], mcp_servers: [{ name: "life-mentor", status: "connected" }] });
else out({ type: "thread.started", thread_id: session });
const say = (text) => {
  if (!claude) return out({ type: "item.completed", item: { type: "agent_message", text } });
  out({ type: "stream_event", event: { type: "content_block_start", content_block: { type: "text" } } });
  for (const part of text.match(/.{1,6}/gs)) out({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: part } } });
};
if (plan.item) { out({ type: "item.started", item: { type: plan.item } }); await new Promise((done) => setTimeout(done, 5000)); }
if (plan.first) say(plan.first);
const answers = [];
for (const [name, input] of plan.calls ?? []) {
  if (claude) out({ type: "stream_event", event: { type: "content_block_start", content_block: { type: "tool_use", name: `mcp__life-mentor__${name}` } } });
  else out({ type: "item.started", item: { type: "mcp_tool_call", server: "life-mentor", tool: name } });
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${process.env.LIFE_MENTOR_RUN_TOKEN}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: input } }) });
  const body = await response.json();
  answers.push(body.result?.content?.[0]?.text ?? JSON.stringify(body));
}
if (plan.wait) await new Promise((done) => setTimeout(done, plan.wait));
say(plan.calls ? answers.join("\n---\n") : plan.say ?? "Hello.");
out(claude ? { type: "result", subtype: "success", is_error: false, session_id: session } : { type: "turn.completed" });
