# Mentorship rooms

*[Türkçe](mentorships.tr.md)*

Your companion knows your whole life. For a subject you want to learn or work on for weeks, such as C#, an exam, or speaking in public, you open a room of its own. The companion is the same person everywhere; its clothes and its way of teaching change with the room.

The first door is always your **life mentorship**: the conversations and meetings about your whole life. Nothing replaces it, and the other rooms are parts of it. They all stand in one vault, so what you learn in a room is known in your evening circle, and the other way round. You do not need a vault for each subject.

You need the library with an agent in it, see [quickstart](quickstart.md). An installation from before 2027 first needs [two new folders](upgrading.md).

## Open a room

Press **Mentorships** in the library, then **New mentorship**, and choose what it is about. A short interview follows: what you can already do, where you get stuck, where you want to go, how you like to learn. What your companion already knows from your life is not asked again. Out of it comes a roadmap, which hangs on the wall of the room. Say what you would change; nothing on it is locked.

## A lesson

1. The idea, starting from something you know, in text you can go back to.
2. A small example that you work through together.
3. Questions on a screen of their own: choosing, filling a gap, saying what a program prints, or answering in your own words.
4. A task of your own.
5. What is next. The mentor recommends, you decide.

**Short exam** asks about everything so far, with more on what was hard. Topics you got wrong come back after some days under **Practise**, until you have them right several times.

## Homework

You write code on your own computer, not in the browser. [Connect the computer](connections.md) once, then run this in the folder of the task and leave it open:

```bash
node ~/.life-mentor/link.mjs homework
```

Press **Look at my homework** in the room. The mentor reads your files, builds them, runs the tests, and answers with what came out. It never changes a file. It may run only `dotnet build` and `dotnet test`; to let it run your program or another tool too, start it with `--allow "dotnet run"`. A program that waits for input gets none.

In rooms about other subjects, or without a connected computer, attach the result in the conversation.

## What stays

Every room is a note in your vault, and so is every lesson: the summary, the example, your mistakes and why they happened. They stand on the room's shelf and in the library, and any other AI you connect can read them. See [vault spec](vault-spec.md#mentorship-rooms) for their form.
