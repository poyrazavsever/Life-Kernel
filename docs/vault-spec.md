# Vault specification v1

Every managed note is UTF-8 Markdown with YAML frontmatter. Normal notes require:

- `id`: stable note identity;
- `type`: note class;
- `status`: lifecycle state;
- `area`: owning area;
- `privacy`: human privacy label;
- `ai_access`: `context`, `restricted`, or `none`;
- `created` and `updated` when the note is generated;
- `source` and `source_date` for agent-written facts.

The server never returns `ai_access: none` notes. `restricted` notes require an explicit `includeRestricted: true` request; ordinary search and read calls omit them. Privacy labels still do not encrypt files, so a deployment must enforce filesystem and network access separately.

Tasks live in one canonical project or area note. Session notes contain evidence and link to that task. Decisions retain rationale and status. Unknown facts remain blank.

## Starter layout (layout version 5)

The starter vault is a method-neutral scaffold in English or Turkish (`mentor-agent init <folder> --lang tr`). Both languages use the same paths, frontmatter keys, and values; only headings and text differ, and a section is found by its heading in either language. `.life-mentor/vault.json` records the `locale`. Folders exist for planning evidence, not for a prescribed method.

| Path | Purpose | Note `type` |
| --- | --- | --- |
| `profile/` | Who the user is and how agents should talk to them | `profile` |
| `goals/` | One note per goal; `horizon` is `short`, `medium`, or `long`, and `area` is its life area. `Goals.md` maps areas against horizons | `goal` |
| `areas/` | Ongoing responsibilities | `area` |
| `projects/` | Bounded efforts; `due` and `next_action` are optional | `project` |
| `schedule/` | `Availability`, `Capacity` (stated hours and a buffer), `Week Themes`, and `Near-Term Plan` | `schedule`, `plan` |
| `system/Method.md` | The planning method the user chose during onboarding, and the vault's `purposes` | `method` |
| `decisions/` | Decisions with `decided_on` and `supersedes`; `status` is `proposed` until the user accepts | `decision` |
| `daily/`, `reviews/` | One note per day and per week | `daily`, `weekly-review` |
| `state/Current State.md` | Dated snapshot of where things stand | `state` |
| `state/Open Questions.md` | What an agent needs to know and must not guess | `state` |
| `courses/`, `books/` | One note per course or book; those with `status: active` appear in reviews | `course`, `book` |
| `mentorships/` | One note per mentorship room: `kind`, `teaching`, `outfit`, the roadmap, and the topics to practise | `mentorship` |
| `lessons/` | One note per lesson; `mentorship` is the path of its room | `lesson` |
| `ideas/` | Ideas that are not commitments; `new`, `adopted`, or `dropped` | `idea` |
| `finances/` | Income, subscriptions, debts, savings; new notes are `restricted` | `finance` |
| `companion/Companion.md` | The companion's name and character settings | `companion` |
| `sessions/` | Evidence from agent work sessions | `session` |

Conventions: goals, decisions, and sessions are never deleted; their `status` changes. Tasks live in one project or area note. Unknown values stay blank. Agents follow `system/Method.md` rather than imposing a method, and converse in the user's language while keeping note headings in the template language.

A route with `"aiAccess": "restricted"` creates restricted notes. The finance route uses it.

## Purposes and the companion

`purposes` in `system/Method.md` holds any of `life`, `goals`, `career`, `learning`, `health`, `money`, `habits`, and `creating`. Set it with `init --purpose life,learning` or during onboarding. Each purpose has its own interview questions, served as `skill_get` parts such as `onboarding/learning`.

`companion/Companion.md` holds `name` and six settings from 1 to 5: `warmth`, `directness`, `humor`, `talkativeness`, `accountability`, and `outlook` (practical to reflective). Blank means 3. `context_bundle` turns them into fixed voice instructions from the server's own table; the note's text never becomes an instruction.

The same note holds how the companion looks: `skin`, `hair`, `headwear`, `face`, `top`, `bottom`, `accessory`, and a `_color` for each part that takes one. The studio at `/studio` writes them. A blank or unknown value is drawn as the default.

## Vault kinds and templates

A vault's `kind` is `personal`, `startup`, `work`, `project`, or `research`. `mentor-agent init --template personal|startup|work` creates one; the startup and work templates ship their routes in `.life-mentor/routes.json`. See [one hub for your life, startup, and work](hub.md).

A route with `"rollup": true` takes short outcomes from other vaults (at most 600 characters, with a `[[wikilink]]`, a URL, or a `vault:path.md` reference) and allows no appends or section edits. A vault with `"history": "git"` commits every applied write in its git repository.

## Planning fields and tasks

Daily notes carry optional frontmatter that the daily circle fills only when the user states it: `energy` (1-5), `focus_hours`, `morning_plan` and `circle` (`done` or `skipped`), and `circle_at` (ISO 8601). Weekly reviews are named by ISO week (`reviews/2026-W40.md`).

Tasks are checklist items in their project or area note, in Obsidian Tasks format: `- [ ] Draft pricing page 📅 2026-10-04 ⏫`. `- [x]` is done, `- [-]` cancelled, `- [/]` in progress.

Agents change status, dates, and next actions with `set_frontmatter`, limited to the keys each route lists under `fields`. A vault made with an older layout is updated with `mentor-agent migrate <vaultId>` (a report) and `mentor-agent migrate <vaultId> --apply`. Moving to layout 4 or 5 adds the notes and templates above that the vault lacks and their routes and fields in the config. It never replaces a note, a route, or a setting. Restart the server afterwards so it reads the new routes.

## Mentorship rooms

The section "Roadmap" of a mentorship note holds the way there: third-level headings are stages, checklist items are steps. The library hangs it on the wall of the room.

The section "Practice" holds the topics that come back, one per line: `- [ ] LINQ (2/5) 📅 2027-01-08`. The number is how often in a row the topic was answered right, the date is when it is asked again: after 1, 3, 7, 16, and 35 days. A wrong answer starts over the next day, and a right answer before the date changes nothing. After five the line is ticked. The server writes these lines when questions are finished; a line may be edited by hand.

## Rhythm

The method note (`system/Method.md`) holds the user's ritual schedule in frontmatter. Onboarding writes it with `set_frontmatter` on route `method`; a blank value turns a ritual off.

| Keys | Values |
| --- | --- |
| `morning_plan_time`, `daily_circle_time` | 24-hour `HH:MM` |
| `morning_plan_days`, `daily_circle_days` | blank or `daily` (every day), `weekdays`, `weekends`, `mon,wed`, `mon-fri` |
| `weekly_review_day`, `weekly_review_time` | a weekday (default `sun`), `HH:MM` |
| `monthly_review_day`, `monthly_review_time` | a day number (clamped to the month), `last` (default), `first-mon`, or `last-sun`; `HH:MM` |
| `quarterly_review_day`, `quarterly_review_time` | as monthly, applied to the quarter's last month |
| `quiet_hours` | `HH:MM-HH:MM`, for example `23:00-08:00` |

Daily notes record completion in `morning_plan` and `circle` (`done` or `skipped`). Weekly, monthly, and quarterly review notes (`reviews/2026-W40.md`, `reviews/2026-10.md`, `reviews/2026-Q4.md`) are complete when `status` is `complete`, or `skipped` with the reason in the note. The daily template has a "Plan for today" section for the morning plan.
