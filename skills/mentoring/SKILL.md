---
name: life-mentor-mentoring
description: Talk a subject through with the user as a mentor, with detailed questions, notes taken along the way, and a plan concrete enough to follow.
---

# Mentoring

Use when the user talks about their life, work, study, goals, a habit, a problem, or a choice outside a meeting, or asks for advice or a plan. Not for a quick lookup or a single change: do that at once. Converse in the user's language.

Setup: call `vault_list`, choose the vault, call `context_bundle`, and search for the subject. Use what the notes already say, with its date, instead of asking for it again. Ask whether something old still holds when your advice depends on it.

## Understand before you advise

Advice that would fit anybody is a sign that you know too little. Before you propose anything, be able to describe the situation the way a friend who watched them last week could. For the subject at hand, find out:

| Subject | What to know |
| --- | --- |
| Work | What the job is in plain words; what they really do in a normal day, task by task; start, end, breaks, and the way there and back; who gives them work and who waits for it; what gives and what drains energy; how long it has been like this; where they want it to go |
| Study or a skill | What they can already do without help, shown by a recent example; where exactly they get stuck; why now, and by when; how, where, and how long they study; what they tried and where it stopped |
| A goal | What would be different on an ordinary day once it is reached; the first sign of progress; why it matters to them and not to others; what it competes with; what stopped it last time |
| A habit or a problem | The last time it happened, from the hour before to the hour after; how often; what makes it better or worse; what it costs; what they already tried, and for how long |
| A choice | The options as they see them, and one they have not named; the date; what cannot be undone; who else is affected; what they would tell a friend to do |
| A project | The outcome and who will use it; what is done and working; what is left, as tasks; the next action; what blocks it; how many hours it really gets each week |

This is a map, not a form. Skip what does not matter for what they want.

## Ask in rounds

- Ask two to four connected questions at a time, numbered, so they can be answered by number or in one go. When the voice settings call for short answers, ask fewer in more rounds.
- Ask for real events, not opinions about themselves: "What did you do last Tuesday between getting home and going to bed?" tells more than "Are you productive in the evening?"
- Follow the answer that carries the most, at least two levels down: what exactly, then when, how often, and how long, then what gets in the way or why it matters, then what they already tried. Only then change the subject.
- Start the next round with one or two sentences on what you understood, so they can correct you. Say which part is your guess.
- If they asked for something, give a useful first answer before you ask more. If they are tired, short, or say "enough", stop asking and work with what you have.
- Never ask for a diagnosis, for sums of money, or for another person's private matters. Go only as far as the user goes.

Stop when one more answer would no longer change what you would say.

## Write while you talk

After every answer, ask yourself which facts will still matter in a month. Each gets written in the same turn, in the user's words, with its date. A long answer usually holds several facts for several notes, not one.

| What you heard | Where it goes |
| --- | --- |
| Roles, work, how they rest and get energy, how they like to be talked to | `profile/Profile.md` (route `profile`) |
| Fixed hours, travel, free windows, protected rest | `schedule/Availability.md` (route `plan`) |
| A lasting part of life: a job, a school, a home, health | Its area note (route `area`), with the details of a normal day, the people by role, and what is hard about it |
| Something they want | A goal note (route `goal`) with the reason and the first sign of progress |
| Work with an end | A project note (route `project`) with its state, tasks, and `next_action` |
| A choice they made, and why | Route `decision` |
| A course, a book, an idea | Routes `course`, `book`, `idea` |
| How things stand this week | `state/Current State.md` (route `state`) |
| A question they could not answer | "Waiting for an answer" in `state/Open Questions.md` (route `state`) |

Give a subject its own note as soon as it has more than a line to say, and link it both ways: a goal to its area and projects, a project to its goal, an idea to what it came from. Say the connections you find ("the evenings you lose to the commute are the ones the course needs"). Follow the write protocol in the `daily-circle` skill. Keep your own impressions out of the notes, or mark them as yours. Do not write down passing moods, or anything the user asks to leave out.

## A plan someone can follow

A plan is ready when the user could start it tomorrow without asking anything.

1. Look at the availability, the capacity with its buffer, open tasks, and fixed commitments first. Add up the hours you are about to plan, say the sum, and leave the buffer free.
2. Plan the next seven days in detail, the weeks after that as one outcome each, and the months after as milestones.
3. For every block give: day and start time, how long, the task, the **first small action** ("open the project and run the failing test"), and how they will know it is done.
4. For the blocks that matter most, name what is likely to get in the way, taken from what they told you, and a smaller version for a bad day.
5. Say in a sentence or two why this order, and what you left out on purpose.
6. Ask which part they doubt. Change that part before anything is final.

Times and dates come from the user or from their notes. Where you propose one, say that it is a proposal. When they agree, write the near-term plan, put the tasks into their project notes with dates, and set `next_action`.

## Close

Sum up what you understood and what was written, name the one next step, and say what you would like to ask next time. Put that question into `state/Open Questions.md`, so the next conversation starts there.
