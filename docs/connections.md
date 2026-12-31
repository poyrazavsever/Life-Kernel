# Memory from your other sessions

*[Türkçe](connections.tr.md)*

Connect a computer once, and when a Claude Code or Codex session in one of its projects ends, a short note arrives in your library: what was done, what was decided, and the next step. Your companion brings these up in the morning plan, the daily circle, and the weekly review, and names the project and computer each came from.

## Connect a computer

The computer needs Node.js 22 or newer, and Claude Code or Codex signed in **in the terminal**.

1. Open the library (`/room`), go to **Connections**, and press **Connect a computer**. Without the web app: `npm run cli -- link code`.
2. On that computer, run the command it shows, in any folder. It looks like this:

   ```bash
   curl -fsSL https://library.example.com/link.mjs | node --input-type=module - connect --server https://library.example.com --code ABCDE-FGHJK
   ```

   The code works once, for ten minutes. In Windows PowerShell 5, write `curl.exe` instead of `curl`.
3. Codex runs a new hook only after you trust it: open `codex`, type `/hooks`, and trust it. Claude Code needs nothing.

If your library runs on your own computer, its address works only there. To connect other computers, the server must be reachable from them; see [remote mode](remote.md). An address without https is refused unless you add `--allow-http`, for a network you trust.

From then on every project on that computer is included. A project gets its name from its folder, and the server hears of it with its first note. Sessions in your home folder itself are not recorded. To leave a project out, with everything in its folder, run this there:

```bash
node ~/.life-mentor/link.mjs exclude
```

The list of excluded folders stays on that computer. If you would rather choose each project yourself, add `--only` to the connect command, run it in a project's folder, and use `add` in the next one. A computer connected before January 2027 works that way; `node ~/.life-mentor/link.mjs add` once and then `... all` includes everything there.

## What happens when a session ends

1. The tool's session-end hook starts `~/.life-mentor/link.mjs` in the background. Sessions in excluded folders, and outside connected projects when you chose them yourself, are ignored. A Git worktree belongs to its main folder.
2. The program reads the session's transcript on that computer and keeps only what you and the AI said. Tool calls, file contents, and command output are left out; code blocks and anything that looks like a key or password are removed.
3. The same tool (Claude Code with Haiku, or Codex with its default model) writes the summary with your own sign-in, without tools, settings, or hooks. This uses a little of your plan. If nothing worth keeping happened, nothing is sent.
4. The summary is cleaned again and sent: a title, up to six short lines each for what was done and decided, and one next step. The server cleans it once more and files it on the `session` route.

A session has one note, however often it is sent. If you continue the session later, its note is updated. If the server or the AI tool is not available, the note waits on the computer; it is tried again for about ten minutes, and then after the next session.

A session that is killed, or left open, sends nothing until it is ended properly. Claude.ai, ChatGPT, and other apps have no such hook; there the agent records work with the `project-memory` skill when you ask.

## Commands on the computer

| Command | What it does |
| --- | --- |
| `node ~/.life-mentor/link.mjs status` | Shows the server, projects, hooks, and what waits, with the reason |
| `... exclude [folder]`, `... include [folder]` | Leaves a folder out, or takes it back in |
| `... all` | Includes every project on this computer |
| `... add` | Connects the project in this folder, when you choose them yourself |
| `... homework [folder]` | Opens a homework folder for your mentor, see below |
| `... send` | Sends what waits now |
| `... remove` | Disconnects the project in this folder and leaves it out |
| `... disconnect` | Removes the hooks and keys, and disconnects the computer |

`~/.life-mentor/link.log` says what happened to each session, without its content.

On the server, **Connections** or `mentor-agent link <list|remove <device> [project]>` shows and removes computers and projects. A removed key stops working at once; notes that already arrived stay.

A project removed on the server is left out from then on, until you run `include` or `add` in its folder.

## Homework

In a software [mentorship room](mentorships.md) your mentor sets tasks that you write on your own computer. To let it look at the result, run this in the folder of the task and leave it open:

```bash
node ~/.life-mentor/link.mjs homework
```

Then say in the room that you are done. The mentor can list the files, read them, and run `dotnet build` and `dotnet test`, and answers with what came out. It cannot change a file.

- The commands are on a list on your computer, and the server cannot add one. Allow more with `--allow "npm test"`; it is remembered for that folder.
- Everything the mentor does is shown in that terminal. Ctrl+C closes the folder.
- Hidden files, files whose names sound like a secret, and what a build made or fetched (`bin`, `obj`, `node_modules`) are left out, and strings that look like keys or passwords are removed. The rest of what the mentor reads goes to your AI provider, like the conversation itself.

## When nothing arrives

- `status` shows `Not logged in`: sign in with `claude auth login` or `codex login` in the terminal. The sign-in of a desktop app is not used.
- `"codex": false` under `hooks`: run `add` again. If it is `true`, check that you trusted the hook with `/hooks`.
- The vault's `session` route must have the policy `auto`.
- The transcripts of both tools have no documented, stable format. If an update changes it, `link.log` says `nothing new`; update the server, then run `add` in the project's folder, which also fetches the server's current program.
