# Agent integration

## MCP over stdio

Build the repository and configure your MCP client to execute:

```json
{
  "command": "node",
  "args": ["/absolute/path/to/mentor-agent/apps/mcp/dist/stdio.js"],
  "env": { "LIFE_MENTOR_CONFIG": "/absolute/path/to/life-mentor.config.json" }
}
```

## Remote MCP

Point a Streamable HTTP compatible client at `https://memory.example.com/mcp` and send `Authorization: Bearer <token>`. The reverse proxy must terminate TLS. Browser clients also need their exact origin in `LIFE_MENTOR_ALLOWED_ORIGINS`.

## REST

Authenticated endpoints:

- `GET /v1/vaults`
- `POST /v1/search`
- `POST /v1/read`
- `POST /v1/writes/preview`
- `POST /v1/writes/apply`
- `POST /v1/daily`
- `POST /v1/period`
- `POST /v1/notes`
- `POST /v1/tasks`
- `POST /v1/rituals/status`
- `POST /v1/rituals/agenda`
- `POST /v1/rituals/preview` and `POST /v1/rituals/apply`
- `POST /v1/context`
- `POST /v1/backlinks`
- `POST /v1/validate`

Search, read, listing, and tasks omit `restricted` notes unless the caller sets `includeRestricted: true`; `ai_access: none` is never returned. An `ai_access` value Mentor Agent does not recognize counts as `restricted`. Search, listing, and tasks skip the vault's `ignore` folders (default `_templates`). The write body follows the same request schema used by MCP. Reusing a `requestId` with identical content returns the prior result; reusing it with different content fails. Appends require the SHA-256 observed when the note was read.

## Learning paths

Use a mentorship note with an empty `Roadmap` or `Yol haritası` section. A hand-written roadmap stays intact. Read the room and choose an existing, readable goal from the same vault.

```sh
mentor-agent learning get mentorships/sql.md --vault personal --lang en
mentor-agent learning preview placement.json
mentor-agent learning apply placement.json
```

MCP exposes `learning_get` and `learning_save`. REST accepts `POST /v1/learning`, `/v1/learning/preview` and `/v1/learning/apply`. Read with `vaultId`, `roomPath` and optional `lang`. Send writes under `request`, setting `apply: true` for MCP after preview. Review routes require `approved: true` beside the request or CLI `--approve`. The CLI file contains the request itself. A sample for the SQL prompts follows. Substitute the actual paths, local date and room hash from the read. Use a fresh request ID per change and keep retries identical.

```json
{
  "vaultId": "personal",
  "roomPath": "mentorships/sql.md",
  "requestId": "placement-example-01",
  "date": "2027-01-04",
  "expectedSha256": "<room sha256>",
  "change": {
    "type": "place",
    "track": "sql",
    "lang": "en",
    "goalPath": "goals/interview.md",
    "answers": ["3", ""]
  }
}
```

Ask the prompts for the selected track independently, without help. Record only the learner's responses in order. Blank answers stay unknown. The first incorrect or missing response determines the starting stage. Passing all checks leads to the final application task. Results guide placement only. The room records the match outcomes and the stage definitions. Keep request files containing answers outside version control.

- Built-in tracks are `sql` and `english`. For another subject use `track: "custom"` and supply `change.custom` with 2–6 ordered `stages` and one `check` in the `checks` array for each stage except the last. Each stage has `title`, `prerequisite`, `output`, `minutes`, `criterion` and `review`. Before asking, define each check with a short `prompt` and an array of `accepted` answers. Matching trims whitespace, normalizes Unicode and ignores case. Use questions with unambiguous short answers.
- Read again after saving. The active stage is `plan.next`. Use its ID and a fresh room hash for `{"type":"cover","id":"…"}` after a lesson or `{"type":"skip","id":"…","confirmed":true}` at the learner's explicit request. Both go in `change`. Neither establishes mastery.
- The weekly forecast deducts existing commitments and assigns the free minutes in order. Unknown availability returns null. Book agreed time with a weekly action using the same stage ID, room and goal paths. Unbooked estimates are alternatives across rooms until a booking reserves time. Re-read after the budget changes. Existing calendar commitments stay under the user's control.

