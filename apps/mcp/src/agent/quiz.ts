import { randomInt, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { fold, replaceFile } from "@life-mentor/core";

export const QUESTION_TYPES = ["choice", "multiple", "fill", "output", "open", "code", "blanks", "order", "match", "sort"] as const;
/** What the editor can color. */
export const LANGUAGES = ["csharp", "javascript", "typescript", "python", "java", "sql", "html", "css", "cpp", "go", "rust", "php", "bash", "json", "text"] as const;
const GAP = "___";
const short = (most: number) => z.string().trim().min(1).max(most);

/** One question as the mentor hands it in. */
const QuestionSchema = z.object({
  type: z.enum(QUESTION_TYPES).describe("choice: one option is right. multiple: several are. fill: the user completes a sentence or a line of code; mark the gap in `prompt` or `code` with ___. output: the user says what `code` prints. open: the user explains in their own words, and you judge the answer afterwards. code: the user writes code in an editor and can have it checked before going on. blanks: the user drags words into several gaps of `code` or `prompt`. order: the user drags lines or steps into the right order. match: the user connects each thing on the left with one on the right. sort: the user drags things into boxes."),
  prompt: short(1500).describe("The question, in Markdown."),
  code: z.string().max(4000).optional().describe("Code the question is about, without a fence. code: what stands in the editor at the start, such as a signature and a comment; leave it out for an empty editor. blanks: the text with a ___ for each gap, unless it stands in `prompt`."),
  language: z.enum(LANGUAGES).optional().describe("The language of `code`, or of the code the user writes. Needed for code; with order it shows the lines as code."),
  options: z.array(z.string().max(400).refine((value) => value.trim().length > 0)).max(12).optional().describe("choice and multiple: two to eight options. order: three to twelve lines or steps in the RIGHT order, with their indentation. blanks: up to six wrong words that lie among the right ones. The room shuffles all of them, so never refer to them by position."),
  pairs: z.array(z.object({ left: short(200), right: short(200) })).max(7).optional().describe("match: two to seven pairs that belong together. Each side only once."),
  groups: z.array(z.object({ name: short(60), items: z.array(short(120)).min(1).max(6) })).max(4).optional().describe("sort: two to four boxes, each with what belongs in it; twelve things at most in all."),
  correct: z.array(z.number().int().min(0).max(7)).max(8).optional().describe("choice and multiple: positions of the right options, counted from 0."),
  accepted: z.array(short(1000)).max(10).optional().describe("fill and output: every answer that counts as right. open: one good answer, shown afterwards. code: one complete good solution, which the check goes by and the user sees at the end. blanks: the right word for each gap, in order."),
  topic: short(80).describe("The topic in a few words. The same topic is always called the same; the room plans repetition by it."),
  explain: short(1500).describe("Why the right answer is right and what makes the wrong ones tempting. Shown after the answer.")
}).superRefine((question, context) => {
  const wrong = (message: string) => { context.addIssue({ code: "custom", message }); };
  if (question.type === "choice" || question.type === "multiple") {
    const options = question.options ?? [], correct = new Set(question.correct ?? []);
    if (options.length < 2 || options.length > 8 || new Set(options).size !== options.length) wrong("options needs two to eight different ones.");
    if (correct.size === 0 || [...correct].some((at) => at >= options.length)) wrong("correct needs the position of each right option, counted from 0.");
    if (question.type === "choice" && correct.size > 1) wrong("choice has one right option; use multiple for several.");
  } else if (question.type === "order") {
    if (new Set(question.options).size < 3) wrong("order needs three to twelve lines in options, in the right order.");
  } else if (question.type === "match") {
    const pairs = question.pairs ?? [];
    if (pairs.length < 2 || new Set(pairs.map(({ left }) => left)).size < pairs.length || new Set(pairs.map(({ right }) => right)).size < pairs.length) wrong("match needs two to seven pairs, with nothing twice on a side.");
  } else if (question.type === "sort") {
    const items = (question.groups ?? []).flatMap((group) => group.items);
    if ((question.groups?.length ?? 0) < 2 || items.length > 12 || new Set(items).size < items.length) wrong("sort needs two to four groups with at most twelve different things in all.");
  } else if (question.type === "blanks") {
    const gaps = ((question.code?.includes(GAP) ? question.code : question.prompt).split(GAP).length - 1);
    if (gaps < 2 || gaps > 8 || question.accepted?.length !== gaps) wrong(`blanks needs two to eight gaps written as ${GAP}, and in accepted the word for each of them, in order. There are ${gaps} gaps.`);
    if ((question.options?.length ?? 0) > 6) wrong("blanks takes at most six wrong words.");
  } else if (question.type !== "open" && !question.accepted?.length) wrong("accepted needs at least one right answer.");
  if (question.type === "code" && !question.language) wrong("code needs language.");
  if (question.type === "output" && !question.code?.trim()) wrong("output needs code.");
});
/** What the `quiz_give` tool takes. */
export const QuizInput = {
  kind: z.enum(["cards", "exam"]).describe("cards: the user sees after each answer whether it was right, for learning. exam: the result comes at the end, for finding out what stuck."),
  title: short(100),
  questions: z.array(QuestionSchema).min(1).max(12)
};
const QuizInputSchema = z.object(QuizInput);

type Given = z.infer<typeof QuestionSchema>;
/** A question as it is kept. In `correct`, match has the option for each thing on the left, sort the box for each option, and blanks and order the option for each place. */
type Question = Omit<Given, "pairs" | "groups"> & { left?: string[]; boxes?: string[] };
/** Positions of the picked options, or what was typed. */
export const AnswerSchema = z.union([z.array(z.number().int().min(0).max(11)).max(12), z.string().max(8000)]);
export type Answer = z.infer<typeof AnswerSchema>;

const ReviewSchema = z.object({
  right: z.boolean(), note: z.string().trim().min(1).max(1200),
  marks: z.array(z.object({ line: z.number().int().min(1), kind: z.enum(["wrong", "hint", "good"]), text: z.string().trim().min(1).max(400) })).max(12).default([])
});
/** What the check of a piece of code found: whether it does what was asked, and remarks on single lines. */
export type Review = z.infer<typeof ReviewSchema>;
/** Take the review out of the agent's answer, whatever it put around it. */
export function readReview(answer: string, lines: number): Review | null {
  const from = answer.indexOf("{"), to = answer.lastIndexOf("}");
  if (from < 0 || to < from) return null;
  try {
    const review = ReviewSchema.parse(JSON.parse(answer.slice(from, to + 1)));
    return { ...review, marks: review.marks.filter(({ line }) => line <= lines) };
  } catch { return null; }
}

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
  /** For each piece of code: the last one that was checked, and how often. */
  reviews?: Array<{ code: string; review: Review; tries: number } | null>;
}
/** How a quiz stands in the conversation. */
export interface QuizCard { id: string; title: string; kind: "cards" | "exam"; count: number; answered: number; finished: boolean; right?: number; judged?: number }

