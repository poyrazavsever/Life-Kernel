<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-stacked-on-dark.svg">
    <img src="assets/brand/logo-stacked.svg" width="360" alt="Mentor Agent">
  </picture>
</h1>

<p align="center"><strong>A pixel companion that remembers your life, in a library you own.</strong></p>

<p align="center">
  <a href="https://poyrazavsever.github.io/life-mentor-agent/">Try the demo</a> ·
  <a href="assets/video/life-mentor-agent-en.mp4">Watch the film</a> ·
  <a href="docs/quickstart.md">Quick start</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-E8475B"></a>
  <img alt="Node.js 22 or newer" src="https://img.shields.io/badge/Node.js-22%2B-1D2440">
  <img alt="Status: beta" src="https://img.shields.io/badge/status-beta-FFC73B">
</p>

<p align="center"><img src="assets/screenshots/library-en.png" width="860" alt="The library: a pixel companion standing in a room with a window, a sign for the daily circle, and a wooden bookcase full of books for each area of life"></p>

Every AI chat starts from zero. Mentor Agent gives yours a memory: a library of plain Markdown notes on your own computer or server, looked after by a companion you design.

- **Dress it and set its character.** Hair, hats, clothes, and how warm, direct, or funny it is.
- **Get to know each other.** It asks about your days, goals, and projects, and the shelves fill while you talk.
- **Meet for a few minutes each evening.** It records the day, plans tomorrow, and once a week looks at what really fitted. You choose the planning method; nothing is imposed.
- **Learn something with it.** Open a room for a subject, such as C# or an exam. A short interview becomes a roadmap on the wall; then come lessons, questions, short exams, and practice on the days you would forget.
- **Bring your other work.** Connected projects leave a short note after each Claude Code or Codex session.
- **Use it from any AI.** Claude, ChatGPT, Codex, Cursor, and others reach the same memory over MCP.
- **Stay in charge.** Your companion writes without asking; you can see every change, and undo it.

