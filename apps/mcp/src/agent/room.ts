import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { COMPANION_NOTE, inboxItems, localDate, PendingWrites, readCompanion, readFrontmatter, replaceFile, RUNNER_NAMES, WriteRequestSchema, type AgentConfig, type LifeMentor, type WriteContext } from "@life-mentor/core";
import type { RoomAccess } from "../server.js";
import { RunDoor } from "./door.js";
import { Attachments, MAX_FILES, MAX_TURN, type Attachment, type RunFile } from "./files.js";
import { opening, SPOKEN, systemPrompt, TIDY, type Lang, type Talk } from "./prompt.js";
import { createRunner, RunError, type RunAgent, type RunErrorCode } from "./runner.js";

export interface Message { from: "owner" | "companion"; text: string; at: string; requestId?: string; files?: Attachment[] }
interface Conversation {
  id: string;
  kind: Talk;
  runner: string;
  lang?: Lang;
  /** The CLI's own conversation, so it remembers what it read. */
  session?: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
  /** Why the last answer is missing. */
  error?: RunErrorCode;
}
export type TalkEvent = { type: "text"; text: string; replace?: boolean } | { type: "tool"; tool: string } | { type: "end"; error?: RunErrorCode };
interface Turn { id: string | null; text: string; tool: string; abort: AbortController; done: Promise<void>; listeners: Set<(event: TalkEvent) => void> }
interface Usage { date: string; turns: number }
interface Tidy { at: string; text: string; error?: RunErrorCode }

export class TalkError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}

const TURN_MS = 10 * 60_000;
/** A meeting or a chat left this long starts afresh; the interview is always picked up again. */
const FRESH_MS = 12 * 60 * 60_000;
const KEEP_MS = 30 * 24 * 60 * 60_000;
const REPLAY = 40;
/** What a background run may change by itself. Everything else it proposes waits for the owner. */
const TIDIES = new Set(["inbox", "plan", "state"]);
/** A message in words, with the names of the files that came with it. */
const told = ({ text, files }: Message) => files?.length ? `${text}${text ? "\n\n" : ""}[Sent with this message: ${files.map(({ name }) => JSON.stringify(name)).join(", ")}]` : text;
/** Lines that only link to other notes, like "Area: [[areas/Health|Health]]". A background run may add them to notes that need no approval. */
const onlyLinks = (body: string) => body.trim() !== "" && body.trim().split("\n").every((line) => !line.trim() || /^\s*(?:[-*] )?(?:[^[\]]{1,40}[·:] ?)?\[\[[^[\]]{1,200}\]\]\.?\s*$/.test(line));

/**
 * The agent in the library room: conversations, meetings, and tidying, answered by the provider the owner chose. One turn
 * runs at a time. The turn belongs to the server, so closing the page does not cut an answer off.
 */
export class RoomAgent {
  readonly pending: PendingWrites;
  readonly config: AgentConfig;
  readonly files: Attachments;
  private readonly folder: string;
  private readonly door = new RunDoor();
  private readonly run: RunAgent;
  private readonly now: () => number;
  private turn?: Turn;
  private timer?: NodeJS.Timeout;

