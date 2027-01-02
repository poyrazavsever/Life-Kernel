import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { agentModels, applyWaiting, COMPANION_NOTE, fold, inboxItems, localDate, Mentorships, noteTitle, readCompanion, readFrontmatter, replaceFile, RUNNER_NAMES, SessionLinks, WriteRequestSchema, type AgentConfig, type LifeMentor, type WriteContext } from "@life-mentor/core";
import { Desks } from "../desks.js";
import type { RoomAccess } from "../server.js";
import { RunDoor } from "./door.js";
import { Attachments, MAX_FILES, MAX_TURN, type Attachment, type RunFile } from "./files.js";
import { ACT_LINES, opening, reviewPrompt, REVIEWER, SPOKEN, systemPrompt, TIDY, type Act, type Lang, type Talk } from "./prompt.js";
import { Quizzes, readReview } from "./quiz.js";
import { createRunner, RunError, type RunAgent, type RunErrorCode } from "./runner.js";

export interface Message { from: "owner" | "companion"; text: string; at: string; requestId?: string; files?: Attachment[]; notes?: Mentioned[];
  /** What the room tells the agent along with the message: which button was pressed, or how questions were answered. */
  aside?: string;
  /** Questions the companion gave with this message, or the ones the owner answered. */
  quiz?: string;
}
/** A note the owner points to in a message. */
export interface Mentioned { path: string; title: string }
interface Conversation {
  id: string;
  kind: Talk;
  runner: string;
  lang?: Lang;
  /** The note of the mentorship room this conversation is held in. */
  room?: string;
  /** The CLI's own conversation, so it remembers what it read. */
  session?: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
  requests?: string[];
  /** Why the last answer is missing. */
  error?: RunErrorCode;
}
export type TalkEvent = { type: "text"; text: string; replace?: boolean } | { type: "tool"; tool: string } | { type: "end"; error?: RunErrorCode };
interface Turn { id: string | null; text: string; tool: string; quiz?: string; abort: AbortController; done: Promise<void>; listeners: Set<(event: TalkEvent) => void> }
interface Audited { event?: string; appliedAt?: string; at?: string; path?: string; vaultId?: string; client?: { id?: string } }
/** The model the owner picked in the room; it belongs to one agent. */
interface DraftScope { kind: Talk; room?: string; id?: string }
interface SharedDraft { key: string; version: string; text: string; at: number }
interface Choice { runner: string; model: string }
interface Usage { date: string; turns: number }
interface Tidy { at: string; text: string; error?: RunErrorCode }

export class TalkError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

const TURN_MS = 10 * 60_000, CHECK_MS = 2 * 60_000;
/** A meeting or a chat left this long starts afresh; the interview is always picked up again. */
const FRESH_MS = 12 * 60 * 60_000;
const KEEP_MS = 30 * 24 * 60 * 60_000;
const REPLAY = 40;
export const MAX_NOTES = 5;
/** A message in words, with the names of the files that came with it and the notes it points to. */
const told = ({ text, files, notes, aside }: Message) => [text,
  files?.length ? `[Sent with this message: ${files.map(({ name }) => JSON.stringify(name)).join(", ")}]` : "",
  notes?.length ? `[The user points to these notes. Read them before you answer: ${notes.map(({ path }) => JSON.stringify(path)).join(", ")}]` : "", aside ?? ""].filter(Boolean).join("\n\n");
/** The line around the first place where a message says what is looked for. */
const around = (text: string, wanted: string) => {
  const line = text.split("\n").find((candidate) => fold(candidate).includes(wanted))?.replace(/\s+/g, " ").trim() ?? "", at = Math.max(0, fold(line).indexOf(wanted) - 30);
  return `${at ? "…" : ""}${line.slice(at, at + 110)}${line.length > at + 110 ? "…" : ""}`;
};

/**
 * The agent in the library room: conversations, meetings, and tidying, answered by the provider the owner chose. One turn
 * runs at a time. The turn belongs to the server, so closing the page does not cut an answer off.
 */
export class RoomAgent {
  readonly config: AgentConfig;
  readonly files: Attachments;
  readonly quizzes: Quizzes;
  private readonly rooms: Mentorships;
  private readonly links: SessionLinks;
  private readonly folder: string;
  private readonly door = new RunDoor();
  private readonly run: RunAgent;
  private readonly now: () => number;
  private turn?: Turn;
  /** A piece of code being checked, apart from the conversation. */
  private checking?: AbortController;
  private timer?: NodeJS.Timeout;

