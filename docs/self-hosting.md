# Self-hosting

*[Türkçe](self-hosting.tr.md)*

Mentor Agent is designed for a small single-user host. A 1–2 GB VPS is sufficient for the current text-only service; actual disk use is dominated by the user's vault and backups.

## Directly on a server

The same command as on a computer sets up a Linux server with systemd. Run it as an ordinary user, not as root:

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/mentor-agent/main/install.sh | sh -s -- --url https://mentor.example.com
```

The server then starts with the machine, before anyone signs in, and listens on `127.0.0.1:8787`. Put HTTPS in front of it with a [Cloudflare Tunnel or a reverse proxy](remote.md). `mentor-agent status` tells whether the server, the agent, and the backup are all right, and ends with an error code when something is not, so a monitor can use it. `/health` answers without a sign-in.

To let your companion answer, run `mentor-agent agent install claude` (or `codex`) and sign in with the command it prints. The server's messages are in `journalctl --user -u life-mentor`.

If the installer says the service could not be kept running without a sign-in, run `sudo loginctl enable-linger <user>` once.

### Speech recognition

The microphone in the library works without this: the browser writes down what you say. Your own server does it better, above all with technical words and with two languages in one sentence, and the sound then stays on it:

```bash
mentor-agent speech install
mentor-agent service restart
```

It needs Python 3.10 or newer with `venv` (on Debian and Ubuntu `sudo apt install python3-venv`; `--python <path>` picks another one), about 2.5 GB on the disk, and 1.8 GB of free memory while somebody speaks. The recognizer starts when the microphone is pressed and leaves the memory after a quarter of an hour. On two processor cores a sentence takes two to three seconds. It is [faster-whisper](https://github.com/SYSTRAN/faster-whisper) with the Whisper large-v3-turbo model, both under the MIT license, kept in `speech/` in the state folder. `mentor-agent speech` tells whether it is ready, and `mentor-agent speech off` goes back to the browser. `speech.threads` in the config limits the processor cores. The Docker image has no Python, so there the browser keeps listening.

### Updating by itself

`mentor-agent update` brings a server installed this way up to date, and puts the old version back if the new one does not answer. In your own fork, GitHub can run it over SSH after each push to `main` that passes the tests:

1. Make a key for this only, without a passphrase: `ssh-keygen -t ed25519 -N "" -f update_key`.
2. On the server, as the user that runs Life Mentor, add one line to `~/.ssh/authorized_keys`. With it the key can start the update and nothing else:

   ```text
   restrict,command="flock -w 900 $HOME/.life-mentor-update.lock $HOME/.local/bin/mentor-agent update" ssh-ed25519 AAAA... update
   ```

3. In the repository's **Settings → Environments**, make `server`, allow only the `main` branch, and add three secrets: `UPDATE_SSH_KEY` (the private key), `UPDATE_SSH_TARGET` (`user@host`), and `UPDATE_KNOWN_HOSTS` (the host's address and its line from `/etc/ssh/ssh_host_ed25519_key.pub`). Then delete the private key from your computer.
4. Under **Settings → Secrets and variables → Actions → Variables**, set `UPDATE_SERVER` to `on`. Any other value stops the updates.

The server follows the repository it was cloned from, so it must be a clone of the fork. Whoever can push to `main` decides what runs on it. A failed update shows as a failed `update-server` job.

## With Docker

1. Copy `life-mentor.config.docker.example.json` to `life-mentor.config.json`. Vault paths are `/vaults/...` inside the container and `stateDir` is `/state` (a writable volume; the config itself is mounted read-only).
2. Set `LIFE_MENTOR_API_TOKEN` (trusted clients), or `LIFE_MENTOR_PUBLIC_URL` and `LIFE_MENTOR_OWNER_SECRET` (ChatGPT and Claude.ai, see [remote mode](remote.md)). Keep them out of Git.
3. Set the exact HTTPS origin if a browser client will connect.
4. Find your user and group IDs with `id -u` and `id -g` on the server and put them in `.env` as `LIFE_MENTOR_UID` and `LIFE_MENTOR_GID` (both default to 1000). The container runs as that user, not as root, so the notes it writes in `./vaults` stay editable by you and by Obsidian. Any user ID works: the state volume is writable by everyone, like `/tmp`.
5. Start the server. `docker compose pull` fetches the published image (`ghcr.io/poyrazavsever/mentor-agent`, for amd64 and arm64; set `LIFE_MENTOR_VERSION` in `.env` to pin a release such as `0.3.0-beta.0`, otherwise it follows `latest`), then `docker compose up -d`. To build this checkout instead, run `docker compose up -d --build`; you need that until a release newer than `0.2.0-beta.0` is out, which will be the first at this address. The image includes `git`, so `"history": "git"` and `mentor-agent undo` work for a vault that is a git repository (run `git init` in the vault folder first). `docker compose ps` shows the container as healthy once `/health` answers.
6. Reverse proxy `127.0.0.1:8787` through Caddy, nginx, or a private tunnel with TLS.
7. Back up the notes to a private repository: `docker compose exec life-mentor mentor-agent backup connect <owner/name>` prints a key to add to it; run it again afterwards. See [backup](backup.md). Audit events, write receipts, tokens, and reminder state are in the state volume and not in that backup. To keep them too, run the command below. The name before `_lifekernel-state` is that of your folder; check it with `docker volume ls`.

   ```bash
   docker run --rm -v mentor-agent_lifekernel-state:/state -v "$PWD":/backup alpine tar czf /backup/life-mentor-state.tgz -C /state .
   ```

   The volume name is prefixed with the compose project name; `docker volume ls` shows it.

To update, run `docker compose pull` and `docker compose up -d`.

To set up a new machine from a backup, leave `./vaults/personal` missing or empty, and run `docker compose run --rm life-mentor mentor-agent backup restore <owner/name> /vaults/personal` before the first start. The first run prints a key for the repository; the second brings the notes back.

Backups over SSH need a user ID (`LIFE_MENTOR_UID`) of 0 or between 500 and 2100: SSH refuses to run as a user the image does not know.

### An agent in the container

The image contains neither Claude Code nor Codex. You install the one you want and sign in with your own account; both end up in the state volume and survive a new image.

```bash
npm run cli -- agent set claude
docker compose restart
docker compose exec life-mentor mentor-agent agent install claude
docker compose exec life-mentor claude auth login
```

For Codex, write `codex` in the first three and end with `docker compose exec life-mentor codex login --device-auth`. The first command changes the config on the host; you can also add `"agent": { "runner": "claude" }` to it by hand. Run `agent install` again to update the program.

### Network

The compose file binds the host port to loopback. Preserve that binding. Remote exposure should happen through the TLS reverse proxy, ideally behind a VPN or identity-aware access layer.
