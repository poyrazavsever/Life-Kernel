# Connecting agent clients

Life Mentor Agent speaks MCP, so every client below talks to the same server and receives the same behavior: the server sends instructions at startup and serves each skill through the `skill_get` tool and MCP prompts. You do not install skill files in any client.

## Prerequisites

```bash
npm install && npm run build
npm run cli -- init ./vaults/personal   # also writes life-mentor.config.json if it is missing
npm run cli -- doctor
```

`life-mentor connect <client>` prints the setup with absolute paths filled in for this checkout:

```bash
npm run cli -- connect claude-desktop
npm run cli -- connect claude-code
npm run cli -- connect codex
npm run cli -- connect cursor   # also vscode, windsurf, gemini-cli
```

## Claude Desktop

Merge the printed `mcpServers` entry into `claude_desktop_config.json` (Settings, Developer, Edit Config), then restart Claude Desktop.

## Claude Code

Run the printed `claude mcp add ...` command once. Check it with `claude mcp list`.

## Codex

Append the printed block to `~/.codex/config.toml` and restart Codex.

## Cursor, VS Code, Windsurf, and Gemini CLI

`life-mentor connect cursor`, `vscode`, `windsurf`, or `gemini-cli` prints a JSON block and the file it belongs in. Merge it into that file's existing servers object and restart the editor or CLI. VS Code reads `servers` with `"type": "stdio"`; the others read `mcpServers`.

## Google agents

**From an external client**, run one of the following commands. Merge the printed server into the existing `mcpServers` object and reload the client. Use `personal:write` only if you want routed writes.

| Command | Configuration |
| --- | --- |
| `life-mentor connect antigravity --vaults personal:read` (alias `agy`) | [Antigravity](https://antigravity.google/docs/mcp/?tab=cli) uses `~/.gemini/config/mcp_config.json`. Check the path in MCP Servers in your app version. |
| `life-mentor connect gemini --vaults personal:read` (alias `gemini-cli`) | [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) uses `~/.gemini/settings.json`. |

**Inside the library**, set `LIFE_MENTOR_GEMINI_API_KEY` in the server environment. A local server also accepts `GEMINI_API_KEY`. Neither option uses your editor login. Google receives conversation history and retrieved context, including scheduled tidy runs. API charges may apply. Remove `agent.tidyTime` to disable scheduled runs.

- Gemini uses the REST API directly. Run `npm run cli -- agent set gemini`. The default model is `gemini-3.5-flash`. Set `agent.model` to override it.
- [Antigravity SDK](https://antigravity.google/docs/sdk/quickstart/) needs a separate Python environment on the host. The standard Docker image lacks Python. Use Python 3.12 and run the following from the checkout.

```sh
python3.12 -m venv .tmp/google
.tmp/google/bin/python -m pip install google-antigravity==0.1.24
export LIFE_MENTOR_PYTHON="$PWD/.tmp/google/bin/python"
npm run cli -- agent set antigravity
```

On Windows use the absolute path to `.tmp\google\Scripts\python.exe`. Set the interpreter path in the service environment too. Restart the server after changing providers. `npm run cli -- agent status` checks local readiness and key presence without calling Google. Test a first turn with invented data. Both runners use the room's restricted MCP endpoint and support voice, files, and web search. Automatic project session summaries still require Claude Code or Codex.

## First conversation

Say: "Set up my Life Mentor Agent vault." The agent calls `skill_get` for `onboarding` and interviews you in your own language, including when you want each ritual. Each morning say: "Let's plan the day." Each evening say: "Let's do the circle." Once a week, after the circle, say: "Let's do the weekly review." Monthly and quarterly reviews work the same way. When a ritual is due, any connected agent mentions it once at the start of a conversation. To be reminded outside a conversation, set up [ritual reminders](notifications.md).

If a client does not pick the behavior up on its own, add one line to its instruction file (`CLAUDE.md` for Claude Code, `AGENTS.md` for Codex, or your Claude Desktop project instructions): "For planning, daily circles, and reviews, use the life-mentor MCP server and call `skill_get` first."

## Remote clients

ChatGPT and Claude.ai connect over HTTPS and cannot run a local process. They need the OAuth-enabled remote mode; see [remote mode](remote.md).
