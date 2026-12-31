import { randomInt, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { fold, replaceFile } from "@life-mentor/core";

export const QUESTION_TYPES = ["choice", "multiple", "fill", "output", "open"] as const;
const short = (most: number) => z.string().trim().min(1).max(most);

/** One question as the mentor hands it in. */
const QuestionSchema = z.object({
  type: z.enum(QUESTION_TYPES).describe("choice: one option is right. multiple: several are. fill: the user completes a sentence or a line of code; mark the gap in `prompt` or `code` with ___. output: the user says what `code` prints. open: the user explains in their own words, and you judge the answer afterwards."),
  prompt: short(1500).describe("The question, in Markdown."),
  code: z.string().max(4000).optional().describe("Code the question is about, without a fence."),
  options: z.array(short(400)).max(8).optional().describe("choice and multiple: two to eight options. The room shuffles them, so never refer to them by position."),
  correct: z.array(z.number().int().min(0).max(7)).max(8).optional().describe("choice and multiple: positions of the right options, counted from 0."),
  accepted: z.array(short(1000)).max(10).optional().describe("fill and output: every answer that counts as right. open: one good answer, shown afterwards."),
  topic: short(80).describe("The topic in a few words. The same topic is always called the same; the room plans repetition by it."),
  explain: short(1500).describe("Why the right answer is right and what makes the wrong ones tempting. Shown after the answer.")
}).superRefine((question, context) => {
  const wrong = (message: string) => { context.addIssue({ code: "custom", message }); };
  if (question.type === "choice" || question.type === "multiple") {
    const options = question.options ?? [], correct = new Set(question.correct ?? []);
    if (options.length < 2 || new Set(options).size !== options.length) wrong("options needs at least two different ones.");
    if (correct.size === 0 || [...correct].some((at) => at >= options.length)) wrong("correct needs the position of each right option, counted from 0.");
    if (question.type === "choice" && correct.size > 1) wrong("choice has one right option; use multiple for several.");
  } else if (question.type !== "open" && !question.accepted?.length) wrong("accepted needs at least one right answer.");
  if (question.type === "output" && !question.code?.trim()) wrong("output needs code.");
});
/** What the `quiz_give` tool takes. */
export const QuizInput = {
  kind: z.enum(["cards", "exam"]).describe("cards: the user sees after each answer whether it was right, for learning. exam: the result comes at the end, for finding out what stuck."),
  title: short(100),
  questions: z.array(QuestionSchema).min(1).max(12)
};
const QuizInputSchema = z.object(QuizInput);

type Question = z.infer<typeof QuestionSchema>;
/** Positions of the picked options, or what was typed. */
export const AnswerSchema = z.union([z.array(z.number().int().min(0).max(7)).max(8), z.string().max(4000)]);
export type Answer = z.infer<typeof AnswerSchema>;

interface Quiz {
  id: string;
  talk: string;
  /** The mentorship room it belongs to. */
  room?: string;
  kind: "cards" | "exam";
  title: string;
  createdAt: string;
  finishedAt?: string;
  questions: Question[];
  answers: Array<Answer | null>;
}
/** How a quiz stands in the conversation. */
export interface QuizCard { id: string; title: string; kind: "cards" | "exam"; count: number; answered: number; finished: boolean; right?: number; judged?: number }

export class QuizError extends Error {
  constructor(readonly code: "not_found" | "quiz_over" | "invalid", message: string) { super(message); }
}

const tidy = (value: string) => value.trim().replace(/^[`"'“”]+|[`"'“”;]+$/g, "").replace(/\s+/g, " ").trim();
const lines = (value: string) => value.trim().split(/\r?\n/).map((line) => line.trim()).join("\n");
/** Whether an answer is right, or null when only the mentor can tell. */
export function mark(question: Question, answer: Answer | null): boolean | null {
  if (answer === null || answer.length === 0) return false;
  if (question.type === "open") return null;
  if (question.type === "choice" || question.type === "multiple") return Array.isArray(answer) && [...new Set(answer)].sort().join() === [...new Set(question.correct)].sort().join();
  if (typeof answer !== "string") return false;
  if (question.type === "output") return question.accepted!.some((right) => lines(right) === lines(answer));
  // Names in code are case-sensitive; words in a sentence are not.
  return question.accepted!.some((right) => question.code ? tidy(right).replace(/\s/g, "") === tidy(answer).replace(/\s/g, "") : fold(tidy(right)) === fold(tidy(answer)));
}

/** Put the options in a new order: a language model tends to put the right one in the same place. */
function shuffled(question: Question): Question {
  if (!question.options || !question.correct) return question;
  const order = question.options.map((_, at) => at);
  for (let at = order.length - 1; at > 0; at -= 1) { const other = randomInt(at + 1); [order[at], order[other]] = [order[other]!, order[at]!]; }
  return { ...question, options: order.map((at) => question.options![at]!), correct: order.flatMap((from, at) => question.correct!.includes(from) ? [at] : []) };
}

/** Questions the mentor hands out during a conversation. They stay on the server, and right answers leave it only once they may be seen. */
export class Quizzes {
  constructor(private readonly folder: string, private readonly now: () => number) {}

  private file(id: string) { return join(this.folder, `${id}.json`); }
  private async read(id: string): Promise<Quiz> {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new QuizError("not_found", "There are no such questions.");
    try { return JSON.parse(await readFile(this.file(id), "utf8")) as Quiz; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new QuizError("not_found", "These questions are no longer kept.");
      throw error;
    }
  }
  private async write(quiz: Quiz): Promise<void> {
    await mkdir(this.folder, { recursive: true, mode: 0o700 });
    await replaceFile(this.file(quiz.id), `${JSON.stringify(quiz, null, 2)}\n`);
  }

  async give(input: unknown, talk: string, room?: string): Promise<string> {
    const { kind, title, questions } = QuizInputSchema.parse(input);
    const quiz: Quiz = { id: randomUUID(), talk, ...(room ? { room } : {}), kind, title, createdAt: new Date(this.now()).toISOString(), questions: questions.map(shuffled), answers: questions.map(() => null) };
    await this.write(quiz);
    return quiz.id;
  }

  async card(id: string): Promise<QuizCard | null> {
    const quiz = await this.read(id).catch(() => null);
    if (!quiz) return null;
    const marks = quiz.questions.map((question, at) => mark(question, quiz.answers[at]!)), finished = Boolean(quiz.finishedAt);
    return {
      id, title: quiz.title, kind: quiz.kind, count: quiz.questions.length, answered: quiz.answers.filter((answer) => answer !== null).length, finished,
      ...(finished ? { right: marks.filter((right) => right === true).length, judged: marks.filter((right) => right !== null).length } : {})
    };
  }

  /** The questions as the user may see them: with the right answer only where it has been earned. */
  async show(id: string) {
    const quiz = await this.read(id), finished = Boolean(quiz.finishedAt);
    return {
      id, talk: quiz.talk, room: quiz.room ?? null, kind: quiz.kind, title: quiz.title, finished,
      questions: quiz.questions.map((question, at) => {
        const answer = quiz.answers[at]!, open = finished || (quiz.kind === "cards" && answer !== null);
        const { type, prompt, code, options, topic } = question;
        return { type, prompt, ...(code ? { code } : {}), ...(options ? { options } : {}), topic, answer, ...(open ? { right: mark(question, answer), correct: question.correct ?? [], accepted: question.accepted ?? [], explain: question.explain } : {}) };
      })
    };
  }

  /** Keep one answer. In cards an answer stands once it is given; in an exam it can change until the end. */
  async answer(id: string, at: number, answer: Answer) {
    const quiz = await this.read(id), question = quiz.questions[at];
    if (!question) throw new QuizError("invalid", "There is no such question.");
    if (quiz.finishedAt || (quiz.kind === "cards" && quiz.answers[at] !== null)) throw new QuizError("quiz_over", "This question is already answered.");
    if (Array.isArray(answer) !== Boolean(question.options) || (Array.isArray(answer) && answer.some((picked) => picked >= question.options!.length))) throw new QuizError("invalid", "This answer does not fit the question.");
    quiz.answers[at] = answer;
    await this.write(quiz);
    return this.show(id);
  }

  /** Close the questions. Returns what the mentor needs to know, and which topics were right. */
  async finish(id: string): Promise<{ talk: string; room?: string; first: boolean; right: number; judged: number; results: Array<{ topic: string; right: boolean }>; report: string }> {
    const quiz = await this.read(id), first = !quiz.finishedAt;
    if (first) { quiz.finishedAt = new Date(this.now()).toISOString(); await this.write(quiz); }
    const words = (question: Question, answer: Answer | null) => answer === null ? null : typeof answer === "string" ? answer : answer.map((picked) => question.options![picked]);
    const marks = quiz.questions.map((question, at) => mark(question, quiz.answers[at]!));
    const judged = marks.filter((right) => right !== null), right = judged.filter(Boolean).length;
    return {
      talk: quiz.talk, ...(quiz.room ? { room: quiz.room } : {}), first, right, judged: judged.length,
      results: quiz.questions.flatMap(({ topic }, at) => marks[at] === null ? [] : [{ topic, right: marks[at]! }]),
      report: JSON.stringify({ title: quiz.title, kind: quiz.kind, questions: quiz.questions.map((question, at) => ({
        topic: question.topic, type: question.type, prompt: question.prompt, ...(question.code ? { code: question.code } : {}), answer: words(question, quiz.answers[at]!), result: marks[at] === null ? "for you to judge" : marks[at] ? "right" : "wrong",
        ...(marks[at] ? {} : { expected: question.correct ? words(question, question.correct) : question.accepted ?? null })
      })) })
    };
  }

  /** Remove questions that no kept conversation shows any more. Those of the last day stay: their answer may still be on its way. */
  async forget(kept: Set<string>): Promise<void> {
    const names = await readdir(this.folder).catch(() => [] as string[]);
    for (const id of names.flatMap((name) => /^([a-f0-9-]{36})\.json$/.exec(name)?.[1] ?? [])) {
      if (kept.has(id)) continue;
      const quiz = await this.read(id).catch(() => null);
      if (quiz && this.now() - Date.parse(quiz.createdAt) > 24 * 60 * 60_000) await rm(this.file(id), { force: true });
    }
  }
}
