import { randomUUID } from "node:crypto";
import { HOMEWORK_LIMITS, homeworkCommand, LinkError, plainName, withoutSecrets, type HomeworkResult, type HomeworkTask } from "@life-mentor/core";
import { z } from "zod";

/*
 * Homework folders that are open right now. A connected computer keeps asking whether there is something to do; the
 * server never reaches out to it, and can only ask for the list of files, for files on that list, and for a command
 * that computer allows itself. Nothing here is written to disk: closing the program there closes the folder.
 */

interface Device { id: string; name: string; vaultId: string }
type Ask = { kind: "list" } | { kind: "read"; paths: string[] } | { kind: "run"; command: string };
interface Waiting { task: HomeworkTask; done: (result: HomeworkResult) => void; given: boolean }
interface Desk { id: string; name: string; device: Device; commands: string[]; seenAt: number; tasks: Waiting[]; wake?: (() => void) | undefined }
export interface DeskView { id: string; name: string; device: string; commands: string[] }

const HOLD_MS = 12_000, GONE_MS = 30_000, MAX_DESKS = 10;
const ANSWER_MS = { list: 20_000, read: 20_000, run: (HOMEWORK_LIMITS.seconds + 20) * 1000 };
const path = z.string().min(1).max(400);
const ResultSchema = z.union([
  z.strictObject({ files: z.array(z.strictObject({ path, size: z.number().int().min(0) })).max(HOMEWORK_LIMITS.files), more: z.boolean() }),
  z.strictObject({ texts: z.array(z.strictObject({ path, text: z.string().max(2 * HOMEWORK_LIMITS.file), cut: z.boolean() })).max(20), missing: z.array(z.string().max(400)).max(20) }),
  z.strictObject({ code: z.number().int().nullable(), output: z.string().max(2 * HOMEWORK_LIMITS.output), seconds: z.number().int().min(0), stopped: z.boolean() }),
  z.strictObject({ refused: z.string().max(400) })
]);

export class Desks {
  private readonly desks = new Map<string, Desk>();
  constructor(private readonly now: () => number = Date.now, private readonly holdMs = HOLD_MS) {}

  /** A computer opens a folder. Opening the same one again takes the place of the old. */
  open(device: Device, input: unknown): { desk: string } {
    const parsed = z.object({ name: z.string().max(200), commands: z.array(z.string().max(200)).max(HOMEWORK_LIMITS.commands) }).safeParse(input);
    const name = parsed.success ? plainName(parsed.data.name) : "";
    if (!parsed.success || !name) throw new LinkError(400, "Give the folder a name.");
    const mine = [...this.desks.values()].filter((desk) => desk.device.id === device.id);
    for (const desk of mine) if (desk.name === name || !this.here(desk)) this.end(desk);
    if ([...this.desks.values()].filter((desk) => desk.device.id === device.id).length >= MAX_DESKS) throw new LinkError(409, "Too many folders are open on this computer.");
    const desk: Desk = { id: randomUUID(), name, device, commands: parsed.data.commands.map(homeworkCommand).filter(Boolean), seenAt: this.now(), tasks: [] };
    this.desks.set(desk.id, desk);
    return { desk: desk.id };
  }

  /** The next thing to do, or nothing after a while; then the computer asks again. */
  async next(device: Device, id: unknown): Promise<{ task: HomeworkTask | null }> {
    const desk = this.own(device, id), waiting = () => desk.tasks.find(({ given }) => !given);
    if (!waiting()) await new Promise<void>((resolve) => { const timer = setTimeout(resolve, this.holdMs); desk.wake?.(); desk.wake = () => { clearTimeout(timer); resolve(); }; });
    desk.seenAt = this.now();
    const found = waiting();
    if (found) found.given = true;
    return { task: found?.task ?? null };
  }

  answer(device: Device, id: unknown, task: unknown, input: unknown): { ok: true } {
    const desk = this.own(device, id), waiting = desk.tasks.find((candidate) => candidate.task.id === task && candidate.given), parsed = ResultSchema.safeParse(input);
    if (!parsed.success) throw new LinkError(400, "The answer was not in the expected form.");
    waiting?.done(parsed.data);
    return { ok: true };
  }

  close(device: Device, id: unknown): { ok: true } { this.end(this.own(device, id)); return { ok: true }; }

  list(vaultId: string): DeskView[] {
    return [...this.desks.values()].filter((desk) => desk.device.vaultId === vaultId && this.here(desk)).map(({ id, name, device, commands }) => ({ id, name, device: device.name, commands }));
  }

  /** Ask an open folder. What comes back is cleaned again here: the program on the other side may be an older one. */
  async ask(vaultId: string, id: string, ask: Ask, signal?: AbortSignal): Promise<HomeworkResult> {
    const desk = this.desks.get(id);
    if (!desk || desk.device.vaultId !== vaultId || !this.here(desk)) throw new Error("This folder is not open any more. Ask the user to start the homework command again.");
    if (ask.kind === "run" && !desk.commands.includes(ask.command)) throw new Error(`Not allowed there. Allowed: ${desk.commands.join(", ") || "nothing"}.`);
    signal?.throwIfAborted();
    return new Promise<HomeworkResult>((resolve, reject) => {
      const waiting: Waiting = { task: { id: randomUUID(), ...ask }, given: false, done: (result) => {
        settle();
        if ("refused" in result) return reject(new Error(result.refused));
        resolve("texts" in result ? { ...result, texts: result.texts.map((file) => ({ ...file, text: withoutSecrets(file.text) })) } : "output" in result ? { ...result, output: withoutSecrets(result.output) } : result);
      } };
      const fail = (message: string) => { settle(); reject(new Error(message)); };
      const aborted = () => fail("Stopped."), timer = setTimeout(() => fail("The computer did not answer in time."), ANSWER_MS[ask.kind]);
      const settle = () => { clearTimeout(timer); signal?.removeEventListener("abort", aborted); desk.seenAt = this.now(); desk.tasks = desk.tasks.filter((other) => other !== waiting); };
      signal?.addEventListener("abort", aborted);
      desk.tasks.push(waiting);
      desk.wake?.();
    });
  }

  /** A computer that is running a command does not ask meanwhile, but it is there. */
  private here(desk: Desk): boolean { return this.now() - desk.seenAt < GONE_MS || desk.tasks.some(({ given }) => given); }
  private own(device: Device, id: unknown): Desk {
    const desk = typeof id === "string" ? this.desks.get(id) : undefined;
    if (!desk || desk.device.id !== device.id) throw new LinkError(404, "This folder is not open.");
    desk.seenAt = this.now();
    return desk;
  }
  private end(desk: Desk): void {
    this.desks.delete(desk.id);
    desk.wake?.();
    for (const { done } of [...desk.tasks]) done({ refused: "The folder was closed." });
  }
}