  constructor(private readonly kernel: LifeMentor, readonly vaultId: string, options: { run?: RunAgent; now?: () => number } = {}) {
    if (!kernel.config.agent) throw new Error("No agent is configured.");
    this.config = kernel.config.agent;
    const known = new Set(kernel.config.vaults.map((vault) => vault.id));
    const unknown = this.config.vaults?.find((id) => !known.has(id));
    if (unknown) throw new Error(`agent.vaults names an unknown vault: ${unknown}.`);
    this.now = options.now ?? Date.now;
    this.pending = new PendingWrites(kernel, () => new Date(this.now()));
    this.run = options.run ?? createRunner(this.config);
    this.folder = join(kernel.config.stateDir, "agent");
    this.files = new Attachments(join(this.folder, "files"), this.now);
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

  /** The conversations of the last weeks, latest first, each called by what the owner said first. */
  async list() {
    return (await this.talks()).slice(0, 100).map(({ id, kind, updatedAt, messages }) => {
      const first = messages.find(({ from }) => from === "owner");
      return { id, kind, updatedAt, title: (first?.text || first?.files?.[0]?.name || "").replace(/\s+/g, " ").slice(0, 80) };
    });
  }

  /** The conversation a kind of talk continues, if there is one to continue, or the one the owner picked. */
  private async current(kind: Talk, id?: string): Promise<Conversation | undefined> {
    const talks = await this.talks();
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
    const [usage, waiting, tidy] = await Promise.all([this.usage(), this.pending.count(this.vaultId), this.read<Tidy>("tidy.json")]);
    return { name: RUNNER_NAMES[this.config.runner], used: usage.turns, limit: this.config.dailyTurns, busy: Boolean(this.turn?.id), tidying: Boolean(this.turn && !this.turn.id), waiting, tidy, web: this.config.web !== false };
  }

  async show(kind: Talk, id?: string) {
    const talk = await this.current(kind, id);
    const mine = talk && this.turn?.id === talk.id ? this.turn : undefined;
    return {
      kind, ...(talk ? { id: talk.id } : {}), messages: (talk?.messages ?? []).map(({ from, text, at, files }) => ({ from, text, at, ...(files ? { files } : {}) })),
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

  /** Take the owner's message, or start or retry a talk without one, and begin the answer. Returns the conversation's ID. */
  async say(kind: Talk, lang: Lang, input: { requestId: string; text?: string; fresh?: boolean; spoken?: boolean; id?: string; files?: string[]; web?: boolean }): Promise<string> {
    let talk = input.fresh ? undefined : await this.current(kind, input.id);
    if (talk?.messages.some((message) => message.requestId === input.requestId)) return talk.id;
    const files = await Promise.all((input.files ?? []).slice(0, MAX_FILES).map((id) => this.files.find(id)));
    if (files.reduce((sum, { size }) => sum + size, 0) > MAX_TURN) throw new TalkError(413, "file_too_large", "The files are too large together.");
    if (this.turn?.id) throw new TalkError(409, "busy", "Your companion is still answering.");
    if (this.turn) { this.turn.abort.abort(); await this.turn.done; }
    // Someone else may have got here first while the tidying was stopping.
    if (this.turn) throw new TalkError(409, "busy", "Your companion is still answering.");
    const at = this.at();
    talk ??= { id: randomUUID(), kind, runner: this.config.runner, createdAt: at, updatedAt: at, messages: [] };
    const since = talk.messages.filter(({ from }) => from === "companion").at(-1)?.at;
    const chosen = talk;
    await this.begin(talk.id, async (turn) => {
      if (input.text || files.length) chosen.messages.push({ from: "owner", text: input.text ?? "", at, requestId: input.requestId, ...(files.length ? { files } : {}) });
      delete chosen.error;
      chosen.updatedAt = at;
      chosen.lang = lang;
      await this.save(chosen);
      await this.forgetOld();
      return () => this.answer(turn, chosen, lang, since, { spoken: input.spoken, web: this.config.web !== false && input.web !== false });
    });
    return chosen.id;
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

  /** The only way this agent writes. Review routes wait for the owner; a background run applies even less by itself. */
  private access(background: boolean): { kernel: LifeMentor; room: RoomAccess } {
    const vaults = this.config.vaults ?? [this.vaultId];
    const kernel = this.kernel.restrictTo({ read: vaults, write: vaults });
    const context: WriteContext = { client: { id: background ? "room-tidy" : "room-agent", name: RUNNER_NAMES[this.config.runner] } };
    const mayTouch: RoomAccess["mayTouch"] = async ({ vaultId, targetPath }) => { if (targetPath) await kernel.readNote(vaultId, targetPath, false); };
    return { kernel, room: { mayTouch, write: async (input) => {
      const { approved: _claimed, ...request } = WriteRequestSchema.parse(input);
      await mayTouch(request);
      const route = kernel.config.vaults.find((vault) => vault.id === request.vaultId)?.routes[request.route];
      if (route && (route.policy === "review" || (background && !TIDIES.has(request.route) && !TIDIES.has(route.type) && !(request.operation === "append" && onlyLinks(request.body ?? ""))))) {
        await kernel.previewWrite(request);
        const { path } = await this.pending.propose(request, context);
        return { waiting: true, applied: false, path, message: "Not applied. It is on the user's waiting list, and only the user can accept it there. Do not send it again." };
      }
      return kernel.applyWrite(request, context);
    } } };
  }

  private async execute(turn: Turn, options: { prompt: string; lang: Lang; background: boolean; session?: string; web?: boolean; files?: RunFile[] }): Promise<string | undefined> {
    const { kernel, room } = this.access(options.background);
    const cwd = join(this.folder, "empty");
    await mkdir(cwd, { recursive: true, mode: 0o700 });
    const run = await this.door.open(kernel, room);
    try {
      const { session } = await this.run({
        prompt: options.prompt, system: systemPrompt({ companion: await this.companion(), vaultId: this.vaultId, lang: options.lang, background: options.background, web: options.web }),
        ...(options.files?.length ? { files: options.files } : {}), ...(options.web ? { web: true } : {}),
        ...(options.session ? { session: options.session } : {}), mcpUrl: run.url, mcpToken: run.token, cwd, signal: turn.abort.signal, timeoutMs: TURN_MS,
        onText: (text, replace) => { turn.text = replace ? text : turn.text + text; turn.tool = ""; this.emit(turn, { type: "text", text, ...(replace ? { replace } : {}) }); },
        onTool: (tool) => { turn.tool = tool; this.emit(turn, { type: "tool", tool }); }
      });
      return session;
    } finally { run.close(); }
  }

  /** What the server itself tells the agent about the room before each message. */
  private async news(since: string | undefined): Promise<string> {
    const [waiting, decided] = await Promise.all([this.pending.count(this.vaultId), since ? this.pending.decidedSince(since) : []]);
    const names = (approved: boolean) => decided.filter((item) => item.approved === approved).map(({ path }) => JSON.stringify(path)).slice(0, 20).join(", ");
    return [
      `[Room: it is ${new Intl.DateTimeFormat("en-CA", { timeZone: this.kernel.config.timezone, dateStyle: "full", timeStyle: "short", hourCycle: "h23" }).format(this.now())}. Changes waiting for the user's approval: ${waiting}.`,
      ...(names(true) ? [`Accepted since your last message: ${names(true)}.`] : []), ...(names(false) ? [`Declined since your last message: ${names(false)}. Do not propose these again unless the user asks.`] : [])
    ].join(" ") + "]";
  }

  private async answer(turn: Turn, talk: Conversation, lang: Lang, since: string | undefined, { spoken = false, web = false }: { spoken?: boolean | undefined; web?: boolean }): Promise<void> {
    const last = talk.messages.at(-1);
    const asked = last?.from === "owner" ? told(last) : talk.messages.length === 0 ? opening(talk.kind) : "Please continue.";
    const news = `${await this.news(since)}${spoken ? `\n\n${SPOKEN}` : ""}`;
    const earlier = talk.messages.slice(0, last?.from === "owner" ? -1 : undefined).slice(-REPLAY).map((message) => `${message.from === "owner" ? "User" : "You"}: ${told(message)}`).join("\n\n");
    // Without the CLI's own memory of the talk, it gets the written one.
    const retold = `${news}\n\n${talk.kind === "chat" || talk.messages.length === 0 ? "" : `${opening(talk.kind)}\n\n`}${earlier ? `The conversation so far:\n\n${earlier}\n\nThe user now says:\n\n` : ""}${asked}`;
    const session = talk.runner === this.config.runner ? talk.session : undefined;
    let error: RunErrorCode | undefined;
    const attempt = async (prompt: string, from?: string) => {
      // A CLI that remembers the talk has seen the earlier files; otherwise they go along again, the latest first, as far as they fit.
      const files = await this.gather(from ? [last] : talk.messages.slice(-REPLAY - 1));
      talk.session = await this.execute(turn, { prompt, lang, background: false, web, files, ...(from ? { session: from } : {}) });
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
    if (turn.text.trim()) talk.messages.push({ from: "companion", text: turn.text.trim(), at: this.at() });
    if (error) talk.error = error;
    else if (!turn.text.trim()) talk.error = "agent_failed";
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
    const kept = new Set<string>();
    for (const talk of await this.talks()) {
      if (this.now() - Date.parse(talk.updatedAt) > KEEP_MS) await rm(join(this.folder, "talks", `${talk.id}.json`), { force: true });
      else for (const { files } of talk.messages) for (const { id } of files ?? []) kept.add(id);
    }
    await this.files.forget(kept);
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
    const log = await readFile(join(this.kernel.config.stateDir, "audit.jsonl"), "utf8").catch(() => "");
    return log.split("\n").some((line) => {
      try {
        const event = JSON.parse(line) as { event?: string; appliedAt?: string; vaultId?: string; client?: { id?: string } };
        return event.event === "write_applied" && event.vaultId === this.vaultId && event.client?.id !== "room-tidy" && (!last || (event.appliedAt ?? "") > last.at);
      } catch { return false; }
    });
  }

  /** Check once a minute whether it is time to tidy. */
  start(): void {
    if (!this.config.tidyTime || this.timer) return;
    this.timer = setInterval(() => {
      this.tidyDue().then((due) => due ? this.tidy() : undefined).catch((error: unknown) => { if (!(error instanceof TalkError)) process.stderr.write(`Tidying could not start: ${error instanceof Error ? error.message : String(error)}\n`); });
    }, 60_000);
    this.timer.unref();
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    this.turn?.abort.abort();
    await this.turn?.done;
    await this.door.close();
  }
}
