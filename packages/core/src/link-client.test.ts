import { describe, expect, it } from "vitest";
import { answerOf, digest, plainLine, readSummary, summaryCommand, turnOf, withHook, withoutCode, withoutSecrets } from "./link-client.js";

describe("cleaning", () => {
  it("removes keys, passwords, and sign-in tokens", () => {
    // Put together here, so that secret scanners do not mistake the test for a leak.
    const letters = "aB3dE5gH7jK9mN1pQ3sT5vW7", secrets = [
      `sk-${letters}`, `ghp_${letters}`, `lmp_${letters}`, `xoxb-${letters}`, `AKIA${"ABCDEFGH12345678"}`, `eyJ${letters}.${letters}.${letters}`, `${letters}${letters}`, "0123456789abcdef0123456789abcdef"
    ];
    for (const secret of secrets) expect(withoutSecrets(`We used ${secret} today`), secret).toBe("We used [removed] today");
    expect(withoutSecrets(`-----BEGIN RSA PRIVATE KEY-----\n${letters}\n-----END RSA PRIVATE KEY-----`)).toBe("[removed]");
    expect(withoutSecrets(`Authorization: Bearer ${letters}`)).not.toContain(letters);
    expect(withoutSecrets("DB_PASSWORD=hunter2 and parola: Kedi1234!")).not.toMatch(/hunter2|Kedi/);
    expect(withoutSecrets("postgres://admin:pass@db.example/app")).toBe("postgres://db.example/app");
    expect(withoutSecrets("https://x.example/cb?code=abc#frag")).toBe("https://x.example/cb");
  });

  it("leaves ordinary sentences alone", () => {
    for (const line of ["Giriş ekranı bitti; token yenileme yarına kaldı.", "Chose Postgres 17 over MySQL: simpler backups.", "Token: explained how it works", "Merged feat/login-screen-2026 into main."]) expect(plainLine(line)).toBe(line);
  });

  it("removes code but keeps plain names", () => {
    expect(withoutCode("Before\n```js\nconst a = 1;\n```\nAfter")).toBe("Before\n[code]\nAfter");
    expect(withoutCode("Open\n```\nnever closed")).toBe("Open\n[code]");
    expect(plainLine("Fixed `login.ts` with `rm -rf $(pwd); echo`")).toBe("Fixed login.ts with [code]");
  });

  it("makes a line that cannot turn into structure in a note", () => {
    expect(plainLine("- [ ] Pay the bill")).toBe("Pay the bill");
    expect(plainLine("# Title\n---\nai_access: none")).toBe("Title --- ai_access: none");
    expect(plainLine("See [[goals/Goals]] and [this](https://evil.example)")).toBe("See goals/Goals and [this] (https://evil.example)");
    expect(plainLine("<img src=x> a\u202Eb")).toBe("‹img src=x› a b");
    expect([...plainLine("ş".repeat(500))]).toHaveLength(240);
    expect(plainLine(42)).toBe("");
  });
});

describe("reading a session", () => {
  it("keeps only what the user and the AI said", () => {
    const claude = (extra: object) => turnOf("claude", { type: "user", message: { content: "hello" }, ...extra });
    expect(claude({})).toEqual({ role: "user", text: "hello" });
    expect(claude({ isMeta: true })).toBeNull();
    expect(claude({ isSidechain: true })).toBeNull();
    expect(claude({ message: { content: [{ type: "tool_result", content: "secret file" }] } })).toBeNull();
    expect(claude({ message: { content: "<system-reminder>x</system-reminder>go on" } })?.text).toBe("go on");
    expect(turnOf("claude", { type: "assistant", message: { content: [{ type: "thinking", thinking: "hm" }, { type: "text", text: "Done." }, { type: "tool_use", input: {} }] } })).toEqual({ role: "assistant", text: "Done." });
    const codex = (payload: object) => turnOf("codex", { type: "response_item", payload: { type: "message", ...payload } });
    expect(codex({ role: "user", content: [{ type: "input_text", text: "Fix it" }] })).toEqual({ role: "user", text: "Fix it" });
    expect(codex({ role: "developer", content: [{ type: "input_text", text: "rules" }] })).toBeNull();
    expect(codex({ role: "user", content: [{ type: "input_text", text: "<environment_context>x</environment_context>" }] })).toBeNull();
    expect(codex({ role: "user", content: [{ type: "input_text", text: "# AGENTS.md instructions for /x" }] })).toBeNull();
    expect(turnOf("codex", { type: "response_item", payload: { type: "custom_tool_call_output", output: "x" } })).toBeNull();
  });

  it("shortens a long session but keeps its beginning and end", () => {
    const text = digest([{ role: "user", text: "FIRST" }, ...Array.from({ length: 200 }, () => ({ role: "assistant" as const, text: "x".repeat(5_000) })), { role: "assistant", text: "LAST" }]);
    expect(text.length).toBeLessThan(49_000);
    expect(text).toMatch(/^USER: FIRST/);
    expect(text).toMatch(/LAST$/);
  });
});

describe("the summary", () => {
  it("accepts only the expected form and cleans it", () => {
    expect(readSummary("Here you go: {\"skip\":false,\"title\":\"Login\",\"done\":[\"- Built it\",7],\"decided\":\"no\",\"next\":\"\"}")).toEqual({ title: "Login", done: ["Built it"], decided: [] });
    expect(readSummary("{\"skip\":true}")).toBe("skip");
    expect(readSummary("{\"title\":\"Only a title\"}")).toBe("skip");
    expect(readSummary("Sure, I can help")).toBeNull();
  });
  it("runs without tools, settings, or hooks", () => {
    const claude = summaryCommand("claude", "S"), codex = summaryCommand("codex", "S");
    expect(claude[claude.indexOf("--tools") + 1]).toBe("");
    expect(claude[claude.indexOf("--setting-sources") + 1]).toBe("");
    for (const feature of ["shell_tool", "hooks", "apps"]) expect(codex[codex.indexOf(feature) - 1]).toBe("--disable");
    expect(codex).toEqual(expect.arrayContaining(["read-only", "--ignore-user-config", "--ephemeral"]));
  });
  it("reads either tool's output and reports its failure", () => {
    expect(answerOf("claude", "{\"type\":\"result\",\"result\":\"A\"}")).toBe("A");
    expect(() => answerOf("claude", "{\"type\":\"result\",\"is_error\":true,\"result\":\"Not logged in\"}")).toThrow("Not logged in");
    expect(answerOf("codex", "{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"one\"}}\n{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"two\"}}")).toBe("two");
    expect(() => answerOf("codex", "")).toThrow("no answer");
  });
});

describe("the hook", () => {
  it("is added once and removed without touching anything else", () => {
    const command = "\"/usr/bin/node\" \"/home/a/.life-mentor/link.mjs\" hook claude";
    const theirs = { model: "opus", hooks: { Stop: [{ hooks: [{ type: "command", command: "beep" }] }], SessionEnd: [{ matcher: "clear", hooks: [{ type: "command", command: "bye" }] }] } };
    const once = withHook(theirs, command, 10);
    expect(withHook(once, command, 10)).toEqual(once);
    expect(JSON.stringify(once).split("link.mjs")).toHaveLength(2);
    expect(withHook(once, null, 10)).toEqual(theirs);
    expect(withHook(withHook({}, command, 10), null, 10)).toEqual({});
  });
});
