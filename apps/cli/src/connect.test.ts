import { describe, expect, it } from "vitest";
import { connectSnippet, isClient } from "./connect.js";

const stdio = "C:\\life-mentor-agent\\apps\\mcp\\dist\\stdio.js";
const config = "C:\\life-mentor-agent\\life-mentor.config.json";

describe("connect snippets", () => {
  it("emits valid JSON for Claude Desktop with escaped Windows paths", () => {
    const parsed = JSON.parse(connectSnippet("claude-desktop", stdio, config).content);
    expect(parsed.mcpServers["life-mentor"]).toEqual({ command: "node", args: [stdio], env: { LIFE_MENTOR_CONFIG: config } });
  });

  it("emits a claude mcp add command", () => {
    expect(connectSnippet("claude-code", stdio, config).content).toBe(`claude mcp add life-mentor --env LIFE_MENTOR_CONFIG="${config}" -- node "${stdio}"`);
  });

  it("uses TOML literal strings so backslashes are not escapes", () => {
    const toml = connectSnippet("codex", stdio, config).content;
    expect(toml).toContain(`args = ['${stdio}']`);
    expect(toml).toContain(`LIFE_MENTOR_CONFIG = '${config}'`);
  });

  it("nests the server under each editor's own key", () => {
    for (const client of ["cursor", "windsurf", "gemini-cli", "gemini", "antigravity", "agy"] as const) {
      expect(JSON.parse(connectSnippet(client, stdio, config).content).mcpServers["life-mentor"]).toEqual({ command: "node", args: [stdio], env: { LIFE_MENTOR_CONFIG: config } });
    }
    expect(JSON.parse(connectSnippet("vscode", stdio, config).content).servers["life-mentor"]).toEqual({ type: "stdio", command: "node", args: [stdio], env: { LIFE_MENTOR_CONFIG: config } });
  });

  it("limits a client to vault grants through LIFE_MENTOR_VAULTS", () => {
    expect(JSON.parse(connectSnippet("cursor", stdio, config, "startup:write").content).mcpServers["life-mentor"].env).toEqual({ LIFE_MENTOR_CONFIG: config, LIFE_MENTOR_VAULTS: "startup:write" });
    expect(connectSnippet("claude-code", stdio, config, "startup:write").content).toContain('--env LIFE_MENTOR_VAULTS="startup:write"');
    expect(connectSnippet("codex", stdio, config, "startup:write").content).toContain("LIFE_MENTOR_VAULTS = 'startup:write'");
  });

  it.each([["agy", "antigravity", "config/mcp_config.json"], ["gemini", "gemini-cli", "settings.json"]] as const)("scopes %s and its alias", (alias, client, file) => {
    const result = connectSnippet(alias, stdio, config, "work:read");
    expect(result).toEqual(connectSnippet(client, stdio, config, "work:read"));
    expect(result.file).toContain("~/.gemini/" + file);
    expect(JSON.parse(result.content).mcpServers["life-mentor"].env.LIFE_MENTOR_VAULTS).toBe("work:read");
  });

  it("recognizes only supported clients", () => {
    expect(isClient("codex")).toBe(true);
    expect(isClient("cursor")).toBe(true);
    expect(isClient("notepad")).toBe(false);
  });
});
