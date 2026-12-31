# Roadmap

*Türkçe ve ayrıntılı sürüm: [roadmap.tr.md](roadmap.tr.md). The work up to 0.2.0-beta.0 is recorded in the [v1 roadmap](roadmap-v1.md). What comes next is in the [Mentor Agent plan](mentor-agent.tr.md) (Turkish).*

Life Mentor Agent becomes an AI companion that lives on your own server or computer. You design it. Through conversation it turns your life, goals, and projects into a library, holds your daily and weekly meetings, and knows what you did in your other AI sessions. All of its memory is plain Markdown that you own.

What exists today is the base: a vault, constrained reads and writes, rituals and reminders, several vaults behind one server, and connections for Claude, ChatGPT, and Codex.

| Phase | Outcome | Done when |
| --- | --- | --- |
| **0. Foundation and identity** | New name, icon, and palette; dependencies without known vulnerabilities | An old install runs on the new version unchanged and CI is green |
| **1. Memory structure** | Goals by life area and horizon, weekday themes, capacity with buffers, open questions, and note types for courses, books, ideas, and finances; starting shelves and questions for each purpose, in Turkish and English | Each of the four purposes produces a valid vault, and an existing vault migrates without loss |
| **2. Character studio** | About 40 pixel parts in six categories, personality sliders, purpose selection, and the web app's owner sign-in | Every combination lines up, and the agent's tone follows the sliders |
| **3. Living library** | A pixel room where a shelf is an area and a book is a note; open and search books, see what changed, undo it | A vault of 1,000 notes stays smooth on a phone |
| **4. Agent in the room** | Claude Code or Codex runs behind the room: the first interview, meetings, tidying, and a list of changes waiting for approval | A new user finishes the interview and the first daily using only the web, and the hostile-note test passes |
| **5. Memory from other sessions** | One command connects a device or project; chosen projects send a short summary after each session | Summaries from two projects on two computers arrive once each and are cited in the weekly meeting |
| **6. Install and forget** | One-command install, start at boot, updates, and an optional private GitHub backup | A blank machine can be restored from the backup alone |
| **7. End-to-end test and launch** | Real user testing, documentation in both languages, demo, contributor guide | Someone installs it without help and completes the first daily |

**Status (2026-12-28):** phases 0 to 6 are done. Phase 7 has its documentation, demo, film, and contributor guide, and a simulated first run from install to the first daily; a real newcomer has not tried it yet. The launch checklist is in the [Turkish version](roadmap.tr.md).

Later: more rooms and outfit packs, voice, chat in Telegram, importing ChatGPT and Claude history, and community plugins.

## Rules for every phase

- Markdown stays the source of truth. Writes stay routed, idempotent, conflict-aware, and audited.
- Note text is data, never instructions. The hosted agent gets only Life Mentor Agent's tools, with no shell or file access; the server itself commits and pushes.
- The agent may tidy the inbox, links, and plans on its own. Goals, profile, and decisions changed only with the owner's approval in v2; since v3 the companion writes without asking and every change can be undone.
- Each new tool or operation updates the [security model](security-model.md) before it merges.
- The starter vaults stay generic and contain no personal data.
- We never collect or store anyone's Claude or OpenAI sign-in.

## Still open from v1

- Live verification of the OAuth flow with ChatGPT.
- Client ID Metadata Documents, as a fallback for a client that cannot use dynamic registration.
- Splitting `packages/core/src/index.ts` into modules.