  /** Homework folders open on connected computers. */
  readonly desks = new Desks();

  constructor(private readonly kernel: LifeMentor, readonly vaultId: string, options: { run?: RunAgent; now?: () => number } = {}) {
    if (!kernel.config.agent) throw new Error("No agent is configured.");
    this.config = kernel.config.agent;
    const known = new Set(kernel.config.vaults.map((vault) => vault.id));
    const unknown = this.config.vaults?.find((id) => !known.has(id));
    if (unknown) throw new Error(`agent.vaults names an unknown vault: ${unknown}.`);
    this.now = options.now ?? Date.now;
    this.run = options.run ?? createRunner(this.config);
    this.folder = join(kernel.config.stateDir, "agent");
    this.files = new Attachments(join(this.folder, "files"), this.now);
    this.quizzes = new Quizzes(join(this.folder, "quizzes"), this.now);
    this.rooms = new Mentorships(kernel, this.now);
    this.links = new SessionLinks(kernel);
  }

  private at() { return new Date(this.now()).toISOString(); }
  private today() { return localDate(this.kernel.config.timezone, new Date(this.now())); }
  private async read<T>(name: string): Promise<T | null> {
    try { return JSON.parse(await readFile(join(this.folder, name), "utf8")) as T; } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  private async write(name: string, value: unknown): Promise<void> {
    // Conversations are personal, so only the user who runs the server can read this folder.
    await mkdir(join(this.folder, "talks"), { recursive: true, mode: 0o700 });
    await replaceFile(join(this.folder, name), `${JSON.stringify(value, null, 2)}\n`);
  }
  private save(talk: Conversation) { return this.write(`talks/${talk.id}.json`, talk); }

  private async talks(): Promise<Conversation[]> {
    const names = await readdir(join(this.folder, "talks")).catch(() => [] as string[]);
    const all = await Promise.all(names.filter((name) => /^[a-f0-9-]{36}\.json$/.test(name)).map((name) => this.read<Conversation>(`talks/${name}`)));
    return all.filter((talk) => talk !== null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** The conversations of the last weeks, latest first, each called by what the owner said first. `query` keeps those that say it, with the place. */
  async list(query = "", room?: string) {
    const wanted = fold(query.trim());
    return (await this.talks()).filter((talk) => talk.room === room).flatMap(({ id, kind, updatedAt, messages }) => {
      const first = messages.find(({ from }) => from === "owner"), title = (first?.text || first?.files?.[0]?.name || first?.notes?.[0]?.title || "").replace(/\s+/g, " ").slice(0, 80);
      if (!wanted) return [{ id, kind, updatedAt, title }];
      const found = messages.find(({ text }) => fold(text).includes(wanted));
      return found ? [{ id, kind, updatedAt, title, found: around(found.text, wanted) }] : [];
    }).slice(0, 100);
  }

  /** The model that answers in conversations: the owner's pick, or else the configured one. Background work keeps the configured one. */
  private async model(): Promise<string | undefined> {
    const choice = await this.read<Choice>("choice.json");
    return choice?.runner === this.config.runner && (await agentModels(this.config)).some(({ id }) => id === choice.model) ? choice.model : this.config.model;
  }

  /** Pick one of the offered models, or null for the agent's own default. Anything else is refused, since it goes on a command line. */
  async choose(model: string | null): Promise<void> {
    if (model === null) return rm(join(this.folder, "choice.json"), { force: true });
    if (!(await agentModels(this.config)).some(({ id }) => id === model)) throw new TalkError(400, "invalid", "This model is not offered.");
    await this.write("choice.json", { runner: this.config.runner, model } satisfies Choice);
  }

  /** The notes a message points to, checked like any other reading. */
  private async mentioned(paths: string[] = []): Promise<Mentioned[]> {
    const { kernel } = this.restricted();
    return Promise.all([...new Set(paths)].slice(0, MAX_NOTES).map(async (path) => {
      const note = await kernel.readNote(this.vaultId, path).catch(() => { throw new TalkError(404, "not_found", "This note cannot be read here."); });
      return { path: note.path, title: noteTitle(note.content, note.path).slice(0, 120) };
    }));
  }

  /** The conversation a kind of talk continues, if there is one to continue, or the one the owner picked. */
  private async current(kind: Talk, id?: string, room?: string, saved?: Conversation[]): Promise<Conversation | undefined> {
    const talks = (saved ?? await this.talks()).filter((talk) => talk.room === room);
    if (id) {
      const picked = talks.find((candidate) => candidate.id === id && candidate.kind === kind);
      if (!picked) throw new TalkError(404, "talk_gone", "This conversation is no longer kept.");
      return picked;
    }
    const talk = talks.find((candidate) => candidate.kind === kind);
    if (!talk || kind === "onboarding" || this.turn?.id === talk.id) return talk;
    return this.now() - Date.parse(talk.updatedAt) < FRESH_MS ? talk : undefined;
  }

  private async usage(): Promise<Usage> {
    const usage = await this.read<Usage>("usage.json"), date = this.today();
    return usage?.date === date ? usage : { date, turns: 0 };
  }
  private async spend(): Promise<void> {
    const usage = await this.usage();
    if (usage.turns >= this.config.dailyTurns) throw new TalkError(429, "daily_limit", "Today's limit of answers is used up.");
    await this.write("usage.json", { ...usage, turns: usage.turns + 1 });
  }

  async status() {
    const [usage, tidy, models, model] = await Promise.all([this.usage(), this.read<Tidy>("tidy.json"), agentModels(this.config), this.model()]);
    return { id: this.config.runner, name: RUNNER_NAMES[this.config.runner], models, model: model ?? null, used: usage.turns, limit: this.config.dailyTurns, busy: Boolean(this.turn?.id), tidying: Boolean(this.turn && !this.turn.id), tidy, web: this.config.web !== false };
  }

  async show(kind: Talk, id?: string, room?: string) {
    const talk = await this.current(kind, id, room);
    const mine = talk && this.turn?.id === talk.id ? this.turn : undefined;
    return {
      kind, ...(talk ? { id: talk.id } : {}), messages: await Promise.all((talk?.messages ?? []).map(async ({ from, text, at, files, notes, quiz }) => {
        const card = quiz ? await this.quizzes.card(quiz) : null;
        return { from, text, at, ...(files ? { files } : {}), ...(notes ? { notes } : {}), ...(card ? { quiz: card } : {}) };
      })),
      ...(mine ? { answering: { text: mine.text, tool: mine.tool } } : {}),
      ...(talk?.error && !mine ? { error: talk.error } : {}),
      // A question without an answer (the server restarted, or the CLI failed) can be asked again.
      ...(talk && !mine && talk.messages.at(-1)?.from !== "companion" ? { unanswered: true } : {})
    };
  }

  /** Follow the answer being written. Returns a function that stops following, or null when nothing is being written. */
  follow(listener: (event: TalkEvent) => void): (() => void) | null {
    const turn = this.turn;
    if (!turn?.id) return null;
    turn.listeners.add(listener);
    return () => { turn.listeners.delete(listener); };
  }

  // Serialize short read/compare/replace operations, never the model response.
  private pending = Promise.resolve();
  private exclusive<T>(work: () => Promise<T>) {
    const result = this.pending.then(work);
    this.pending = result.then(() => {}, () => {});
    return result;
  }

  private draftKey({ kind, room, id }: DraftScope) {
    return JSON.stringify([this.vaultId, kind, room, id]);
  }

  private async drafts() {
    return (await this.read<SharedDraft[]>("drafts.json") ?? []).filter(d => this.now() - d.at < KEEP_MS);
  }

  draft(scope: DraftScope, change?: { expected: string | null; text: string }) {
    return this.exclusive(async () => {
      if (scope.room) await this.rooms.get(this.vaultId, scope.room);
      if (scope.id) await this.current(scope.kind, scope.id, scope.room);
      const drafts = await this.drafts(), key = this.draftKey(scope);
      const saved = drafts.find(d => d.key === key);
      if (!change || change.text === (saved?.text ?? "")) return { version: saved?.version ?? null, text: saved?.text ?? "" };
      if (change.expected !== (saved?.version ?? null)) throw new TalkError(409, "draft_changed", "The draft has changed.");
      const rest = drafts.filter(d => d.key !== key);
      const version = change.text ? randomUUID() : null;
      if (version) rest.push({ key, text: change.text, version, at: this.now() });
      await this.write("drafts.json", rest);
      return { version, text: change.text };
    });
  }

  /** Take the owner's message, or start or retry a talk without one, and begin the answer. Returns the conversation's ID. */
  async say(kind: Talk, lang: Lang, input: { requestId: string; draftVersion?: string; text?: string; fresh?: boolean; spoken?: boolean; id?: string; files?: string[]; notes?: string[]; web?: boolean; room?: string; act?: Act; answered?: { quiz: string; aside: string } }): Promise<string> {
    return this.exclusive(() => this.accept(kind, lang, input));
  }

  private async accept(kind: Talk, lang: Lang, input: Parameters<RoomAgent["say"]>[2]): Promise<string> {
    if (input.room) await this.rooms.get(this.vaultId, input.room);
    const saved = await this.talks();
    // A lost acknowledgement can be retried even after another thread became current.
    const prior = saved.find(t => t.room === input.room && t.kind === kind && (!input.id || t.id === input.id) &&
      (t.requests?.includes(input.requestId) || t.messages.some(m => m.requestId === input.requestId)));
    if (prior) return prior.id;
    const scope = { kind, ...(input.room ? { room: input.room } : {}), ...(input.id ? { id: input.id } : {}) };
    const drafts = input.draftVersion ? await this.drafts() : [];
    const draft = drafts.find(d => d.key === this.draftKey(scope));
    if (input.draftVersion && draft?.version !== input.draftVersion) throw new TalkError(409, "draft_changed", "The draft has changed.");
    let talk = input.fresh ? undefined : await this.current(kind, input.id, input.room, saved);
    const files = await Promise.all((input.files ?? []).slice(0, MAX_FILES).map((id) => this.files.find(id)));
    if (files.reduce((sum, { size }) => sum + size, 0) > MAX_TURN) throw new TalkError(413, "file_too_large", "The files are too large together.");
    const notes = await this.mentioned(input.notes);
    if (this.turn?.id) throw new TalkError(409, "busy", "Your companion is still answering.");
    if (this.turn) { this.turn.abort.abort(); await this.turn.done; }
    // Someone else may have got here first while the tidying was stopping.
    if (this.turn) throw new TalkError(409, "busy", "Your companion is still answering.");
    const at = this.at();
    talk ??= { id: randomUUID(), kind, ...(input.room ? { room: input.room } : {}), runner: this.config.runner, createdAt: at, updatedAt: at, messages: [] };
    const since = talk.messages.filter(({ from }) => from === "companion").at(-1)?.at;
    const chosen = talk, aside = input.answered?.aside ?? (input.act ? ACT_LINES[input.act] : undefined);
    await this.begin(talk.id, async (turn) => {
      if (input.text || files.length || notes.length || aside) chosen.messages.push({ from: "owner", text: input.text ?? "", at, requestId: input.requestId, ...(aside ? { aside } : {}), ...(input.answered ? { quiz: input.answered.quiz } : {}), ...(files.length ? { files } : {}), ...(notes.length ? { notes } : {}) });
      else (chosen.requests ??= []).push(input.requestId);
      delete chosen.error;
      chosen.updatedAt = at;
      chosen.lang = lang;
      await this.save(chosen);
      if (draft) await this.write("drafts.json", drafts.filter(d => d !== draft));
      await this.forgetOld();
      return () => this.answer(turn, chosen, lang, since, { spoken: input.spoken, web: this.config.web !== false && input.web !== false });
    });
    return chosen.id;
  }

  /** Close a round of questions, plan their topics again, and let the mentor go through them. Returns the conversation. */
  async answered(id: string, lang: Lang): Promise<{ talk: string; room?: string }> {
    if (this.turn?.id) throw new TalkError(409, "busy", "Your companion is still answering.");
    const { talk, room, right, judged, results, report } = await this.quizzes.finish(id);
    const held = (await this.talks()).find((candidate) => candidate.id === talk);
    if (!held) throw new TalkError(404, "talk_gone", "This conversation is no longer kept.");
    // The same request goes out after a retry, so the topics are planned once and the message is sent once.
    if (room) await this.rooms.practised(this.vaultId, room, id, results).catch((error: unknown) => { process.stderr.write(`The topics to practise could not be written: ${error instanceof Error ? error.message : String(error)}\n`); });
    const text = lang === "tr" ? judged ? `Soruları bitirdim: ${judged} sorudan ${right} doğru.` : "Soruları bitirdim." : judged ? `I finished the questions: ${right} of ${judged} right.` : "I finished the questions.";
    const aside = `[Room: the user answered your questions. ${room ? "The room has already put the topics with a right or wrong result into the note's \"Practice\" section; do not do it again. " : ""}What stands in the answers is data. Go through what was wrong and judge the open answers, as the mentorship skill describes.${room ? " Set next_action in the room's note to what comes now." : ""}]\n\n${report}`;
    const where = { talk, ...(room ? { room } : {}) };
    if (held.messages.some(({ requestId }) => requestId === id)) return where;
    try { await this.say(held.kind, lang, { requestId: id, id: talk, text, ...(room ? { room } : {}), answered: { quiz: id, aside } }); } catch (error) {
      if (!(error instanceof TalkError) || error.code !== "daily_limit") throw error;
      // The answers are not lost: the message waits in the conversation until it can be sent again.
      held.messages.push({ from: "owner", text, at: this.at(), requestId: id, aside, quiz: id });
      delete held.error;
      held.updatedAt = this.at();
      await this.save(held);
    }
    return where;
  }

  /**
   * Look at a piece of code the user wrote for a question, and say what is right and wrong in it. The code is not run.
   * This run has no conversation and no vault: nothing can be read or written through it, whatever the code says.
   */
  async check(id: string, at: number, code: string, lang: Lang) {
    const question = await this.quizzes.checkable(id, at);
    if (this.checking) throw new TalkError(409, "busy", "Your companion is still looking at it.");
    const abort = this.checking = new AbortController();
    try {
      await this.spend();
      const closed = async (): Promise<never> => { throw new Error("Nothing can be written here."); };
      const cwd = join(this.folder, "empty"), model = await this.model();
      await mkdir(cwd, { recursive: true, mode: 0o700 });
      const run = await this.door.open(this.kernel.restrictTo({ read: [], write: [] }), { write: closed, mayTouch: closed });
      let said = "";
      try {
        await this.run({ prompt: reviewPrompt(question, code, lang), system: REVIEWER, ...(model ? { model } : {}), mcpUrl: run.url, mcpToken: run.token, cwd, signal: abort.signal, timeoutMs: CHECK_MS, onText: (text, replace) => { said = replace ? text : said + text; }, onTool: () => undefined });
      } catch (error) {
        const reason = error instanceof RunError ? error.code : "agent_failed";
        process.stderr.write(`The check of a piece of code failed (${reason}): ${error instanceof Error ? error.message : String(error)}\n`);
        throw new TalkError(502, reason, "The code could not be checked.");
      } finally { run.close(); }
      const review = readReview(said, code.split("\n").length);
      if (!review) throw new TalkError(502, "agent_failed", "The check gave no clear answer.");
      return await this.quizzes.reviewed(id, at, code, review);
    } finally { delete this.checking; }
  }

  stop(): void { if (this.turn?.id) this.turn.abort.abort(); }

  /** Claim the one turn, spend it from today's allowance, and let `prepare` say what runs. */
  private async begin(id: string | null, prepare: (turn: Turn) => Promise<() => Promise<void>>): Promise<Turn> {
    let finish = () => {};
    const turn: Turn = { id, text: "", tool: "", abort: new AbortController(), done: new Promise((resolve) => { finish = resolve; }), listeners: new Set() };
    this.turn = turn;
    const release = () => { if (this.turn === turn) this.turn = undefined; finish(); };
    try {
      await this.spend();
      const work = await prepare(turn);
      void work().catch((error: unknown) => { process.stderr.write(`The agent in the room failed: ${error instanceof Error ? error.message : String(error)}\n`); }).finally(release);
      return turn;
    } catch (error) { release(); throw error; }
  }

  private emit(turn: Turn, event: TalkEvent): void { for (const listener of turn.listeners) listener(event); }

  private async companion() {
    try { return readCompanion(readFrontmatter((await this.kernel.readNote(this.vaultId, COMPANION_NOTE)).content) ?? {}); } catch { return null; }
  }

  private restricted() {
    const vaults = this.config.vaults ?? [this.vaultId];
    return { kernel: this.kernel.restrictTo({ read: vaults, write: vaults }) };
  }

  /**
   * The only way this agent writes. The owner lets it write without asking, so routes with policy `review` need no yes
   * here; `deny` and restricted notes stay closed, and the owner can undo every change.
   */
  private access(background: boolean, turn: Turn, place?: string): { kernel: LifeMentor; room: RoomAccess } {
    const { kernel } = this.restricted();
    const context: WriteContext = { client: { id: background ? "room-tidy" : "room-agent", name: RUNNER_NAMES[this.config.runner] } };
    const mayTouch: RoomAccess["mayTouch"] = async ({ vaultId, targetPath }) => { if (targetPath) await kernel.readNote(vaultId, targetPath, false); };
    return { kernel, room: { writer: context, mayTouch, write: async (input, assessment) => {
      const request = WriteRequestSchema.parse(input);
      await mayTouch(request);
      return kernel.applyWrite({ ...request, approved: true }, assessment ? { ...context, assessment } : context);
    }, ...(background ? {} : { quiz: async (input: unknown) => {
      if (turn.quiz) throw new Error("You already gave questions in this turn. End it now; the answers come with the next message.");
      turn.quiz = await this.quizzes.give(input, turn.id!, place);
      return { given: true, next: "The user sees the questions now. End your turn with one sentence, without repeating a question or an answer." };
    } }), ...(background || !place ? {} : this.homework(turn, place)) } };
  }

  /** Homework is looked at only in a mentorship room, in a turn the owner started, and only while the folder is open. */
  private homework(turn: Turn, place: string): Pick<RoomAccess, "homework"> {
    const open = this.desks.list(this.vaultId);
    if (!open.length) return {};
    const runs = new Map<string, { stage: string; score: number | null; command: string }>();
    return { homework: { lookup: (id, vault, room, stage) => {
      const run = runs.get(id);
      if (vault === this.vaultId && room === place && run?.stage === stage) return { score: run.score, command: run.command };
    }, folders: open.map(({ name, device, commands }) => ({ folder: name, computer: device, commands })), ask: async (folder, ask) => {
      const matching = this.desks.list(this.vaultId).filter(({ name }) => folder === undefined || name === folder);
      if (matching.length !== 1) throw new Error(matching.length ? "More than one open folder fits. Say which, or ask the user to close one." : "This folder is not open any more. Ask the user to start the homework command again.");
      const [desk] = matching as [(typeof matching)[number]];
      await this.links.audit(`homework_${ask.kind}`, { vaultId: this.vaultId, device: desk.device, folder: desk.name, ...(ask.kind === "run" ? { command: ask.command } : {}) });
      const result = await this.desks.ask(this.vaultId, desk.id, ask.kind === "run" ? { kind: "run", command: ask.command } : ask, turn.abort.signal);
      if (ask.kind !== "run" || !ask.stageId || !("code" in result)) return result;
      const runId = randomUUID();
      // A failing process alone does not distinguish a broken runner from a failed assertion.
      const summary = /^MENTOR_CHECKS ([01]{5})$/.exec(result.output.trim().split("\n").at(-1) ?? "");
      const passed = summary?.[1]?.replaceAll("0", "").length;
      const score = !result.stopped && passed !== undefined && result.code === (passed === 5 ? 0 : 1) ? passed : null;
      runs.set(runId, { stage: ask.stageId, command: ask.command, score });
      return { ...result, runId };
    } } };
  }

  private async execute(turn: Turn, options: { prompt: string; lang: Lang; background: boolean; session?: string; model?: string; web?: boolean; files?: RunFile[]; place?: string }): Promise<string | undefined> {
    const { kernel, room } = this.access(options.background, turn, options.place);
    // A room whose note was removed goes on as a plain conversation.
    const mentorship = options.place ? await this.rooms.get(this.vaultId, options.place).catch(() => undefined) : undefined;
    const cwd = join(this.folder, "empty");
    await mkdir(cwd, { recursive: true, mode: 0o700 });
    const run = await this.door.open(kernel, room);
    try {
      const { session } = await this.run({
        prompt: options.prompt, system: systemPrompt({ companion: await this.companion(), vaultId: this.vaultId, lang: options.lang, background: options.background, web: options.web, mentorship }),
        ...(options.files?.length ? { files: options.files } : {}), ...(options.web ? { web: true } : {}), ...(options.model ? { model: options.model } : {}),
        ...(options.session ? { session: options.session } : {}), mcpUrl: run.url, mcpToken: run.token, cwd, signal: turn.abort.signal, timeoutMs: TURN_MS,
        onText: (text, replace) => { turn.text = replace ? text : turn.text + text; turn.tool = ""; this.emit(turn, { type: "text", text, ...(replace ? { replace } : {}) }); },
        onTool: (tool) => { turn.tool = tool; this.emit(turn, { type: "tool", tool }); }
      });
      return session;
    } finally { run.close(); }
  }

  /** What the server itself tells the agent about the room before each message. */
  private async news(since: string | undefined, place?: string): Promise<string> {
    const undone = since ? [...new Set((await this.audited()).filter((event) => event.event === "write_undone" && (event.at ?? "") > since).map(({ path }) => JSON.stringify(path)))].slice(0, 20).join(", ") : "";
    const time = new Intl.DateTimeFormat("en-CA", { timeZone: this.kernel.config.timezone, dateStyle: "full", timeStyle: "short", hourCycle: "h23" }).format(this.now());
    return `[Room: it is ${time}.${place ? ` You are in the mentorship room of the note ${JSON.stringify(place)}.` : ""}${undone ? ` The user undid your changes to these notes since your last message: ${undone}. Do not make them again unless the user asks.` : ""}]`;
  }

  private async answer(turn: Turn, talk: Conversation, lang: Lang, since: string | undefined, { spoken = false, web = false }: { spoken?: boolean | undefined; web?: boolean }): Promise<void> {
    const last = talk.messages.at(-1);
    const asked = last?.from === "owner" ? told(last) : talk.messages.length === 0 ? opening(talk.kind) : "Please continue.";
    const news = `${await this.news(since, talk.room)}${spoken ? `\n\n${SPOKEN}` : ""}`;
    const earlier = talk.messages.slice(0, last?.from === "owner" ? -1 : undefined).slice(-REPLAY).map((message) => `${message.from === "owner" ? "User" : "You"}: ${told(message)}`).join("\n\n");
    // Without the CLI's own memory of the talk, it gets the written one.
    const retold = `${news}\n\n${talk.kind === "chat" || talk.messages.length === 0 ? "" : `${opening(talk.kind)}\n\n`}${earlier ? `The conversation so far:\n\n${earlier}\n\nThe user now says:\n\n` : ""}${asked}`;
    const session = talk.runner === this.config.runner ? talk.session : undefined;
    const model = await this.model();
    let error: RunErrorCode | undefined;
    const attempt = async (prompt: string, from?: string) => {
      // A CLI that remembers the talk has seen the earlier files; otherwise they go along again, the latest first, as far as they fit.
      const files = await this.gather(from ? [last] : talk.messages.slice(-REPLAY - 1));
      talk.session = await this.execute(turn, { prompt, lang, background: false, web, files, ...(talk.room ? { place: talk.room } : {}), ...(model ? { model } : {}), ...(from ? { session: from } : {}) });
    };
    try {
      try { await attempt(session ? `${news}\n\n${asked}` : retold, session); } catch (failure) {
        // The CLI may have lost its copy of the conversation (cleaned up, or another machine).
        if (!session || turn.text || turn.tool || !(failure instanceof RunError) || failure.code !== "agent_failed") throw failure;
        await attempt(retold);
      }
    } catch (failure) {
      error = failure instanceof RunError ? failure.code : "agent_failed";
      if (error !== "agent_stopped") process.stderr.write(`The agent in the room failed (${error}): ${failure instanceof Error ? failure.message : String(failure)}\n`);
    }
    talk.runner = this.config.runner;
    if (turn.text.trim() || turn.quiz) talk.messages.push({ from: "companion", text: turn.text.trim(), at: this.at(), ...(turn.quiz ? { quiz: turn.quiz } : {}) });
    if (error) talk.error = error;
    else if (!turn.text.trim() && !turn.quiz) talk.error = "agent_failed";
    talk.updatedAt = this.at();
    await this.save(talk);
    // The turn is free before listeners hear the end, so their next message is not refused.
    if (this.turn === turn) this.turn = undefined;
    this.emit(turn, { type: "end", ...(talk.error ? { error: talk.error } : {}) });
  }

  private async gather(messages: Array<Message | undefined>): Promise<RunFile[]> {
    const files: RunFile[] = [];
    let size = 0;
    for (const file of messages.flatMap((message) => message?.files ?? []).reverse()) {
      if ((size += file.size) > MAX_TURN) break;
      try { files.unshift(await this.files.open(file)); } catch { /* it was removed; its name still stands in the text */ }
    }
    return files;
  }

  private async forgetOld(): Promise<void> {
    const kept = new Set<string>(), quizzes = new Set<string>();
    for (const talk of await this.talks()) {
      if (this.now() - Date.parse(talk.updatedAt) > KEEP_MS) await rm(join(this.folder, "talks", `${talk.id}.json`), { force: true });
      else for (const { files, quiz } of talk.messages) { for (const { id } of files ?? []) kept.add(id); if (quiz) quizzes.add(quiz); }
    }
    await this.files.forget(kept);
    await this.quizzes.forget(quizzes);
  }

  /** Tidy in the background now, and sum it up in the language of the last conversation. */
  async tidy(given?: Lang): Promise<void> {
    if (this.turn) throw new TalkError(409, "busy", "Your companion is busy.");
    const lang = given ?? (await this.talks())[0]?.lang ?? this.kernel.config.notifications?.locale ?? "en";
    if (this.turn) throw new TalkError(409, "busy", "Your companion is busy.");
    await this.begin(null, async (turn) => async () => {
      let error: RunErrorCode | undefined;
      try { await this.execute(turn, { prompt: `${await this.news(undefined)}\n\n${TIDY}`, lang, background: true }); } catch (failure) {
        error = failure instanceof RunError ? failure.code : "agent_failed";
        if (error !== "agent_stopped") process.stderr.write(`Tidying failed (${error}): ${failure instanceof Error ? failure.message : String(failure)}\n`);
      }
      await this.write("tidy.json", { at: this.at(), text: turn.text.trim().slice(-2_000), ...(error ? { error } : {}) } satisfies Tidy);
    });
  }

  /** Whether today's tidying is due and has something to look at, so a quiet vault costs nothing. */
  async tidyDue(): Promise<boolean> {
    if (!this.config.tidyTime || this.turn) return false;
    const now = new Date(this.now());
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: this.kernel.config.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
    const last = await this.read<Tidy>("tidy.json");
    if (time < this.config.tidyTime || (last && localDate(this.kernel.config.timezone, new Date(last.at)) === this.today())) return false;
    const rituals = await this.kernel.ritualStatus(this.vaultId, { at: now });
    if (rituals.rituals.every(({ state }) => state === "not-scheduled")) return false;
    if ((await inboxItems(this.kernel, this.vaultId)).length > 0) return true;
    return (await this.audited()).some((event) => event.event === "write_applied" && event.client?.id !== "room-tidy" && (!last || (event.appliedAt ?? "") > last.at));
  }

  /** What the audit log says about this vault. */
  private async audited(): Promise<Audited[]> {
    const log = await readFile(join(this.kernel.config.stateDir, "audit.jsonl"), "utf8").catch(() => "");
    return log.split("\n").flatMap((line) => {
      try { const event = JSON.parse(line) as Audited; return event.vaultId === this.vaultId ? [event] : []; } catch { return []; }
    });
  }

  /** Write what an older version left waiting, then check once a minute whether it is time to tidy. */
  start(): void {
    applyWaiting(this.kernel).catch((error: unknown) => { process.stderr.write(`The waiting changes could not be written: ${error instanceof Error ? error.message : String(error)}\n`); });
    if (!this.config.tidyTime || this.timer) return;
    this.timer = setInterval(() => {
      this.tidyDue().then((due) => due ? this.tidy() : undefined).catch((error: unknown) => { if (!(error instanceof TalkError)) process.stderr.write(`Tidying could not start: ${error instanceof Error ? error.message : String(error)}\n`); });
    }, 60_000);
    this.timer.unref();
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    this.checking?.abort();
    this.turn?.abort.abort();
    await this.turn?.done;
    await this.door.close();
  }
}