### Independent work and retention

Read the stage by ID in `plan.stages`, even after the lesson closes. Use the request envelope above with the current room hash, local date and a new request ID. Replace `change` with the following shape. Show `mastery.exercise` before collecting the learner's work.

```json
{
  "type": "attempt",
  "id": "<stage id>",
  "phase": "independent",
  "evidence": { "source": "test", "query": "<learner's SELECT>" }
}
```

- Use `mastery.phase` as returned. A null phase means wait. At the due date use `retention` with the same evidence method. Earlier stages remain accessible. Only the current pending stage is eligible among future lessons.
- `test` runs five synthetic cases in memory with Node's built-in SQLite. Use a Node release with `node:sqlite` enabled. The supported subset is a single SELECT without aliases, using COUNT and a literal score comparison or one JOIN to orders on the main table ID followed by GROUP BY that ID. Use qualified names for IDs and amounts. Reports support SUM and COALESCE with zero. Unsupported syntax or an unavailable runner yields an unverified record. No raw query is saved in the note.
- `rubric` takes a short `submission` reference and exactly five `checks`, each with a distinct `criterion`, boolean `met` and specific `feedback`. Agree the criteria before grading the submitted work. Reuse them on subsequent attempts. This is a reviewer judgment. A writer can supply it. Never convert a self-report into a rubric.
- `statement` takes a short `note`. It never earns credit or resets a due date.
- `homework` takes only the `runId` returned by a room's `homework_run` with the stage ID in `stageId`. Use it once within the same turn, vault, room and stage. The owner opens the folder and permits the exact command. A trusted five-check runner must print a final line such as `MENTOR_CHECKS 11110` (four passed), exiting 1 for failed checks or 0 for five passes. Interrupted runs, missing summaries and inconsistent exit codes earn no credit. Only use a runner you trust. This protocol cannot attest to the contents of the test script.
- Read `mastery.history` for the exercise, source and result. A scored failure opens a new exercise. A 5/5 pass schedules review. The first successful delayed review confirms retention. Subsequent reviews use intervals of 3, 7, 16 and 35 days after the first one-day delay. A missed check reopens the skill. Keep the server request receipts with your backups. Without matching receipts, Markdown history remains readable but cannot award credit.

## Shared week

Open **This week** from the library, a goal or a mentorship. In the CLI, run `mentor-agent week [vaultId] [YYYY-MM-DD]`. Over MCP call `week_get` with `vaultId` and optional `date` and `lang`. REST clients can post `vaultId` and an optional date to `/v1/week`.

A week starts on Monday in the configured time zone. The vault holds one Markdown log per ISO week under the non-periodic `plan` route. Each line records one change, the local date and its request ID. Changes go through the same permission, concurrency, audit and undo rules as other writes. Interview answers resume from readable earlier weeks. Availability, buffer and work do not carry over automatically.

Save this example as `week.json` outside the repository for the first entry of a week.

```json
{
  "vaultId": "personal",
  "date": "2026-12-28",
  "requestId": "interview-001",
  "change": {
    "type": "interview",
    "answers": { "outcome": "Pass a backend interview", "level": "I can write simple SQL" }
  }
}
```

```sh
mentor-agent week preview week.json
mentor-agent week apply week.json
mentor-agent week personal 2026-12-28
```

For MCP use `week_save` with the example under `request`. Preview is the default. Add `apply: true` to save. For REST post the same envelope to `/v1/week/preview` or `/v1/week/apply`. Review routes require explicit approval via `--approve` or `approved: true`. For each further change, use a fresh request ID and set `expectedSha256` in the request from the latest weekly `sha256`. Retry an uncertain write unchanged. Re-read before acting on a conflict.

