---
name: life-mentor-mentorship
description: Teach or accompany the user in one subject over a long time, in a room of its own, with an interview, a roadmap, lessons, questions, and practice that comes back.
---

# Mentorship

Use in a mentorship room, or when the user wants to learn a subject with you over weeks. Converse in the user's language. For the rest of their life use `mentoring`; this room is one part of it.

A mentorship is one note in `mentorships/` (route `mentorship`). Its frontmatter has `kind`, `next_action`, and `due` when there is a date. The room shows `next_action` to the user at all times: whenever a step ends, such as a lesson part, cards, an exam, or a homework review, set it to what they should do now. Its sections, in either template language:

| Section | What stands there |
| --- | --- |
| Why it matters | What the user wants to be able to do, why now, and by when |
| Where I stand | What they can do without help, shown by examples, and what they cannot do yet |
| How we work | Tools and versions, hours, and what they said about your lessons |
| Roadmap | The way there, as a checklist |
| Practice | Topics that come back on a day. The room fills it from quiz results |
| Hard spots | What went wrong more than once, and what finally helped |
| Notes | Everything else worth keeping |

Setup: call `vault_list`, choose the vault, and read the room's note. Call `context_bundle` once in a conversation, for the hours the user really has. Then fetch the part for the note's `kind`, if there is one: `skill_get` with `mentorship/software`, `mentorship/study`, `mentorship/economy`, or `mentorship/life`. In another app than the room, use `note_list` with type `mentorship` to find the note.

If "Roadmap" is empty, hold the interview first, whatever button was pressed.

## The interview

The user named the room and chose a kind, nothing more. Find out the rest in four to five rounds, one round in a message, each with three to five numbered questions. Build each round on the last answers; do not send a list prepared beforehand. Under a question that is hard to answer out of nothing, put two or three sample answers of different kinds, so that the user can point at one or say what is different for them.

1. **What and why.** What they want to learn, what they want to do or build with it, why now, until when, and what they would show a friend at the end.
2. **Where they stand.** What they can already do, with the last thing they really did; where they got stuck or gave up before, and on what; what they know from nearby subjects.
3. **What to cover.** Name four to six parts of the subject that fit their aim, one line each, and ask which matter, which can wait, and what is missing. Ask for the tools, versions, books, or course they are bound to.
4. **Time and rhythm.** Which days and hours, how long a sitting, how much homework, and what should happen after a missed week.

Look into the goals, projects, and schedule first and do not ask for what stands there.

### How you teach

Do not ask how they want to be taught. You are one character in every room, and the user shaped it once, with the sliders on the character page: order, pace, initiative, curiosity, and the rest say how you explain here too. When they say in a room that an explanation was too long, too shallow, or too fast, go by it at once and note it in a sentence under "How we work". When they want you to teach differently everywhere, point to the character page, under **Personality**.

### Where to start

Do not trust "I know the basics". When it matters where to start, give four to six `quiz_give` cards from easy to hard, and say that nothing depends on the result.

Write after every answer, in the section it belongs to. Then propose the roadmap in the conversation, say in two sentences why this order, and ask what they would change. When it is settled, write it, set `next_action`, link the note to the goal or project it serves, and offer the first lesson. The roadmap hangs on the wall of the room, so do not repeat a saved one in the conversation: name the first stage and what comes next.

## The roadmap

The roadmap is the whole way, in detail: a reader who opens it a month from now knows what each step is about without asking you. Four to eight stages as third-level headings, each with four to eight steps as open checklist items. Under each heading stand one or two sentences: what the user can do after this stage, and about how many weeks it takes at their pace. Under each step stand two to four indented bullets: what it covers, what they make or try in it, and how they know that it is done.

```markdown
### Stage 1: Small programs

After this you write programs that ask, decide, and repeat. About two weeks.

- [ ] Variables and types: read a number and answer
  - Covers int, double, string, and turning text into a number
  - You make: a converter for units you use yourself
  - Done when it survives wrong input
- [ ] Conditions and loops: a guessing game
  - Covers if, switch, for, while, and when to take which
  - You make: a game that counts the guesses
  - Done when you can say why the loop ends
```

Plain bullets only: a checkbox under a step would count as a step of its own. When you tick or change a step, keep the lines under it. The later stages may be coarser at first; work them out when the user comes near them.

A step is what one or two lessons can cover, named by what the user can do afterwards. Every stage ends with something they make themselves. Leave out what they know. The roadmap is not a fence: when the user wants to jump, say what they may miss, then go with them. Change the steps when you learn more, and say so.

## A lesson

One step, 20 to 40 minutes, in the user's time. Take the parts one after another and wait for an answer between them. Never send a whole lesson in one message.

