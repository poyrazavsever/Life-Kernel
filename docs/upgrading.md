# Upgrading

## From Life Mentor Agent

Life Mentor Agent became Mentor Agent in January 2027. The command is now `mentor-agent`; `life-mentor` keeps working for one release. Update as usual with `life-mentor update` (or `git pull`, `npm install`, `npm run build`), and use the new command afterwards. The repository is now `poyrazavsever/mentor-agent`; GitHub forwards the old address, so `update` keeps working. Your folder, config file, `LIFE_MENTOR_` variables, services, tokens, and connected AI apps keep their names and need no change.

Mentorship rooms need two new folders and routes (vault layout 5). See what would be added, add it, and restart the server:

```bash
mentor-agent migrate <vaultId>
mentor-agent migrate <vaultId> --apply
```

Until then the library says that the vault has no room for mentorships yet; everything else works.

## From Life Kernel

Life Kernel became Life Mentor Agent in December 2026, and the repository moved to `poyrazavsever/life-mentor-agent`; GitHub forwards the old address. In commands, files, and variables the short name is `life-mentor`. The old names keep working for one release, so you can update first and tidy up when it suits you. Nothing on your disk is renamed for you.

### On your computer

```bash
git pull
npm install
npm run build
```

To let the server start by itself from now on, also run `npm run cli -- setup`; it keeps your config, notes, and password. Otherwise that is all that is required. Your config, vault, tokens, and connected AI apps stay as they are. When you have a moment:

| Old name | New name | What to do |
| --- | --- | --- |
| `lifekernel.config.json` | `life-mentor.config.json` | Rename the file, then update `LIFEKERNEL_CONFIG` in each AI app's settings to `LIFE_MENTOR_CONFIG` with the new path. `npm run cli -- connect <client>` prints the new entry; remove the old `lifekernel` one so the tools do not appear twice. |
| `LIFEKERNEL_*` in `.env` | `LIFE_MENTOR_*` | Change the prefix. If both are set, the new one wins. |
| `.lifekernel-data/` | `.life-mentor-data/` | Rename it only together with `stateDir` in the config. |
| `.lifekernel/` in a vault | `.life-mentor/` | Rename the folder, or leave it. |
| `lifekernel` command | `life-mentor` | Use the new one. |
| Scheduled reminders | | Run `npm run cli -- schedule install` again after renaming the config. It replaces the old task, so reminders do not arrive twice. |

If a new and an old file both exist, the new one is used and the old one is ignored.

### With Docker

The compose service and the config file it mounts have new names, so this takes two extra steps:

```bash
git pull
mv lifekernel.config.json life-mentor.config.json
docker compose up -d --build --remove-orphans
```

`--remove-orphans` removes the old `lifekernel` container, which would otherwise keep port 8787. Your `.env` works unchanged. The state volume is still called `lifekernel-state`, so connected apps stay signed in.

Use `--build` until a release newer than `0.2.0-beta.0` is published. From then on images are at `ghcr.io/poyrazavsever/mentor-agent`; the old `life-kernel` image stays available but no longer updates.

## Webhooks and API clients

Webhook requests carry `x-life-mentor-timestamp` and `x-life-mentor-signature`, and the same values under the old `x-lifekernel-*` names. Tokens you already created keep their access; their scopes are now listed as `life-mentor:read` and `life-mentor:write`. `/health` reports the service as `life-mentor`.