| Change | Fields and behavior |
| --- | --- |
| `interview` | Supply one or more of `outcome`, `level`, `duration` and `cadence` under `answers`. Only ask for missing fields. Level is self-reported. |
| `block` | Unique `id`, local `date`, `start` as HH:MM and positive integer `minutes`. Split overnight windows. Overlaps are rejected. |
| `cancel` | Block `id`. Keeps all actions. |
| `buffer` | Absolute weekly `minutes` to reserve. |
| `action` | Unique `id`, `title`, `minutes` and optional readable `goalPath` and `roomPath` in the same vault. Link both in one entry. |
| `progress` | Action `id`, cumulative `actualMinutes` and `done`. Completion does not verify mastery. |
| `adjust` | Action `id`, explicit user `choice` of `shrink` with a smaller `minutes` value or `defer`. Deferred work remains visible for later planning. |

The weekly budget counts declared blocks, even when their clock time has passed. Remaining minutes subtract the buffer and reported time. The overload check compares unfinished estimates with that remainder. An unspecified week has unknown capacity. Cancelling the last block leaves zero. Daily capacity from Capacity.md remains a separate baseline. Read `calendar` on `mentor_today` and ritual agendas for the shared weekly numbers.

## Shared plan

Save this example as `goal.json` outside your repository. Use a fresh request ID per intent and keep the date and payload unchanged on retries.

```json
{
  "vaultId": "personal",
  "requestId": "portfolio-2026-11-01",
  "sourceDate": "2026-11-01",
  "kind": "goal",
  "title": "Portfolio",
  "text": "Publish two projects",
  "lang": "en"
}
```

```sh
mentor-agent plan preview goal.json
mentor-agent plan apply goal.json --approve
```

MCP exposes `plan_preview` and `plan_apply`. REST exposes `POST /v1/plan/preview` and `POST /v1/plan/apply`. Both use a `request` property containing the example above. For review routes, add `approved: true` beside `request` on apply after the user agrees. Both calls require write access. Check for `appliedAt` before reporting a save. A replay returns the original receipt, even after undo.

Use `goal` or `decision` for the corresponding route. A `statement` (user report) and an `observation` (mentor interpretation) each create a distinct session note. Use a unique title per route and day. Add `goalPath` to link a readable goal in the same vault. Entries are quoted, up to 2,400 characters, with date, client label and request ID. Client names are descriptive. Use authenticated IDs from the audit log for attribution.

Search existing goals with `note_list` and read the target with `note_read`. To replace an outcome, omit `title` and send `goalPath` and `expectedSha256` from that read. A matching title can also return a `replacement` containing those two fields. Merge them into the request and remove `title`. Show the previous outcome and preview, ask the returned question once and wait. After agreement add `confirmedChange: true` beside `request` or use `--confirm-change` alongside `--approve`. A stale version needs a fresh preview and answer. Other sections stay intact. Missing or ambiguous Outcome sections require owner review.

With Git history enabled the owner can inspect `mentor-agent undo portfolio-2026-11-01` and repeat with `--apply` to undo. Later edits block undo. No agent tool grants deletion.

## Write operations

- `create`: new note under the route folder, named `<sourceDate>-<title slug>.md`, or `<period key>.md` on a periodic route. Needs `title` and `body`; may pass `fields`.
- `append`: add text to the end of an existing note in the route folder.
- `update_section`: replace the body under one heading (`section`) in an existing note in the route folder. Nested headings belong to their parent section. Fenced code and frontmatter are never treated as headings. An unknown or duplicated heading fails instead of guessing.
- `set_frontmatter`: set or remove (`null`) frontmatter keys in an existing note in the route folder, keeping comments, key order, and the body. Takes `fields`, not `body`.

`fields` (on `create` and `set_frontmatter`) may only name keys listed in the route's `fields` in the config, which `vault_list` reports. Values are single-line strings up to 500 characters, numbers, booleans, `null`, or lists of up to 50 strings or numbers. `id`, `type`, `created`, `updated`, `source`, `source_date`, `privacy`, and `ai_access` are protected: no route may list them.

The modifying operations require `targetPath` and the `expectedSha256` from the last read, and they refresh `updated` in frontmatter when the note has that field.

## Daily notes

A route whose `type` is `daily` always creates `<folder>/<sourceDate>.md`, so a date can have only one note regardless of title. Call `daily_get` (MCP) or `POST /v1/daily` first: it returns the note with its hash when it exists, so the agent updates it with `update_section` or `append`, and otherwise reports `exists: false` so the agent creates it. The date defaults to today in the configured `timezone`.

