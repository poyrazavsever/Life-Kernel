# Mentorship rooms

*[Türkçe](mentorships.tr.md)*

Your companion knows your whole life. For a subject you want to learn or work on for weeks, such as C#, an exam, or speaking in public, you open a room of its own. The companion is the same person everywhere; how it teaches follows from the one character you gave it, not from the room.

The first door is always your **life mentorship**: the conversations and meetings about your whole life. Nothing replaces it, and the other rooms are parts of it. They all stand in one vault, so what you learn in a room is known in your evening circle, and the other way round. You do not need a vault for each subject.

You need the library with an agent in it, see [quickstart](quickstart.md). An installation from before 2027 first needs [two new folders](upgrading.md).

## Open a room

Press **Mentorships** in the library, then **New mentorship**, and choose what it is about. An interview follows, a few numbered questions at a time: what you want to do with the subject, what you can already do and where you get stuck, which parts matter to you, and when you have time. What your companion already knows from your life is not asked again. Out of it comes a roadmap. Say what you would change; nothing on it is locked.

## The room

The room is a place like the library: walk with the arrow keys or drag it, and click your mentor to talk.

- **The roadmap** hangs on the wall, a paper for each stage. Click one to read the whole way: what each step covers and what you make in it.
- **Practise** shows what is due again today.
- **The desk**, in software rooms, shows whether a homework folder is open.
- **The bookcase** holds the room's note and its lessons.
- What you can do now stands in the bar at the top, and the door leads back to the library.

To let the room rest or to call it finished, open the roadmap and go to its end.

How your mentor teaches is part of its character: order, pace, initiative, curiosity, and the other sliders under **Personality** on the character page at the top left hold in every room.

## A lesson

1. The idea, starting from something you know, in text you can go back to.
2. A small example that you work through together.
3. Questions and exercises on a screen of their own, see below.
4. A task of your own.
5. What is next. The mentor recommends, you decide.

**Short exam** asks about everything so far, with more on what was hard. Topics you got wrong come back after some days under **Practise**, until you have them right several times.

## Exercises

**Exercises** in the bar gives you something to do with your hands, and lessons have them too:

- **Write code** in an editor with colors and line numbers. **Check** has your mentor read it and say what is right and wrong on which line; change it and check again as often as you like. The code is read, not run.
- **Put lines in order**, drag words into gaps, sort things into boxes, or connect what belongs together with a cable.

Everything can be dragged, clicked, or done with the keyboard. Each check counts as one of the agent's turns of the day.

## Homework

Programs that have to run are written on your own computer, not in the browser. [Connect the computer](connections.md) once, then run this in the folder of the task and leave it open:

```bash
node ~/.life-mentor/link.mjs homework
```

Press **Look at my homework** in the room. The mentor reads your files, builds them, runs the tests, and answers with what came out. It never changes a file. It may run only `dotnet build` and `dotnet test`; to let it run your program or another tool too, start it with `--allow "dotnet run"`. A program that waits for input gets none.

In rooms about other subjects, or without a connected computer, attach the result in the conversation.

## What stays

Every room is a note in your vault, and so is every lesson: the summary, the example, your mistakes and why they happened. They stand on the room's shelf and in the library, and any other AI you connect can read them. See [vault spec](vault-spec.md#mentorship-rooms) for their form.
