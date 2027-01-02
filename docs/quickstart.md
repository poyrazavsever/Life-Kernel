# Quick start

*[Türkçe](quickstart.tr.md)*

Mentor Agent gives the AI you already talk to a memory it can read and update: a folder of Markdown notes that you own. Set it up once, then spend about fifteen minutes each evening telling your AI how the day went; it records the day, plans tomorrow, and keeps a trail of what you decided.

Pick the path that fits how you use AI:

| You use | Path | Time |
| --- | --- | --- |
| Claude Desktop, Claude Code, Codex, Cursor, VS Code, Windsurf, Gemini CLI or Antigravity | [A. On your computer](#a-on-your-computer) | about 5 minutes |
| Claude.ai or ChatGPT in the browser or phone app | [B. Reachable from the internet](#b-reachable-from-the-internet) | about 30 minutes, once |

Both use the same vault, the same skills, and the same first conversation.

## A. On your computer

You need [Node.js](https://nodejs.org) 22 or newer and Git. For [Gemini or Antigravity](clients.md#google-agents), follow the Google setup after creating the vault. For subscription-based room chat, use [Claude Code](https://code.claude.com/docs) or [Codex](https://developers.openai.com/codex/cli) in the terminal, signed in with your own subscription (`claude auth login` or `codex login`); the desktop apps are not enough. You can also talk in the AI app you connect below.

On macOS or Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/mentor-agent/main/install.sh | sh
```

On Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/poyrazavsever/mentor-agent/main/install.ps1 | iex
```

It asks a few questions; when you are not sure, press Enter. It installs to `life-mentor` in your home folder, and starts the server. The server starts again by itself whenever you sign in, or on Linux with the machine, and after a crash. At the end it shows an address and a password. Open the address, dress your companion (your choices are saved by themselves), then press **Go to the library**. Running the installer again is safe.

Three commands for later. On Windows, write `npm run cli --` in the `life-mentor` folder instead of `mentor-agent`.

```bash
mentor-agent status     # is everything all right?
mentor-agent update     # get the newest version; if it does not work here, the old one comes back
mentor-agent backup connect
```

If `mentor-agent` is not found, run the line the installer printed at the end and open a new terminal.

The last command keeps a copy of your notes in a private GitHub repository; see [backup](backup.md). If you moved Node.js or the folder, run `mentor-agent service install` again. `mentor-agent service uninstall` stops the server for good.

<details>
<summary>By hand, without a server that starts by itself</summary>

```bash
git clone https://github.com/poyrazavsever/mentor-agent.git
cd mentor-agent
npm install
npm run build
npm run cli -- init ./vaults/personal
npm run cli -- doctor
```

For a Turkish vault add `--lang tr`. `init` copies a starter vault into `vaults/personal` and writes `life-mentor.config.json` next to it, with your computer's time zone. `doctor` should report `"ok": true`. `npm run cli -- setup` turns this into the full install later.

</details>

Your notes are in `~/life-mentor/vaults/personal`. Open that folder as a vault in [Obsidian](https://obsidian.md) if you use it. Any Markdown editor works too.

You can talk to your companion in the library right away: go to [your first conversation](#your-first-conversation). To use the same memory in another AI app too, connect it. This prints the exact setting to paste, with the right paths for your machine:

```bash
mentor-agent connect claude-desktop    # or claude-code, codex, cursor, vscode, windsurf, gemini-cli
```

Follow the printed instruction (Claude Desktop: merge the block into its config file and restart the app; Claude Code: run the printed `claude mcp add` command). Then go to [your first conversation](#your-first-conversation).

## B. Reachable from the internet

Claude.ai and ChatGPT connect over HTTPS from the cloud, so Mentor Agent has to be reachable at a public address and sign you in with OAuth. You need a domain name. The easiest way to publish a service from your own computer is a [Cloudflare Tunnel](remote.md#run-it-from-your-own-computer-with-a-cloudflare-tunnel); a small server works too. Either way, the computer or server has to be on while your AI uses it.

You need Docker, Node.js 22 or newer, and Git.

1. **Get the code and a vault.**

   ```bash
   git clone https://github.com/poyrazavsever/mentor-agent.git
   cd mentor-agent
   npm install && npm run build
   npm run cli -- init ./vaults/personal
   cp life-mentor.config.docker.example.json life-mentor.config.json
   ```

   The Docker config maps the vault to `/vaults/personal` inside the container and keeps state in a volume.

2. **Choose an owner secret.** It is the password you type once when you connect an AI app, so only you can authorize it. Make it long and random:

   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```

3. **Create `.env`** next to `compose.yaml`, with your address and that secret. Keep this file out of Git; it is already ignored.

   ```bash
   LIFE_MENTOR_PUBLIC_URL=https://life-mentor.example.com
   LIFE_MENTOR_OWNER_SECRET=<the secret from step 2>
   ```

4. **Start the server.** This builds the image from the checkout:

   ```bash
   docker compose up -d --build
   ```

   Once a release newer than `0.2.0-beta.0` is out, `docker compose pull` followed by `docker compose up -d` skips the build. On Linux, also put your user and group IDs in `.env` (`LIFE_MENTOR_UID`, `LIFE_MENTOR_GID`, from `id -u` and `id -g`) so the notes it writes stay editable by you.

5. **Publish it** at the address from step 3 with a [Cloudflare Tunnel](remote.md#run-it-from-your-own-computer-with-a-cloudflare-tunnel) or a reverse proxy that terminates HTTPS and forwards to `127.0.0.1:8787`. Do not put Cloudflare Access in front of it; Mentor Agent's own sign-in is the gate.

6. **Check it** before you connect anything:

   ```bash
   npm run cli -- check-remote https://life-mentor.example.com
   ```

   Every line should say `PASS`. A failing line says what to fix.

7. **Connect your AI app.**
   - **Claude.ai:** Settings, Connectors, add a custom connector, and enter `https://life-mentor.example.com/mcp`.
   - **ChatGPT:** in Settings, find Apps (Connectors) and turn on developer mode, then create a connector with the same URL and OAuth sign-in. ChatGPT has not been verified end to end yet; if it cannot connect, [open an issue](https://github.com/poyrazavsever/mentor-agent/issues) with the error it shows.

   Menu names in both products change from time to time; look for "custom connector" or "developer mode".

   Your browser then opens Mentor Agent's consent page. Check the app's name, choose what it may do (leave "Allow writing notes" on so it can keep your vault up to date, and pick which vaults it sees), type your **owner secret**, and approve.

Now you are ready for [your first conversation](#your-first-conversation).

## Dress your companion

The HTTP server has a studio where you dress your companion, give it a name, set how it talks, and choose what it is for. Open `/studio` on your server's address (`https://…/studio`) and sign in with the owner secret from `.env`.

On your own computer, open `http://localhost:8787/studio` and use the password the installer showed; it is `LIFE_MENTOR_API_TOKEN` in `~/life-mentor/.env`. If you installed by hand, put a long random value there and start the server with `npm run dev:http`.

You can skip this and come back later. Your companion works without it.

## Visit the library

`/room` opens **Today**. Choose **Start first meeting** to set a goal and your available time. Switch goals with **Goals**. In **List**, use Tab and Enter to open a stage. **Open source** shows the record behind the last attempt. Select **Open weekly plan** to adjust your time.

Use **Library** in the top bar for the classic view (`/room/#/library`). It is a room you walk through from left to right, with the arrow keys, the mouse wheel, by dragging, or with the map at the bottom. Each area of your life has a bookcase and each note is a book, thicker the more is written in it; daily notes are bound into one volume a month. A book opens as a book: turn its pages with the arrows, the arrow keys, or a swipe. You can open and search every book, see who wrote it and from which source, and follow links between books. When an agent writes something, your companion carries the book to the shelf while you watch. A sign shows the next meeting; click it to start.

**Changes** lists what agents wrote, line by line, and can undo the latest change to a book. **Settings** holds the language, the page sound, and signing out. Notes are only read here; you edit them in Obsidian or any editor. Books with a lock are notes that agents cannot open, or only with your permission.

**Map** shows your books and the links between them. Click a book to see what it is linked to and follow the chain; the list beside the map does the same from the keyboard. In an open book, **Show on the map** starts from that book.

## Let your companion answer in the library

Your companion can talk with you in the library itself: the first interview, the daily and weekly meetings, and anything in between. Choose Claude Code or Codex with your subscription, or [Gemini or Antigravity SDK](clients.md#google-agents) with a Google API key.

1. Install [Claude Code](https://code.claude.com/docs) or [Codex](https://developers.openai.com/codex/cli) on the machine that runs the server, and sign in as the same user (`claude auth login` or `codex login`). Then press **Let's meet** in the library and pick it there, or go on with the next step.
2. If you chose it during the install, only the last line is needed. It also restarts the server, so that the server finds the program:

   ```bash
   mentor-agent agent set claude    # or codex; "off" removes it
   mentor-agent agent status
   mentor-agent service install
   ```

   For a new vault you can do it in one step: `npm run cli -- init ./vaults/personal --agent claude`.
3. Open `/room` and press **Let's meet**. You can stop at any point and carry on another day, on another device.

Your companion writes down what you talk about without asking. Everything it writes shows under **Changes** and can be undone, new books included. It has no access to a shell or to files on the computer, and it cannot open restricted notes.

The settings live under `agent` in the config: `dailyTurns` (answers a day, 80 by default), `tidyTime` (when it sorts the inbox and mends links, `05:00` by default; remove the line to turn it off), `model`, `command` (the program's path, if it is not found; on Windows it has to be the `.exe`, not the `.cmd` that npm installs), `web`, and `vaults`. To pay by API key instead of a subscription, set `LIFE_MENTOR_AGENT_API_KEY`. The Docker image contains neither program; you install the one you want into it, see [self-hosting](self-hosting.md#an-agent-in-the-container).

### The conversation page, files, and web search

A conversation fills the page. Meetings and earlier conversations stand at the side, and **New conversation** starts over; conversations are kept for 30 days. This works the same with Claude Code, Codex, Gemini, and Antigravity.

- **Files:** press **+**, paste, or drop up to 5 files on the page: pictures, PDFs (10 MB each), and text files such as Markdown, CSV, or code (400 KB each), 14 MB together. Codex gets the text of a PDF, not its pictures. A file stays with its conversation and is not added to your vault; ask your companion to write down what you want to keep.
- **Folders:** **+**, then **Folder** sends the text files of a folder as one (200 files and about 380 KB at most). Built, installed, and hidden files stay behind, and so do files that usually hold keys or passwords.
- **Notes and commands:** `@` points to a note, so your companion reads it before it answers. `/` at the start of a message lists what you can do.
- **Model:** the button with the program's name shows the models it offers. The choice counts for conversations; tidying in the background keeps the model from the config.
- **Web:** the globe turns the web search on or off. Your companion names its sources. Searches go to your AI provider and count toward your plan or API costs. To close the search for good, set `"web": false` under `agent` in the config.

### Speak instead of typing

When **Today** suggests a subject room, both chat and microphone open in that room. Use the links above the conversation to open the lesson, evidence or review. **Return to room chat** takes you back to the same thread.

Unsent drafts survive a reload in this tab when session storage is available. Signing out clears this tab’s drafts. To continue elsewhere, select **Sync draft** and open the same conversation on the same server. For an unsent first message, select **New conversation**. Only text is shared. Reattach files and notes separately. A conflict preserves the local text until you choose **Use server copy**. Empty the field and sync again to clear the shared draft. If the acknowledgement is lost, retry the unchanged message to reuse its request ID.

Press the microphone beside the text field and talk. Your words appear in the field as you say them, through pauses too. While listening, press the check mark or microphone to finish dictation. Review your text and press **Send** or Enter on a physical keyboard. If permission is denied, choose **Continue typing**. Your companion answers in writing. Listening also stops when you type, leave the page, or say nothing for a while.

- **Your speech:** the browser turns speech into text. Chrome and Edge send the sound to their makers' servers for that. Mentor Agent receives only the text, like a message you typed. Firefox cannot listen, so it shows no microphone.
- **Better, and on your own server:** run `mentor-agent speech install` once. Your server then writes down what you say, understands English words in Turkish sentences, and is given the names from your rooms. The sound goes nowhere else and is not stored, and it works in Firefox too. See [speech recognition on your server](self-hosting.md#speech-recognition).
- **On a phone or another computer:** browsers allow the microphone only over https, so use your [remote address](remote.md). On the computer that runs the server, `http://localhost:8787` is enough.

## Bring in your other work

Under **Connections** in the library, press **Connect a computer** and run the command it shows there. From then on, each Claude Code or Codex session there leaves a short note in the library. Details: [memory from your other sessions](connections.md).

## Your first conversation

In the library, press **Let's meet**. In another AI app, say:

> Set up my Mentor Agent vault.

The assistant loads the onboarding skill and interviews you. Expect fifteen to thirty minutes:

- It asks two or three related questions at a time and accepts messy, voice-note style answers in any order, in your own language.
- It covers your roles and responsibilities, short, medium, and long-term goals, current projects, when you are available, what a good and a bad day look like, and what you want kept private.
- It offers planning methods (themed days, time blocks, a daily top three, or a minimal rhythm) and lets you pick or mix. Nothing is imposed.
- Anything you do not know or do not want to say stays blank. It does not guess dates or numbers.
- At the end it shows you the whole map once, asks for one approval, and then writes everything.

In the library nothing waits for approval: books reach the shelves as you talk. If something is wrong, undo it under **Changes**.

## Every day after that

Run `mentor-agent today` for a quick look at your focus, daily capacity after buffer, tasks, next steps and due practice across active mentorships. Capacity is a planning limit and does not subtract time spent. In a connected chat, ask “Show my plan and due practice with mentor_today.” This starts no meeting.

In a subject room open **Roadmap**. For an empty path, choose a shared goal and either the SQL or English task. Answer independently, leaving uncertain items blank. Review your starting step, save the roadmap and use **Add to this week** to reserve time. Ask the mentor for a custom task for other subjects. [Client examples](agent-integration.md#learning-paths)

For one goal, run `mentor-agent context --vault personal --goal goals/interview.md` with your own goal path. Use `goalPath` for the same scope over MCP or REST. [Context details](agent-integration.md#session-context)

Open **This week** and choose the morning plan, daily circle or weekly review. Select **Save draft** to continue later from another client. The next step you choose in the evening appears in **Today** the next morning. Compare actual minutes, open work and pending reviews. **Add to next week** books the suggested action. **Finish meeting** closes the review separately. [Meeting commands](agent-integration.md#resuming-a-meeting)

Open **Skill** to attempt the task independently. For SQL, enter your query and select **Test query**. At 4/5, inspect the missed check and try the new exercise. Marking the lesson as covered leaves the skill open. At 5/5 the first review appears in **Today** the next day. For other subjects agree on five criteria with the mentor and share your work in chat. **Self-report** only records a note. [Test formats and reviews](agent-integration.md#independent-work-and-retention)

Open **This week** to record your desired outcome, starting point, timeframe and meeting cadence. You can resume later. Add availability, set a buffer in minutes and link one action to both a goal and a room. Cancelling time leaves the work intact until you choose whether to shorten or defer it. [Commands and example](agent-integration.md#shared-week)

Use **Save to plan** under a message to record a goal, decision, user statement or mentor observation. Edit the text, select a related goal and preview before saving. Compare both outcomes when replacing a goal. Undo requires Git history. [CLI and MCP example](agent-integration.md#shared-plan)

- **Evening:** in the library, click the **Daily circle** sign and press **Start**. In another AI app, say "Let's do the circle." In about fifteen minutes it records how the day went, ticks what you finished, and sets tomorrow's focus.
- **Morning (optional):** say "Plan my day."
- **Once a week:** say "Let's do the weekly review." It checks the week against the capacity you actually showed and sets next week's commitments.
- **Anytime:** ask "When did I decide X, and why?" or "Where does the Pebble project stand?" Answers cite the note they came from.

Mentor Agent never starts a conversation on its own, in the library either: a meeting begins when you press Start. If you want a nudge at the time you chose, turn on [reminders](notifications.md).

## If something does not work

- **The connector cannot connect.** Run `check-remote` and fix the first failing line. The most common causes are an address that is not HTTPS, a tunnel that is not running, and `LIFE_MENTOR_PUBLIC_URL` that differs from the address you typed.
- **The consent page rejects the secret.** Five wrong attempts from one address lock it for 15 minutes. Copy the secret from `.env` without extra spaces.
- **The assistant does not follow the setup flow.** Add one line to its instructions (a Claude project's instructions, `CLAUDE.md`, or `AGENTS.md`): "For planning, daily circles, and reviews, use the life-mentor server and call `skill_get` first."
- **Nothing is written.** A route can need your approval; the assistant shows a preview and asks. Say yes, or tell it in advance what it may do without asking (it records that in your Method note).
- **See what was written.** Every write is recorded in `audit.jsonl` in the state folder (`.life-mentor-data/`, or the state volume under Docker). A vault made by `init` also keeps each write as a commit (`"history": "git"` in the config), so you can compare and undo changes in the library room or with `npm run cli -- undo <requestId>`.

## Where to go next

[Connecting clients](clients.md) · [Remote mode](remote.md) · [Reminders and capture](notifications.md) · [Self-hosting](self-hosting.md) · [Security model](security-model.md) · [Personal, startup, and work vaults in one hub](hub.md)