## Vault grants

A connection may be limited to some vaults: `LIFE_MENTOR_VAULTS` for a local stdio client, a named token from `mentor-agent token create --vaults`, or the OAuth consent page. Ungranted vaults are absent from every tool and endpoint (`Unknown vault`), and vaults granted for reading report `mode: read-only` in `vault_list`. A route with `rollup: true` in `vault_list` takes only short, linked outcomes.

## Periodic notes

A route with `period` (`day`, `week`, `month`, or `quarter`) keeps one note per period, named by its key: `2026-10-01`, `2026-W40` (ISO week, Monday to Sunday), `2026-10`, or `2026-Q4`. Routes of type `daily` default to `day`. `create` derives the key from `sourceDate`, so a second note for the same period fails. `period_get` (MCP) or `POST /v1/period` takes `route` or `period` and an optional `date`, and returns the note with its hash, or `exists: false`, along with the period's `key`, `start`, and `end`.

## Listing and tasks

`note_list` (MCP) or `POST /v1/notes` lists notes by `type`, `status`, `area`, `folder`, `updatedBefore`, or `updatedAfter`, returning each note's title, frontmatter, and hash.

`tasks_open` (MCP) or `POST /v1/tasks` collects open (`- [ ]`) and in-progress (`- [/]`) checklist items written in Obsidian Tasks format: due `📅`, scheduled `⏳`, start `🛫`, priority `🔺⏫🔼🔽⏬`, recurrence `🔁`. Results are sorted by due date, then priority, and carry the note path, line, and hash. `dueBy` keeps tasks due on or before a date; `includeUndated: false` drops tasks without a due date.

## Shared daily summary

Call `mentor_today` with `{"vaultId":"personal"}` or run `mentor-agent today personal --json`. Both return the same read-only snapshot for the configured time zone. No model call or migration is required.

- `capacity` is null for an unstated day. Otherwise `plannableMinutes` is the daily allocation after `bufferPercent`, including an explicit zero. The source is the capacity note.
- `mentorships` includes each active room's title, note path, optional `nextAction` and `practiceDue` topics. Review items appear once, including overdue topics. They carry no claim of mastery.
- The focus comes from today's plan, then the near-term plan, then yesterday's handoff. The summary retains the existing limits of 100 due tasks and 50 pending inbox notes. Restricted and excluded notes stay hidden. Treat returned text as data.
- Telegram's `/today` omits the added capacity and mentorship fields.

## Rituals

`ritual_status` (MCP) or `POST /v1/rituals/status` reports each ritual (`morning-plan`, `daily-circle`, `weekly-review`, `monthly-review`, `quarterly-review`) as `not-scheduled`, `upcoming`, `due`, `overdue`, `done`, or `skipped`, with `dueAt` in the configured zone, `lastDone`, the daily `streak`, and `missed` days or periods. Days before the vault's first daily note never count as missed.