export class QuizError extends Error {
  constructor(readonly code: "not_found" | "quiz_over" | "invalid", message: string) { super(message); }
}

const tidy = (value: string) => value.trim().replace(/^[`"'“”]+|[`"'“”;]+$/g, "").replace(/\s+/g, " ").trim();
const lines = (value: string) => value.trim().split(/\r?\n/).map((line) => line.trim()).join("\n");
const PLACED = new Set<string>(["order", "match", "blanks"]);
/** Whether an answer is right, or null when only the mentor can tell. `review` is the check of this very code. */
export function mark(question: Question, answer: Answer | null, review?: Review): boolean | null {
  if (answer === null || answer.length === 0) return false;
  if (question.type === "open") return null;
  if (question.type === "code") return review ? review.right : null;
  if (question.type === "sort") return Array.isArray(answer) && answer.join() === question.correct!.join();
  // Two lines or words that read the same may change places.
  if (PLACED.has(question.type)) return Array.isArray(answer) && answer.length === question.correct!.length && answer.every((picked, at) => question.options![picked]?.trim() === question.options![question.correct![at]!]!.trim());
  if (question.type === "choice" || question.type === "multiple") return Array.isArray(answer) && [...new Set(answer)].sort().join() === [...new Set(question.correct)].sort().join();
  if (typeof answer !== "string") return false;
  if (question.type === "output") return question.accepted!.some((right) => lines(right) === lines(answer));
  // Names in code are case-sensitive; words in a sentence are not.
  return question.accepted!.some((right) => question.code ? tidy(right).replace(/\s/g, "") === tidy(answer).replace(/\s/g, "") : fold(tidy(right)) === fold(tidy(answer)));
}

const mixed = (count: number): number[] => {
  const order = Array.from({ length: count }, (_, at) => at);
  for (let at = order.length - 1; at > 0; at -= 1) { const other = randomInt(at + 1); [order[at], order[other]] = [order[other]!, order[at]!]; }
  return order;
};
/** Put what can be picked or dragged in a new order: a language model tends to put the right one in the same place. */
function shuffled({ pairs, groups, ...question }: Given): Question {
  const deal = (options: string[]) => {
    let order = mixed(options.length);
    // Lines that already stand in the right order would be no exercise.
    while (question.type === "order" && order.every((from, at) => options[from] === options[at])) order = mixed(options.length);
    return { options: order.map((from) => options[from]!), place: (from: number) => order.indexOf(from), order };
  };
  if (question.type === "order") { const { options, place } = deal(question.options!); return { ...question, options, correct: options.map((_, at) => place(at)) }; }
  if (question.type === "match") { const { options, place } = deal(pairs!.map(({ right }) => right)); return { ...question, options, left: pairs!.map(({ left }) => left), correct: pairs!.map((_, at) => place(at)) }; }
  if (question.type === "sort") {
    const items = groups!.flatMap((group, box) => group.items.map((item) => ({ item, box }))), { options, order } = deal(items.map(({ item }) => item));
    return { ...question, options, boxes: groups!.map(({ name }) => name), correct: order.map((from) => items[from]!.box) };
  }
  if (question.type === "blanks") { const { accepted = [], ...rest } = question, { options, place } = deal([...accepted, ...(question.options ?? [])]); return { ...rest, options, correct: accepted.map((_, at) => place(at)) }; }
  if (!question.options || !question.correct) return question;
  const { options, order } = deal(question.options);
  return { ...question, options, correct: order.flatMap((from, at) => question.correct!.includes(from) ? [at] : []) };
}
/** An answer in words, for the mentor. */
function inWords(question: Question, answer: Answer | null): unknown {
  if (answer === null || typeof answer === "string") return answer;
  if (question.type === "match") return answer.map((picked, at) => `${question.left![at]} -> ${question.options![picked]}`);
  if (question.type === "sort") return answer.map((box, at) => `${question.options![at]} -> ${question.boxes![box]}`);
  return answer.map((picked) => question.options![picked]);
}
/** The check that belongs to the code which was handed in, not to an earlier state of it. */
const reviewOf = (quiz: Quiz, at: number): Review | undefined => { const kept = quiz.reviews?.[at]; return kept && kept.code === quiz.answers[at] ? kept.review : undefined; };
const markOf = (quiz: Quiz, at: number) => mark(quiz.questions[at]!, quiz.answers[at]!, reviewOf(quiz, at));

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
    const marks = quiz.questions.map((_, at) => markOf(quiz, at)), finished = Boolean(quiz.finishedAt);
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
        const { type, prompt, code, language, options, left, boxes, topic } = question, checked = quiz.reviews?.[at];
        return { type, prompt, ...(code ? { code } : {}), ...(language ? { language } : {}), ...(options ? { options } : {}), ...(left ? { left } : {}), ...(boxes ? { boxes } : {}), topic, answer, ...(checked ? { checked } : {}), ...(open ? { right: markOf(quiz, at), correct: question.correct ?? [], accepted: question.accepted ?? [], explain: question.explain } : {}) };
      })
    };
  }

  /** Keep one answer. In cards an answer stands once it is given; in an exam it can change until the end. */
  async answer(id: string, at: number, answer: Answer) {
    const quiz = await this.read(id), question = quiz.questions[at];
    if (!question) throw new QuizError("invalid", "There is no such question.");
    if (quiz.finishedAt || (quiz.kind === "cards" && quiz.answers[at] !== null)) throw new QuizError("quiz_over", "This question is already answered.");
    const places = question.type === "sort" ? question.boxes!.length : question.options?.length ?? 0, each = question.type === "choice" || question.type === "multiple" ? undefined : question.correct?.length;
    if (Array.isArray(answer) !== Boolean(question.options) || (Array.isArray(answer) && (answer.some((picked) => picked >= places) || (each !== undefined && answer.length !== each)))) throw new QuizError("invalid", "This answer does not fit the question.");
    quiz.answers[at] = answer;
    await this.write(quiz);
    return this.show(id);
  }

  /** What the check of a piece of code needs to know. Code can be checked until the question is settled, and only with cards: an exam tells at the end. */
  async checkable(id: string, at: number): Promise<{ prompt: string; language: string; start: string; solution: string }> {
    const quiz = await this.read(id), question = quiz.questions[at];
    if (question?.type !== "code") throw new QuizError("invalid", "Only code can be checked.");
    if (quiz.finishedAt || quiz.kind === "exam" || quiz.answers[at] !== null) throw new QuizError("quiz_over", "This question is already answered.");
    return { prompt: question.prompt, language: question.language ?? "text", start: question.code ?? "", solution: question.accepted![0]! };
  }
  /** Keep what the check found. Code that does what was asked settles the question. */
  async reviewed(id: string, at: number, code: string, review: Review) {
    const quiz = await this.read(id);
    quiz.reviews = quiz.questions.map((_, index) => index === at ? { code, review, tries: (quiz.reviews?.[at]?.tries ?? 0) + 1 } : quiz.reviews?.[index] ?? null);
    if (review.right && quiz.answers[at] === null && !quiz.finishedAt) quiz.answers[at] = code;
    await this.write(quiz);
    return this.show(id);
  }

  /** Close the questions. Returns what the mentor needs to know, and which topics were right. */
  async finish(id: string): Promise<{ talk: string; room?: string; first: boolean; right: number; judged: number; results: Array<{ topic: string; right: boolean }>; report: string }> {
    const quiz = await this.read(id), first = !quiz.finishedAt;
    if (first) { quiz.finishedAt = new Date(this.now()).toISOString(); await this.write(quiz); }
    const marks = quiz.questions.map((_, at) => markOf(quiz, at));
    const judged = marks.filter((right) => right !== null), right = judged.filter(Boolean).length;
    return {
      talk: quiz.talk, ...(quiz.room ? { room: quiz.room } : {}), first, right, judged: judged.length,
      results: quiz.questions.flatMap(({ topic }, at) => marks[at] === null ? [] : [{ topic, right: marks[at]! }]),
      report: JSON.stringify({ title: quiz.title, kind: quiz.kind, questions: quiz.questions.map((question, at) => ({
        topic: question.topic, type: question.type, prompt: question.prompt, ...(question.code ? { code: question.code } : {}), ...(question.language ? { language: question.language } : {}), answer: inWords(question, quiz.answers[at]!), ...(quiz.reviews?.[at] ? { checks: quiz.reviews[at].tries, check: reviewOf(quiz, at) } : {}), result: marks[at] === null ? "for you to judge" : marks[at] ? "right" : "wrong",
        ...(marks[at] ? {} : { expected: question.correct ? inWords(question, question.correct) : question.accepted ?? null })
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
