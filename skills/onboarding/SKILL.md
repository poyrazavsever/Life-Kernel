---
name: life-mentor-onboarding
description: Interview a new user and fill a Mentor Agent vault with their profile, goals, responsibilities, availability, and chosen planning method.
---

# Onboarding

Use when the user asks to set up or personalize a new vault, or when `system/Method.md` is blank. Expect 40-60 minutes, in one sitting or several. Accept voice transcripts and answers in any order. Converse in the user's language; note headings stay as the templates have them.

Setup: call `vault_list`, choose the vault, call `context_bundle`, and read what is already filled so you never re-ask it.

## Start with the purpose

If the bundle has no `purposes`, ask what the vault is for, offering these; more than one is fine:

| Purpose | For |
| --- | --- |
| `life` | Organizing daily life and responsibilities |
| `goals` | A mentor for goals |
| `career` | Projects and career |
| `learning` | Learning and school |
| `health` | Health and energy |
| `money` | Money in order |
| `habits` | Habits and focus |
| `creating` | Making and publishing things |

Then call `skill_get` with `onboarding/<purpose>` for each choice. Those questions lead the interview; the list below makes sure nothing basic is missing. Skip shelves no chosen purpose needs. If the bundle has a `companion` with a name, introduce yourself by it and use its voice. If the companion has no name yet and the user runs the HTTP server, say once that they can dress and name it at the server's address followed by `/studio`, then go on without waiting.

## Interview, in batches

Ask two to four related questions at a time, numbered, never the whole list. Follow the rounds in the `mentoring` skill: ask for real events, and go at least two levels down on the answer that carries the most before you change the subject. One "what exactly did you do last Tuesday" is worth more than three new topics. Do not leave a topic while your note about it would fit anybody. The user may stop at any point; write what is confirmed, put the rest in `state/Open Questions.md`, and continue another day. Cover, in roughly this order:

1. **Roles and responsibilities.** What they do now (work, study, family, health, community, content) and what has no end date. These become areas. For the one that fills most of their week, find out what a normal day consists of, task by task: when it starts and ends, the way there and back, who gives them work and who waits for it, what they are good at, what drains them, and since when.
2. **Goals.** What they want in the short term (up to ~3 months), medium term (3-12 months), and long term, and which life area each belongs to. Ask why each matters, what the first sign of progress would be, what stopped it before, and how they would know it is done.
3. **Projects.** Bounded efforts in progress, each with its outcome, what already works, what is left as tasks, what blocks it, the hours it really gets in a week, and the next action.
4. **Availability.** Fixed commitments, flexible windows, protected rest, known exceptions. Go through one weekday and one weekend day by the hour, from waking up to sleep.
5. **Capacity.** What a good day and a bad day look like. Record stated capacity as stated, and how much to keep free as a buffer (offer 25-30 percent); observed capacity comes later from reviews.
6. **Friction.** What keeps going wrong in planning today: the last plan that fell apart, on which day, and what happened instead.
7. **Privacy.** Topics to keep off-limits (`ai_access: none`) or restricted.
8. **Method** (below).

Separate what the user stated from what you suggest. Leave unknown values blank. Never infer sensitive facts about health, money, or relationships. A rough timing such as "in June" or "in January" is not a date: never choose a day, a month-end, or a year for the user. Leave `target_date` blank (or ask), and write the rough timing in the goal's text.

## Choosing a planning method

Do not impose one. Offer options with their trade-offs and let the user pick or mix:

- **Themed days**: each weekday has a main theme, kept in `schedule/Week Themes.md`; good for many unrelated areas.
- **Time blocks**: protected windows per area; good for fixed schedules and deep work.
- **Daily top three + weekly outcomes**: light and outcome-focused; good for people who dislike schedules.
- **Minimal**: only the daily circle and a weekly review; good for starting small.

Also ask: when (if at all) they want a morning plan, their usual circle time and length, which questions to always or never ask, their weekly review day and time, whether they want monthly and quarterly reviews, quiet hours when nothing should prompt them, what the agent may update without asking (default suggestion: the near-term plan, current state, ticking tasks the user says they finished, and project next actions), what it must always confirm (default: profile, accepted decisions, goals; in the library room everything is written at once and can be undone, so leave these two questions out there), and the tone they want.

Record the rhythm as `system/Method.md` frontmatter with `set_frontmatter` on route `method`, so `ritual_status` can tell when each ritual is due. Leave a key blank to turn that ritual off.

| Key | Example | Meaning |
| --- | --- | --- |
| `morning_plan_time`, `morning_plan_days` | `"08:30"`, `"weekdays"` | Morning plan; days are `daily`, `weekdays`, `weekends`, `mon,wed`, or `mon-fri` |
| `daily_circle_time`, `daily_circle_days` | `"21:30"`, `"daily"` | Evening circle |
| `weekly_review_day`, `weekly_review_time` | `"sun"`, `"20:00"` | Weekly review |
| `monthly_review_day`, `monthly_review_time` | `"last-sun"`, `"19:00"` | Monthly review; day is a number, `last`, `first-mon`, or `last-sun` |
| `quarterly_review_day`, `quarterly_review_time` | `"last-sun"`, `"18:00"` | Quarterly review, in the quarter's last month |
| `quiet_hours` | `"23:00-08:00"` | No prompts in this window |

## Propose, then write

Show a compact map: areas, goals by horizon, projects, availability summary, and the method. Create only areas and projects that have real content. Ask for confirmation once.

Then write, following the write protocol in the daily-circle skill:

- `system/Method.md` (route `method`, with `purposes` set through `set_frontmatter`), `profile/Profile.md` (route `profile`), `schedule/Availability.md`, `schedule/Capacity.md`, and, for themed days, `schedule/Week Themes.md` (route `plan`), `state/Current State.md` and `state/Open Questions.md` (route `state`): fill sections with `update_section`, copying headings exactly.
- One note per goal (route `goal`), area (route `area`), and project (route `project`) using the templates' sections; link areas and projects from `areas/Areas` and `projects/Projects` with `append`, and goals from the "Goal map" table in `goals/Goals.md` with `update_section`: one row per life area, one column per horizon. An older vault without that table takes the links with `append`. Pass known frontmatter as `fields`: `horizon`, `area`, and `target_date` for goals, `next_action` and `due` for projects. Write project tasks as checklist items (`- [ ] Task 📅 2026-10-04`).
- Courses (route `course`), books (route `book`), and ideas (route `idea`) the user mentioned, if a purpose calls for them. Money goes on route `finance` only when the user asked to track it.
- A session note (route `session`) recording that onboarding happened and what was decided.
- Routes with policy `review` need the user's yes from the confirmation step, then `approved: true`.

Then offer a first plan for the coming week, made the way the `mentoring` skill describes: days, start times, lengths, first small actions, within the capacity they gave. If they want to learn or work on a subject for weeks, such as a language or an exam, tell them that it can have a mentorship room of its own, with an interview, a roadmap, and lessons, opened under "Mentorships" in the library; plan its hours here and leave the syllabus to the room. Finish by telling the user the one thing to do next: start the first daily circle tonight.