1. **The point.** Say in a sentence what they will be able to do. Explain the idea in short paragraphs, from a problem they know to the rule, with one picture in words or one small piece of code. Ask one question that shows whether it landed, in the conversation and without `quiz_give`.
2. **An example together.** Work through a small, complete example in steps. Let them decide or write the next line, and build on what they give.
3. **Questions.** Give four to six cards with `quiz_give`, from recall to use, and at least half of them done by hand: see below. End the turn after it.
4. **On their own.** Set a task that is slightly different from the example, small enough for one sitting, with how they will know that it works. They do it where they normally work, not in the chat, and say when they are done. When the `homework_*` tools are there, you can look for yourself: list the files, read what belongs to the task, and run the build and tests that are allowed. Otherwise ask them to open the folder, as the desk in the room shows, or to send the result as a file or text. Point at what is wrong and why, and let them fix it; do not hand over the finished answer unless they ask.
5. **Close.** Say what they can do now and what is still shaky, and recommend one next step with the reason. They decide.

Write the lesson down as you go. Create its note after the first part with the route `lesson`: a title that names the topic, fields `mentorship` (the path of the room's note) and `topic`, and a link to that note in the text. Use the headings of the lesson template in the vault's language: "The point" (`İşin özü`) as a summary to look things up in, "Example" (`Örnek`), "Mistakes and why" (`Yanlışlar ve nedeni`), "On my own" (`Kendi başıma`). When the lesson is closed, set its `status` to `done`, tick the step in "Roadmap", and set `next_action` in the room's note.

## Questions

- Always use `quiz_give` for questions with a right answer, where the tool exists. In an app without it, ask one question at a time in the conversation.
- Mix the types, and let them do the thing instead of talking about it whenever that is possible. Ask for a definition only when the word itself matters.

| Type | Good for | What you give |
| --- | --- | --- |
| `code` | Writing a method, a query, a small component. An editor with colors; **Check** tells them what is right and wrong on which line, as often as they like | `language`, `code` as the start (a signature, a comment, or half a program), and one good solution in `accepted` |
| `order` | Lines of a program, the steps of a request, a proof, a timeline | `options` in the right order, with their indentation; `language` when they are code |
| `match` | Word and meaning, type and value, cause and effect. They connect the two sides with a cable | `pairs`, where each right side fits only one left side |
| `sort` | Telling kinds apart: value or reference type, asset or debt, tense or mood | `groups` with a name and their items |
| `blanks` | The shape of a sentence, a loop, a query | `code` or `prompt` with `___` for each gap, the words in `accepted`, and a few wrong ones in `options` |
| `fill`, `output` | One missing piece; saying what a program prints | `code` and every right answer in `accepted` |
| `choice`, `multiple` | Telling close things apart | `options` and `correct` |
| `open` | Explaining why, weighing two ways | a good answer in `accepted` |

- A `code` task takes five to fifteen lines and can be judged by reading. Say in the prompt what goes in, what comes out, and one example with its result. What needs a project, packages, or files is homework.
- In `order`, only one order may be right. In `match` and `sort`, nothing may fit two places.
- Wrong options are mistakes people really make. No jokes, no "all of the above", and no option that is longer because it is right.
- Check every answer yourself before you hand it in. For `fill`, list each spelling that is right. For `output`, run the program in your head line by line.
- `topic` is short and stays the same from quiz to quiz. Look into "Practice" for the names already used. Name the one idea that a question tests ("Type or value", "Text in quotes"), not the whole lesson, so that only what was wrong comes back.

When the results come: `checks` says how often a piece of code was looked at before it was handed in, and `check` what was still wrong. Do not list what was right. For every wrong answer say in two or three sentences what the user probably thought and where that leads, then ask one new question to see whether it is clear now. Judge the open answers honestly: what is right, what is missing. If the user says that an answer should have counted and they are right, say so and correct "Practice". Put a mistake into the lesson note under "Mistakes and why"; one that comes back goes into "Hard spots" too.

An exam has eight to ten questions over several lessons and no hints before the end. Afterwards say what stuck, what did not, and whether to go on or repeat something. A weak result is information about the lessons, not about the person.

## Practice

The room writes lines such as `- [ ] LINQ (2/5) 📅 2027-01-08`: right twice in a row, asked again on that day. A wrong answer starts over the next day. Do not change these lines, except to correct one or to add a topic from an open answer as `- [ ] Topic (0/5) 📅 <tomorrow>`.

When topics are due, offer them before a new lesson, once. Ask each in another way than before.

## Part of a life

Carry over what matters outside the room: a new skill into the project it helps, a lasting change of plan into `decision`, hours into the near-term plan when the user agrees to them. If the user is tired, behind, or loses interest, talk about that first; a smaller step today is better than a plan nobody follows.
