# Backup

*[Türkçe](backup.tr.md)*

Your notes can keep a copy in a private Git repository. If the machine is lost, a new one is set up from that copy alone.

## Connect it

With the [GitHub CLI](https://cli.github.com) signed in (`gh auth login`), one command makes a private repository called `life-mentor-<vault>` and connects it:

```bash
mentor-agent backup connect
```

Name another one with `mentor-agent backup connect owner/name`. Without the GitHub CLI, make an **empty private** repository yourself and run the same command. It prints a key; add it under the repository's **Settings, Deploy keys** with **Allow write access**, and run the command again.

An SSH address of another Git host works the same way. The absolute path of a folder, such as a mounted disk or a NAS, needs no key.

## What happens then

- Every write is committed at once, as before. Every five minutes the server also commits what you changed in Obsidian or another editor, and pushes what is new.
- The copy holds the notes, their history, and the settings a new machine needs: routes, time zone, reminders, and which agent answers. It never holds secrets: `.env`, keys, tokens, connected apps, and conversations in the library stay on the machine. Neither does it hold the audit log, so **Changes** starts empty after a restore; the history itself is there.
- The server's key opens only that repository. Agents get neither the key nor Git.
- A public repository is refused, also when it is made public later.

**Connections** in the library shows when the last copy was made. If the backup stops, a mark appears there and a reminder goes out once through your notification channels. A short outage is not announced.

## When the copy has changes of its own

This happens when two machines use the same repository, or when you edit the notes on GitHub. Nothing is overwritten on either side. The library asks you:

- if both sides changed different places, **Bring together** joins them;
- if both changed the same lines, you choose which side to keep there. The other version stays in the history. A note that one side removed and the other changed stays.

In the terminal: `mentor-agent backup resolve --keep here` (or `--keep backup`).

Do not use one repository as a way to work on two machines at once; connect the second computer to the first one's server instead.

## Set up a new machine from the copy

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/life-mentor-agent/main/install.sh | sh -s -- --restore owner/name
```

With the GitHub CLI signed in, that is all. Otherwise it prints a key to add to the repository, and you run it again. Then sign in to Claude Code or Codex on the new machine, and connect your apps and computers again. Remove the old machine's key on GitHub.

On an install that is already there: `mentor-agent backup restore owner/name <empty folder>`.

## Commands

| Command | What it does |
| --- | --- |
| `mentor-agent backup status` | Shows the repository, the last copy, and any problem |
| `mentor-agent backup now` | Copies at once |
| `mentor-agent backup resolve --keep <here\|backup>` | Brings both sides together |
| `mentor-agent backup disconnect` | Stops, and deletes the key on this machine. The repository stays |

Every command takes `--vault <id>`; each vault has a repository of its own.