Choose Claude Code or Codex with your subscription, or [Gemini or Antigravity SDK](docs/clients.md#google-agents) with a Google API key. The notes stay yours: open them in Obsidian or any editor, and leave whenever you like.

> [!IMPORTANT]
> Mentor Agent is an early beta for one person per install. Running it on your own computer is the recommended way. Reaching it from the internet, which ChatGPT and Claude.ai need, should be deployed privately behind TLS; it signs in with OAuth or a bearer token. The OAuth flow is covered by automated tests and has been used live with Claude.ai; ChatGPT has not been verified yet.

> [!NOTE]
> Mentor Agent was called Life Mentor Agent until January 2027, and Life Kernel before that. Existing installs keep working; see [upgrading](docs/upgrading.md).

## How it works

```mermaid
flowchart LR
    A[AI agent] -->|MCP or REST| K[Mentor Agent]
    K --> P[Access policy]
    P --> S[Search and read]
    P --> W[Preview and routed write]
    S --> V[(Markdown vault)]
    W --> V
    W --> L[Audit log]
```

- **Markdown-native:** use ordinary folders and files with Obsidian or any editor.
- **Agent-ready:** connect through MCP over stdio or authenticated Streamable HTTP.
- **Source-backed:** search results include file, line, and SHA-256 provenance.
- **Controlled writes:** routes, previews, request IDs, expected hashes, and audit events guard mutations.
- **Portable behavior:** skills define onboarding, the morning plan, the daily circle, weekly, monthly, and quarterly reviews, and project memory.
- **Knows your other work:** connect a computer with one command, and each Claude Code or Codex session in its projects leaves a short note that your meetings bring up with its source.
- **One hub, many agents:** personal, startup, and work vaults side by side; each client sees only the vaults it was granted, writes are named per agent, and a git-backed vault can undo a write.
- **Rituals that keep their rhythm:** the server knows when each ritual is due and what it should cover, so every connected agent can offer it at the right time. Optional reminders reach your phone (ntfy or Telegram, with snooze and skip buttons), desktop, email, webhook, or calendar, and you can capture a thought into the inbox from Telegram, a phone shortcut, or the CLI.

## Quick start

The [quick-start guide](docs/quickstart.md) walks through both paths: five minutes on your computer for Claude Desktop, Claude Code, Codex, and other desktop clients, or about thirty minutes to reach Claude.ai or ChatGPT, and then what the first conversation and each day look like. The short version, on your computer:

Requirements: Node.js 22+ and Git. On macOS or Linux (for Windows, see the guide):

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/life-mentor-agent/main/install.sh | sh
```

It asks a few questions, starts the server now and whenever the machine starts, and shows the address of your library. `mentor-agent status` checks it, `mentor-agent update` updates it, and `mentor-agent backup connect` keeps a copy in a private GitHub repository. To do the steps by hand instead:

```bash
git clone https://github.com/poyrazavsever/life-mentor-agent.git
cd life-mentor-agent
npm install
npm run build
npm run cli -- init ./vaults/personal
npm run cli -- doctor
```

`init` also keeps the history of the new vault with git, so agent writes can be undone; `--no-history` turns that off. Add `--lang tr` for a Turkish vault, and `--purpose` with any of `life`, `goals`, `career`, `learning` (comma-separated) to say what it is for. `init` copies the starter vault and, when no `life-mentor.config.json` exists, writes one for it with your computer's time zone. Secrets such as tokens and the ntfy topic go in a `.env` file next to the config (see `.env.example`); every entry point reads it.

Start a local MCP server:

```bash
LIFE_MENTOR_CONFIG=./life-mentor.config.json npm run dev:stdio
```

Connect Claude Desktop, Claude Code, or Codex with `mentor-agent connect <client>` (see [clients](docs/clients.md)).

Start the authenticated HTTP server:

```bash
LIFE_MENTOR_API_TOKEN="$(openssl rand -hex 24)" npm run dev:http
```

Put the value in `.env` instead if you want to keep it; it is also the password for the library.

The HTTP server exposes `/mcp` and a small REST surface under `/v1`. Continue with [agent integration](docs/agent-integration.md) or [self-hosting](docs/self-hosting.md).

## What agents can do

- list configured vaults;
- search Markdown with file, line, and SHA-256 provenance;
- read one safe relative Markdown path while enforcing `ai_access`;
- fetch a bounded session context bundle and find backlinks;
- look up the single daily, weekly, monthly, or quarterly note for a date;
- list notes by type, status, or area, and collect open tasks by due date;
- see which rituals (morning plan, daily circle, weekly, monthly, and quarterly reviews) are due, and get each one's agenda;
- measure a week, month, or quarter: energy patterns, focus against capacity, ritual consistency, and tasks carried day after day;
- preview a routed create, append, section update, or frontmatter change;
- apply the exact request idempotently;
- validate required frontmatter and inspect recent audit events.

Mentor Agent never exposes shell access, delete, rename, or writes outside a configured route. When a vault keeps git history, the owner can undo a write from the CLI with `mentor-agent undo`.

## Repository map

```text
apps/cli                 setup, reminders, capture, tokens, and maintenance commands
apps/mcp                 stdio MCP, HTTP MCP, OAuth, and REST API
packages/core            vault, search, write, policy, rituals, reminders, and audit core
skills/                  reusable behavior instructions for agents
apps/web/                library room and companion studio, served by the HTTP server at /room
templates/               starter-vault (personal), startup-vault, and work-vault
deploy/                  reverse proxy example for remote mode
demo/                    live demo and launch film, made from the real web app
scripts/                 clean-install fixture, demo build, and Docker smoke test
docs/                    architecture, operations, and brand guides
assets/brand             canonical visual identity assets
```

## What leaves your machine

Mentor Agent itself sends nothing anywhere unless you turn a feature on:

- **Your AI client.** Whatever you discuss with Claude, ChatGPT, or Codex, and every note the agent fetches to answer you, goes to that provider. Mentor Agent does not prevent this; it controls which notes an agent can fetch (`ai_access: none` notes are never returned, `restricted` ones only on explicit request) and which vaults a connection can see.
- **Reminders.** With the default `minimal` content, a reminder carries only a ritual's name. The `agenda` content adds counts and one line from your plan, which goes to the channel's provider (ntfy.sh, Telegram, or your mail server). Use a self-hosted ntfy server if that matters.
- **Backup** (off by default). The notes and their history go to the private repository you connect, unencrypted; secrets do not. See [backup](docs/backup.md).
- **Prepared briefs** (off by default). The ritual's agenda goes to the Claude API under your own key.

See [Ritual reminders](docs/notifications.md#what-is-sent-where) and the [security model](docs/security-model.md).

## Documentation

- [Architecture](docs/architecture.md)
- [Vault specification](docs/vault-spec.md)
- [Quick start](docs/quickstart.md)
- [Connecting clients](docs/clients.md)
- [Agent integration](docs/agent-integration.md)
- [Self-hosting](docs/self-hosting.md)
- [Upgrading from an older name](docs/upgrading.md)
- [Mentorship rooms](docs/mentorships.md)
- [Memory from your other sessions](docs/connections.md)
- [Backup and a new machine](docs/backup.md)
- [Remote mode for ChatGPT and Claude.ai](docs/remote.md)
- [Security model](docs/security-model.md)
- [Skills](docs/skills.md)
- [Ritual reminders](docs/notifications.md)
- [Personal, startup, and work vaults in one hub](docs/hub.md)
- [Brand guide](docs/brand.md)
- [Roadmap](docs/roadmap.md)

## Principles

1. Markdown remains the source of truth.
2. The user owns storage and chooses every mounted vault.
3. Search results carry their source and content hash.
4. Writes are routed, previewable, idempotent, conflict-aware, and audited.
5. Skills decide how to work; MCP supplies constrained capabilities.

## Contributing

[Make your first contribution](CONTRIBUTING.md) · [Report a bug](https://github.com/poyrazavsever/life-mentor-agent/issues/new?template=bug.yml) · [Request a feature](https://github.com/poyrazavsever/life-mentor-agent/issues/new?template=feature.yml) · [Get help](.github/SUPPORT.md)

Try drawing a hat, translating the room or improving a starter shelf. Security issues should follow [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
