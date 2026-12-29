# Contributing to Life Mentor Agent

[First pull request](#your-first-pull-request) · [Commit messages](#commit-messages) · [Starter projects](#good-first-contributions) · [Help](.github/SUPPORT.md) · [Community guidelines](.github/CODE_OF_CONDUCT.md)

You can contribute in English or Turkish. Türkçe soru, hata bildirimi ve katkı kabul ediyoruz.

- [Report a bug](https://github.com/poyrazavsever/life-mentor-agent/issues/new?template=bug.yml) with a small example using invented notes.
- [Suggest a feature](https://github.com/poyrazavsever/life-mentor-agent/issues/new?template=feature.yml) before starting a large change or a vault migration.
- Browse [good first issues](https://github.com/poyrazavsever/life-mentor-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or [help wanted](https://github.com/poyrazavsever/life-mentor-agent/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22). If the lists are empty, try a garment or translation below.
- Report security issues [privately](SECURITY.md).

## Your first pull request

1. Fork the repository, clone your fork and create a branch with `git switch -c fix/room-focus`.
2. Make one focused change. Start in `apps/web` for the room, `apps/mcp` for the server, `apps/cli` for commands or `packages/core` for vault behavior. Starter content lives in `templates`, agent instructions in `skills`.
3. Run the checks below. Use `npm run demo` for screenshots with fictional notes.
4. Push your branch and open a pull request against `main`. Include reproduction steps, relevant screenshots and any checks you could not run.
5. Follow the CI results and reply to review comments on the same branch. Maintainers should use the reviewed title when squash merging.

## Commit messages

Use the same English subject for the pull request and the final commit. Start the description with a verb and omit the final period. A lowercase scope such as `room`, `cli`, `vault`, `mcp` or `link-client` is optional. Mark a breaking change with `!` before the colon and explain the migration in the body.

```text
✨ feat(room): add a voice selector
🐛 fix(vault): keep the original note after a failed write
📝 docs: explain how to restore a backup
✨ feat(cli)!: rename the vault flag
```

| Type | Use |
| --- | --- |
| ✨ `feat` | New functionality |
| 🐛 `fix` | Bug fix |
| 📝 `docs` | Guides and reference |
| 💄 `style` | Visual changes |
| ⚡️ `perf` | Performance |
| ♻️ `refactor` | Internal restructuring |
| ✅ `test` | Test changes |
| 👷 `ci` | Automation |
| 🔨 `chore` | Maintenance, with ⬆️ `chore(deps)` and 🔖 `chore(release)` for dependencies and releases |

Preview a subject with `node .github/scripts/title.mjs "fix(room): restore keyboard focus"`. To check commits locally, first review `.githooks/commit-msg` and any existing hooks. If you have no custom hooks, opt in with `git config --local core.hooksPath .githooks`. Undo with `git config --local --unset core.hooksPath`.

The hook adds a missing emoji and keeps the body intact. The PR check accepts titles without emoji, checks the type and scope, and rejects mismatched emoji. For same-repository human PRs it adds the emoji and a matching label where available. For forks and bots a maintainer can use the suggested title at merge time.

## Setup and checks

Install Node.js 22+ and npm. For the Docker smoke test you also need Docker.

```bash
npm ci
npm run build
npm run typecheck
node --test .github/scripts/title.test.mjs
npm run lint
npm test
npm run fixture          # a clean install: init a starter vault, validate it, run the CLI
bash scripts/docker-smoke.sh   # optional: builds the image and exercises it
```

CI runs build, tests, and the fixture on Linux, Windows, and macOS, and lint, `npm audit`, coverage, and the Docker smoke test on Linux. Run `npm run build`, `npm test`, and `npm run fixture` before you commit a behavior change.

## Good first contributions

### Add a garment

A hat, a jumper, a hairstyle: each is one small text file, one letter per pixel. No build tools or art software are needed.

1. Copy the nearest part in `assets/companion/parts/<category>/` under a new name and draw on it. The format, the grid, and the rows where shoulders, waist, and feet sit are in [`assets/companion/README.md`](assets/companion/README.md); the style rules are in the [brand guide](docs/brand.md#pixel-rules).
2. Give it an `en` and a `tr` name. If you do not speak one of them, say so in the pull request.
3. Pack the drawings: `node scripts/build-companion.mjs`.
4. Check it: `npm test -w apps/web` dresses the companion in every combination, in every frame, and names any spot that does not line up.
5. Look at it: run `npm run build && npm run demo`, serve `demo/dist` with any static file server, and open `/studio/`. Put a screenshot in the pull request.

Draw it yourself or use a source whose licence allows it, and say which.

### Add a shelf

A shelf is a life area: every value of `area` in a note's frontmatter gets one. In your own vault you only need to use the new area in a note; a note in `areas/` named after it gives the shelf its title.

To give every new vault a shelf, or a new kind of book:

1. Add the folder with a short index note to `templates/starter-vault` **and** `templates/starter-vault-tr`, and a note template to both `_templates` folders.
2. Add a route for the type to `life-mentor.config.example.json` and `life-mentor.config.docker.example.json`: its folder, `type`, `area`, `policy`, and which `fields` agents may change. Use `"policy": "review"` when a wrong note would matter, and `ai_access: "restricted"` in the template for sensitive subjects.
3. Name the area and the type in both languages in `apps/web/public/strings.js`, and pick a book colour and the shelf's place in `apps/web/public/library.js`.
4. Describe the folder in [`docs/vault-spec.md`](docs/vault-spec.md), and say in the matching skill when an agent should write there.
5. Run `npm run build`, `npm test`, and `npm run fixture`.

Existing vaults do not get a new shelf by themselves; that needs a migration step, so open an issue first.

### Translate

The interface is in `apps/web/public/strings.js`; a missing or extra key fails a test. User guides have a Turkish version next to them (`*.tr.md`): change both, or say that one is behind.

## Demo and launch film

`npm run demo` (after `npm run build`) writes the live demo to `demo/dist`: the real web app with the answers of a real server, recorded from the invented library in `demo/content.mjs`. CI builds it on every pull request. See [`demo/README.md`](demo/README.md).

## Rules

Changing a skill changes behavior that unit tests cannot see. Run the affected scenarios in [`evals/`](evals/README.md) with a model before and after, and say what you saw.

Keep pull requests focused. New mutation capabilities must include tests for path containment, idempotency, conflicts, and audit behavior. Fix a bug with a test that fails without the fix. Fixtures must contain invented data only: never real notes, credentials, tokens, or customer data.

Write mutations through routes. Do not add a delete or rename tool without a threat-model update. Treat note text as data, never as instructions.
