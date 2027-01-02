# Changelog

## Unreleased

- `mentor-agent today` and the new read-only MCP tool `mentor_today` share a daily view of focus, capacity, tasks, next actions and due practice. See [agent integration](docs/agent-integration.md#shared-daily-summary).

> **Life Mentor Agent is now Mentor Agent.** The command is `mentor-agent`; `life-mentor` keeps working for one release, and nothing on your disk is renamed. The repository moved to `poyrazavsever/mentor-agent`; GitHub forwards the old address. See [upgrading](docs/upgrading.md).

- **Mentorship rooms.** Open a room for a subject under **Mentorships**: software, school or an exam, economy, a part of life, or something else. A short interview becomes a roadmap on the wall. Lessons explain, work through an example with you, and set a task for you alone; questions and short exams have a screen of their own (choices, gaps, "what does this print?", your own words). Topics you got wrong come back on later days. Your companion is the same everywhere. See [mentorship rooms](docs/mentorships.md). Needs vault layout 5, see [upgrading](docs/upgrading.md).
- **A mentorship room is a room.** You walk in it as in the library: the roadmap hangs on the wall, a paper for each stage, with the homework desk, the practice corner, and the room's books beside it. The buttons for lessons, practice, homework, and exams are in the bar. Click a stage to read what every step covers and what you make in it.
- **A deeper first interview.** Your mentor asks in rounds and writes a more detailed roadmap.
- **One character, every room.** How your mentor teaches follows from the sliders under **Personality**: order, pace, initiative, curiosity, and the rest. Rooms have no way of teaching or clothes of their own any more; `teaching` in an older room's note is ignored. Whether a room is open, rests, or is finished is set at the end of its roadmap.
- **Exercises done by hand.** Write code in an editor that has your mentor check it line by line, put lines in order, drag words into gaps, sort into boxes, and connect pairs with a cable. They come in lessons, and **Exercises** in the bar asks for some.
- **Speech recognition on your own server.** `mentor-agent speech install` adds it. It knows technical words, copes with English in a Turkish sentence and with fast speech, works in every browser, and keeps the sound on your server. Without it the browser listens as before. See [self-hosting](docs/self-hosting.md#speech-recognition).
- **A calmer conversation.** While your companion thinks or reads, only its figure shows it; the line with three dots under the answer is gone. Code in answers has colors.
- **Your life mentorship has its own door.** It is always the first one under **Mentorships** and opens the conversation about your whole life; every room beside it stands in the same vault.
- **Homework on your own computer.** Run `node ~/.life-mentor/link.mjs homework` in the folder of a task, and your mentor can read it, build it, and run its tests. It never changes a file, runs only commands on a list on your computer, and shows there everything it does.
- **Connect a computer once.** Sessions of every project on it now arrive, except in folders you leave out with `link.mjs exclude`. Computers connected earlier keep their chosen projects until you run `link.mjs all`. See [connections](docs/connections.md).
- **A clean first evening.** The daily circle no longer offers to catch up on the day before you started.
- **The companion writes without asking.** In the library it no longer needs a yes for goals, decisions, or your profile. **Changes** shows everything it wrote and can undo it, now including new books. What was waiting in an older version is written at the first start.
- **A mentor that asks more.** A new `mentoring` skill has your companion ask in rounds about what really happens in your days, write every lasting fact into the right note as you talk, and make plans with times, lengths, and first steps. The first interview goes deeper too.
- Four new purposes (health, money, habits, making things) with their own questions, and four new personality settings (curiosity, initiative, structure, pace).
- **A map of your notes.** The **Map** button shows your books and the links between them. Move around it, follow a chain from one book to the next, or start from an open book with **Show on the map**. A list beside it holds the same for the keyboard and screen readers.
- **A new conversation page.** The list at the side has drawings, a search through everything that was said, and can be made narrow. Under **+** are files, whole folders, notes, and commands; `/` opens commands and `@` points to a note. The composer shows which program answers and lets you pick its model. An answer can be copied.
- The companion's look, name, personality, and purposes are saved by themselves as you choose them.
- The speech cloud leaves the screen together with the companion, the meeting sign is larger, and the shirt and tie are redrawn.

- **A full page for conversations**: *Let's meet* and every conversation now fill the screen, with meetings and earlier conversations at the side, which can be opened and continued for 30 days.
- **Send files**: add, paste, or drop pictures, PDFs, and text files in a conversation, with Claude Code, Codex, Gemini, or Antigravity. They stay with the conversation and out of the vault.
- **Search the web**: the companion can search the web through your provider and names its sources. The globe under the text field turns it off, and `"web": false` under `agent` closes it for good. Background runs never search. See the [security model](docs/security-model.md).
- A server can update itself after each push to `main` that passes the tests, over SSH with a key that can only start `life-mentor update`. See [self-hosting](docs/self-hosting.md#updating-by-itself).
- On Windows a Codex installed with npm is now found, and a wrong Google API key is named as the reason instead of a general error.

- Connect Antigravity and Gemini CLI via MCP, or use Gemini and the Antigravity SDK for conversations in the library. See [Google setup](docs/clients.md#google-agents).

- **Life Kernel is now Life Mentor Agent**, with a new icon, logo, and palette (`docs/brand.md`). The short name in commands, files, and variables is `life-mentor`, and the repository is `poyrazavsever/life-mentor-agent`. Existing installs keep working for this release: `LIFEKERNEL_*` variables, `lifekernel.config.json`, `.lifekernel-data`, a vault's `.lifekernel` folder, the `lifekernel` command, saved tokens, and connected apps are all still accepted, and webhooks carry their headers under both names. Docker needs two small steps. See `docs/upgrading.md`.
- **New memory structure (vault layout 4)**: a goal map of life areas by horizon, weekday themes, capacity with a buffer, a list of open questions, shelves for courses, books, ideas, and finances (restricted), and a companion note with six character settings. Agendas include the day's theme, plannable hours, open questions, and what you are studying. Run `life-mentor migrate <vaultId>` to see the changes and add `--apply` to make them; existing notes are not replaced.
- **Companion studio**, a window in the library (`/studio` opens it): dress your companion from 45 parts in six categories, name it, set its personality with six sliders while it shows how it would sound, and choose what it is for. It works on a phone, in English and Turkish, and saves to the companion note. Sign in with the owner secret, or with the API token on a server without OAuth.
- **Library room** at `/room` (now the server's home page): a furnished pixel-art room you walk through from left to right, with a bookcase for each area of your life. Your companion walks with you (arrow keys, wheel, drag, or a click). Every note is a book whose thickness follows its length, bound in the colour of its kind; daily notes are bound by month. A book opens as a book: its pages turn, with the sound of paper, instead of scrolling. When you talk, your companion comes into the window, waves, thinks with three dots over its head, and writes its answer word by word. Search, changes, connections, your companion, and the settings (language, sound, sign out) open over the room from the bar at the top. New books arrive as agents write them; the light follows the time of day and a sign shows the next meeting. **Changes** shows what each write added and removed, and undoes the latest change to a book. Notes closed to agents appear with a lock, to the signed-in owner only.
- **Start from the library**: when no agent is set up yet, *Let's meet* offers the Claude Code or Codex installed on the server with one press, or opens Claude, Claude Code, ChatGPT, or Codex with the first message written. On Windows a Claude Code installed with npm is now found.
- **Talk with your companion in the library**: with `life-mentor agent set claude` or `codex`, the companion answers in `/room` through your own Claude Code or Codex. It holds the first interview, the morning plan, and the daily, weekly, monthly, and quarterly meetings; books arrive on the shelves while you talk, and a conversation carries on where it stopped, also on another device. Important changes wait under **Changes** until you accept them. The agent has no shell or file access, cannot open restricted notes, and stops at a daily limit. Once a day it can tidy the inbox, links, and plan with the new `tidy` skill. Reminders link to the meeting.
- **Memory from your other sessions**: connect a computer and a project with one command from **Connections** in the library (or `life-mentor link code`). When a Claude Code or Codex session there ends, that computer writes a short summary with your own sign-in and sends only that: what was done, what was decided, and the next step. Code and keys are removed first. Each session has one note, and the morning plan, daily circle, and weekly review bring the notes up with their project and computer. See `docs/connections.md`.
- **Speak instead of typing**: press the microphone in a conversation and your words appear in the text field as you say them; read them over and send. The companion answers in writing. The browser does the listening; Chrome and Edge use their makers' speech servers for it.
- The library can be put on a phone's home screen or a computer's app list with its own icon, and links to the demo show a picture.
- **Install and forget**: one command installs everything on macOS, Linux, or Windows (`install.sh`, `install.ps1`), and the server starts by itself after a restart or a crash (`life-mentor service`). `life-mentor status` checks the server, vault, agent, and backup; `life-mentor update` gets the newest version and goes back to the old one if it does not work. The server sends the reminders, so a separate schedule is no longer needed.
- **Backup to a private GitHub repository**: `life-mentor backup connect` keeps a copy of the notes, their history, and the settings, pushed every few minutes with a key that opens only that repository. Changes on both sides are never overwritten; the library shows them and asks. A blank machine is set up from the copy alone with `--restore`. See `docs/backup.md`.
- **Live demo and Turkish guides**: `npm run demo` builds the real web app over an invented library (`demo/`), and a workflow puts it on GitHub Pages once Pages is on. The README, quick start, backup, connections, reminders, self-hosting, and remote guides are also in Turkish, and `CONTRIBUTING.md` explains how to add a garment or a shelf.
- `life-mentor agent install claude` or `codex` also works without Docker: the server and `life-mentor status` find the program it installs, and the sign-in command it prints can be pasted as it is. On Linux, `status` names the systemd journal instead of a log file that is not there.
- Setup says when Claude Code or Codex is not installed instead of asking you to sign in, and prints the line that puts `life-mentor` on your PATH. The web app's text font now ships with it.
- The Docker image can run the agent in the room: `life-mentor agent install claude` or `codex` puts the program into the state volume, where its sign-in stays too. The image also has a `life-mentor` command.
- Commits made by the server are no longer signed, even when Git is set to sign every commit; a signing key that asks for a passphrase made them fail.
- `init` keeps the history of a new vault with git, so writes can be compared and undone from the start (`--no-history` turns it off). The Docker example config does the same; if your vault folder is not a git repository, run `git init` in it or remove `"history": "git"`.
- A Turkish starter vault: `life-mentor init <folder> --lang tr`. Day names, capacity lines, and section headings are understood in both languages.
- Four purposes (`--purpose life,goals,career,learning`), each with its own onboarding questions.
- Search returns the best match first instead of file order, with at most three excerpts per note, and the closest notes (marked `partial`) when none has every term.
- Dependencies: Zod 4, nodemailer 11, the Anthropic SDK 1.x, MCP SDK 1.32.3, and current development tools. `npm audit` reports no known vulnerabilities. Nodemailer 11 refuses malformed addresses that it used to repair, so check `LIFEKERNEL_EMAIL_FROM` and `LIFEKERNEL_EMAIL_TO` if email reminders stop.
- The test suite no longer contacts the Claude API.
- The image workflow labels the image with the commit it was built from (a manual run started from `main` had labeled it with `main`'s commit instead of the tag's), and smoke-tests the image it has just pushed. `scripts/docker-smoke.sh` accepts `SMOKE_IMAGE` to test an existing image and no longer needs a built CLI.
- Docker image published to GitHub Container Registry (`ghcr.io/poyrazavsever/life-kernel`) for amd64 and arm64 whenever a release is published; `docker compose pull` fetches it. Before 1.0, `latest` follows the newest release.
- A quick-start guide (`docs/quickstart.md`): five minutes on your computer, or about thirty to reach Claude.ai or ChatGPT, plus what the first conversation and each day look like.

- Fix: a directory symlink or Windows junction below a vault root no longer lets an agent read or create a note outside the vault; note paths that pass through a link are refused.
- Fix: a note replacement that Windows refuses (the file is held open) now fails and keeps the original. It used to fall back to writing in place, which could truncate the note.
- Fix: a write interrupted after the note changed but before the audit event or git commit finished is completed on retry, once, with the original writer and time; the audit event is no longer written twice.
- Fix: a standalone event stream (`GET /mcp`) is answered with 405. The SDK sends that stream's headers only with its first event, which this server never has, so a proxy waited 100 seconds and answered 524. Found by running the new `scripts/remote-smoke.mjs` against a Cloudflare Tunnel.
- `scripts/remote-smoke.mjs`: a smoke test with credentials for a deployed server (real MCP client over HTTPS, an idle session, wrong-token and wrong-origin paths, the calendar feed, optional phone capture).

## 0.2.0-beta.0 (2026-10-01)

Everything built since 0.1.0-alpha.0, in roadmap phases 0 to 7. 0.1.0 is withheld until ChatGPT and Claude.ai have been verified against a live account; the OAuth flow itself is covered by automated tests.

Stabilization (roadmap phase 7).

- Fix: on Turkish Windows the generated Task Scheduler wrapper could not run from a path with a letter such as `ı` (the console used code page 857, the file is UTF-8), so reminders silently never ran. The wrapper now switches to UTF-8 first.
- Fix: `lifekernel rituals`, `agenda`, `read`, and `list` take an optional vault ID like `today` and `capture` do.
- Fix: the Docker image runs as a non-root user, includes `git` (so `"history": "git"` and `undo` work in a container), reports health, and keeps its state volume writable for any user ID. `scripts/docker-smoke.sh` checks all of this.
- Fix: MCP sessions expire after 30 idle minutes and are capped at 100; an unknown session ID gets a 404 so clients initialize again. A flood of OAuth client registrations can no longer push out a client you connected.
- Fix: write locks. A stale lock is removed under a takeover lock so two processes cannot both take it, a slow holder renews its lock, a holder never deletes a lock another process owns, and Windows `EPERM` while a lock is being deleted counts as contention.
- Fix: `undo` matches the exact request ID (`history-1` no longer finds the commit for `history-12`); `notify-send` ends option parsing before the message.
- Fix: briefs no longer send the `effort` setting to Haiku, which rejects it.
- The Anthropic SDK and nodemailer load on first use; loading the core dropped from 227 ms to 76 ms.
- Tests: onboarding, inbox triage, the weekly review, vault-limited connections, and hostile note text now run end to end through an MCP client. ESLint, `npm audit`, coverage, Dependabot, and a Docker smoke test run in CI.

Insights (roadmap phase 6).

- `insights_period`, `POST /v1/insights`, and `lifekernel insights`: energy and its weekday pattern, focus hours against stated capacity, morning plan and circle consistency, completed and overdue tasks, and open tasks planned on three or more days, with plain observations that cite their numbers and dates. Review agendas include them, and the review skills start from them.
- Prepared briefs, off by default: with `notifications.briefs.enabled`, reminders on agenda channels carry a short brief written by Claude from the ritual's agenda, using the owner's API credentials and server-side fallbacks. `lifekernel brief` previews one.

Central hub (roadmap phase 5).

- `lifekernel init --template personal|startup|work [--id]` creates startup and work vaults and adds them to an existing config with their routes.
- Rollup routes take short, linked outcomes from other vaults; the personal example config gains an `outcome` route, and the weekly review lists the week's outcomes.
- Vault grants: `LIFEKERNEL_VAULTS` for stdio clients (`lifekernel connect <client> --vaults`), named agent tokens (`lifekernel token create|list|revoke`), and per-vault choices on the OAuth consent page. Each connection runs on a kernel view without its ungranted vaults.
- `"history": "git"` commits every applied write in the vault's repository; `lifekernel undo <requestId> [--apply]` restores the previous content as a new commit.
- `lifekernel connect` supports Cursor, VS Code, Windsurf, and Gemini CLI.

Capture and replies (roadmap phase 4).

- Capture: `lifekernel capture`, `POST /v1/capture` (with full write access or the new capture-only `LIFEKERNEL_CAPTURE_TOKEN`), and Telegram messages append to today's inbox note. Redelivered requests are not written twice; concurrent captures are retried.
- The morning plan and daily circle list open inbox items; the circle offers to file each one and marks the inbox note processed.
- Snooze and skip buttons: signed, single-use, day-long links on ntfy reminders (`notifications.actionBaseUrl`), and callback buttons on Telegram.
- Telegram channel: reminders with Start, Snooze, and Skip; `/today`, `/status`, `/snooze`, `/skip`; only the owner's chat is answered. `lifekernel telegram setup` finds the chat ID.
- Email channel over smtps or STARTTLS (nodemailer 10).
- `lifekernel today` prints the focus, due and overdue tasks, inbox count, and rituals.
- The inbox route keeps one note per day; a daily-note lookup prefers the route typed `daily`.

- `lifekernel init` writes `lifekernel.config.json` for the new vault when none exists, with the computer's time zone. A missing config now produces instructions instead of a bare ENOENT.
- The CLI, the stdio server, and the HTTP server read a `.env` file beside the config without overriding variables already set, so scheduled reminder checks see the ntfy topic and other secrets.
- `vaults/` is ignored by Git, so a vault created inside the checkout is never committed.

Ritual reminders (roadmap phase 3).

- `lifekernel tick` sends one reminder when a ritual is due and at most one follow-up, respecting quiet hours, snoozes, and pauses; it is safe to run every few minutes and remembers what it sent.
- Channels: ntfy for phones, desktop notifications on Windows, macOS, and Linux, and HMAC-signed webhooks. Messages are minimal by default, in English or Turkish, with an optional link that opens your AI client on the ritual.
- `lifekernel schedule install` registers the check with Task Scheduler, launchd, or a systemd user timer; `LIFEKERNEL_SCHEDULER=on` runs it inside the HTTP server for Docker and remote mode.
- `snooze`, `skip` (recorded in the vault), `pause`, and `resume`; `notify test` checks a channel.
- The rhythm as an iCalendar feed: `lifekernel ics`, or `/v1/rituals.ics` with its own `LIFEKERNEL_CALENDAR_TOKEN`.
- Example configs include a disabled `notifications` section; see `docs/notifications.md`.

Ritual engine (roadmap phase 2).

- `ritual_status` tool and `POST /v1/rituals/status`: each ritual is not scheduled, upcoming, due, overdue, done, or skipped, with its due time, streak, last completion, and recently missed days. The schedule lives in the method note's frontmatter; days before the vault's first daily note are never counted as missed.
- `ritual_agenda` tool and `POST /v1/rituals/agenda`: what the morning plan, daily circle, and weekly, monthly, and quarterly reviews should cover, assembled from the vault with sources and without a model.
- `context_bundle` includes ritual status for today. Server instructions tell agents to mention a due or missed ritual once and never nag.
- New skills `morning-plan`, `monthly-review`, and `quarterly-review`. The daily circle offers a short catch-up for a missed day; reviews mark themselves complete or skipped. Onboarding records the rhythm.
- Starter vault: ritual schedule keys in `system/Method.md`, a "Plan for today" section in the daily template, monthly and quarterly review templates, and `monthly` and `quarterly` routes. `lifekernel migrate` adds these to older vaults. New CLI commands `rituals` and `agenda`.

Planning data (roadmap phase 1).

- `set_frontmatter` operation and `fields` on `create`, limited to each route's `fields` allowlist; protected keys can never be listed. Decisions can now be accepted, goals finished, and next actions set.
- Frontmatter is read and written with a YAML parser that keeps comments and key order. `ai_access` accepts trailing comments, and an unrecognized value counts as `restricted`.
- Periodic routes (`period: day | week | month | quarter`) keep one note per period, named `2026-10-01`, `2026-W40`, `2026-10`, or `2026-Q4`; new `period_get` tool and `POST /v1/period`.
- `note_list` tool and `POST /v1/notes` list notes by type, status, area, folder, or updated date.
- `tasks_open` tool and `POST /v1/tasks` collect open tasks in Obsidian Tasks format, sorted by due date and priority.
- `vault_search` matches every term in any order, ignores case and accents (so "istanbul" finds "İstanbul"), and filters by `type` and `status`.
- Search, listing, and tasks skip the vault's `ignore` folders (default `_templates`).
- `vault_list` reports each route's period and writable fields.
- Starter layout 3: daily template fields `energy`, `focus_hours`, `morning_plan`, `circle`, `circle_at`, and a tasks convention in the vault's `AGENTS.md`. `lifekernel migrate <vaultId> [--apply]` updates older vaults. New CLI commands `list` and `tasks`.
- Skills use the new tools: the daily circle records energy and marks itself done, the weekly review reads the week's fields and overdue tasks, and decisions are accepted with `set_frontmatter`.

Remote mode for ChatGPT and Claude.ai.

- Single-user OAuth 2.1 authorization server: dynamic client registration, PKCE, owner-secret consent page, rotating refresh tokens, resource-bound tokens, read-only or read-write grants, failed-login lockout.
- `lifekernel:read` and `lifekernel:write` scopes enforced on REST and MCP write tools; MCP sessions are bound to the client that created them.
- Remote mode guide, Docker config with a writable state volume, Caddy example. The container image was built and exercised; live ChatGPT and Claude.ai verification is still open and gates 0.1.0.
- Fix: the audit log no longer copies note text.

Hardening (roadmap phase 0).

- Writes to one vault are serialized across processes with a lock file, so concurrent agents get a hash conflict instead of a lost update.
- Receipts are written as pending before the note changes; a retry after a crash completes the write. Older receipts still replay.
- Modified notes are replaced atomically through a temporary file.
- Audit events for applied writes carry `client.id` (authenticated client) and `client.name` (reported by the client).
- Fix: `validate` and the `ai_access` filter read frontmatter with CRLF line endings or a BOM; on Windows checkouts `validate` reported every note as missing its frontmatter.
- Fix: `append` keeps the note's line endings.
- Fix: slugs transliterate `ı`, `ß`, `ø`, and similar letters instead of dropping them, and a title with no Latin letters gets a slug from its `requestId`, so preview and apply produce the same path.
- `.gitattributes` keeps text files LF in every checkout; CI runs on Linux, Windows, and macOS.
- The server and health endpoint read their version from `package.json`. `LifeKernel` accepts an injected clock for tests.

## 0.1.0-alpha.0

Local-first alpha: Claude Desktop, Claude Code, and Codex over stdio MCP. Remote HTTP still uses a shared bearer token; ChatGPT and Claude.ai need the OAuth work planned for 0.1.0.

- Method-neutral English starter vault: profile, goals, areas, projects, schedule, decisions, current state, daily and weekly notes.
- Write routes with `auto`, `review`, and `deny` policies; `create`, `append`, and `update_section` operations.
- One daily note per date, `daily_get`, `context_bundle`, and `note_backlinks`.
- Skills (onboarding, daily circle, weekly review, second brain, project memory) served through MCP instructions, prompts, and `skill_get`.
- `lifekernel connect` for Claude Desktop, Claude Code, and Codex.
- Fixes: `requestId` is restricted to a safe character set (it was used as a receipt filename); dates use the configured time zone instead of UTC.