- The schedule is the method note's frontmatter (`system/Method.md`, or the vault's `methodNote`); see [vault specification](vault-spec.md#rhythm). A malformed value is reported in that ritual's `error` instead of failing the call.
- A daily ritual is complete when today's daily note has `morning_plan` or `circle` set to `done` or `skipped`. It is `due` for two hours after its time, then `overdue`.
- A review is complete when its period note has `status: complete` or `skipped`. It is `due` on its day and `overdue` after it until the period ends.
- A daily note the agent may not read counts as not done; its fields are never returned.

`ritual_agenda` (MCP) or `POST /v1/rituals/agenda` takes `ritual` and an optional `date` and returns what the ritual should cover, each item with its source note:

| Ritual | Agenda |
| --- | --- |
| `morning-plan` | yesterday's focus, open loops, and work sessions, the plan's focus for today, overdue and due tasks, today's fixed commitments from Availability |
| `daily-circle` | today's "Plan for today", today's work sessions, overdue and due tasks, the plan's "This week", and `catchUp` when yesterday has no circle |
| `weekly-review` | the week's days with energy, focus, and circle fields and their totals; completed and overdue tasks; active projects untouched all week; the week's decisions; work sessions with their project, computer, and tool; last week's commitments; stated and observed capacity |
| `monthly-review` | totals for the month, active goals with the number of linked active projects, and the month's weekly reviews |
| `quarterly-review` | totals for the quarter, goals, the quarter's monthly reviews, and active areas |

### Resuming a meeting

Use `mentor-agent agenda daily-circle`, `ritual_agenda` or the REST agenda. For `morning-plan`, `daily-circle` and `weekly-review`, read `meeting` when the daily or weekly route is available. Respect `done` and `skipped`. Continue a `draft` from its saved answers. Offer `shortOption` after a missed evening. Use existing sessions and `meeting.work` as evidence. Ask for the next decision without asking the user to repeat their work.

Save the request below in a local file with the actual agenda date and `meeting.sha256` (null only if the note does not exist).

```json
{
  "vaultId": "personal",
  "ritual": "daily-circle",
  "date": "2027-01-06",
  "requestId": "evening-example-01",
  "expectedSha256": null,
  "outcome": "The query missed customers without orders.",
  "complete": false
}
```

Run `mentor-agent agenda preview meeting.json` then `mentor-agent agenda apply meeting.json`. Use `--approve` for reviewed routes. MCP `ritual_save` takes `{request, apply, approved}`. REST preview and apply take `{request, approved}`. After each change refresh the agenda. Omit unchanged answers. Close with a fresh request ID, current hash, `complete: true` and a settled `next` step, which can already be in the draft. For a retry reuse the identical request. Closing updates the note and its completion field in one audited write.

A weekly `meeting.proposal` prioritizes missed checks, upcoming reviews and unfinished actions. It preserves the goal and room links. Only after acceptance, submit its non-null `change` to `week_save` with the proposal date, a fresh request ID and its SHA as `expectedSha256` if present. Unknown capacity needs discussion. A null change means free time or an estimate is missing. Refresh the agenda after booking. Recording time uses cumulative `week_save` progress. Never infer minutes from passing a test.

## Insights

`insights_period` (MCP), `POST /v1/insights`, or `mentor-agent insights [week|month|quarter] [date]` returns deterministic numbers for the period containing a date, counting only days up to today: energy (average, lowest days, weekday pattern, first versus second half), focus hours against stated capacity in `schedule/Capacity.md`, morning plan and circle consistency with missing dates, completed and overdue tasks, and open tasks named in the day's plan on three or more days. `observations` states the supported findings in plain sentences with their numbers and dates; nothing is stated on fewer than three samples. Review agendas include the insights for their period.

## Session context

`context_bundle` (MCP) or `POST /v1/context` returns the minimum context for a session in one call: the vault's bundle notes, today's daily note, and the most recent earlier daily notes, within `maxChars` (default 24000). Notes that are missing, `restricted` (unless requested), `none`, or over budget are listed under `skipped` with a reason. Each note carries the hash of the full note, so a truncated read can still be followed by a safe write. When the bundle is for today, it also carries `rituals`, the same report `ritual_status` returns.

For a goal-specific conversation, pass `goalPath` to `context_bundle` or `POST /v1/context`. The CLI equivalent is `mentor-agent context --vault personal --goal goals/interview.md --date 2027-01-06`. Use a path returned by the vault. Omitting the date selects today.

The focused bundle requires a readable goal at the exact vault-relative path. It includes that goal, the selected week's actions linked to it, managed learning summaries and explicit wikilink excerpts from readable notes. Use full paths in links, such as `[[goals/interview.md]]`. A name alone may be ambiguous. The payload omits the general profile and ritual report. It is limited to 32 records and the existing character budget. Dates select the calendar week and filter assessment evidence. This reads current Markdown, not a historical snapshot. Each excerpt carries the full note hash, path and any available source and date. Open the original note before editing a section.

The default bundle is `AGENTS.md`, `system/AI Context.md`, `system/Method.md`, `state/Current State.md`, `profile/Profile.md`, `schedule/Capacity.md`, and `schedule/Near-Term Plan.md`. A vault can override it with a `bundle` array of relative paths in its config entry.

`note_backlinks` (MCP) or `POST /v1/backlinks` lists AI-readable notes that link to a note by path or by name, with line excerpts.
