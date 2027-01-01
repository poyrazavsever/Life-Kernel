import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import type { SpeechConfig } from "@life-mentor/core";

/** 16,000 samples of two bytes in a second; the longest piece is 30 seconds, as much as the model takes at once. */
export const MAX_SOUND = 30 * 32_000;
const IDLE_MS = 15 * 60_000, PIECE_MS = 90_000, MOST_WAITING = 8;
const SCRIPT = fileURLToPath(new URL("../ear.py", import.meta.url));

export class EarError extends Error {
  constructor(readonly code: "ear_failed" | "ear_busy", message: string) { super(message); }
}
/** Names that are said with English letters or as they sound, in the way they are written. */
const SPELLINGS: Array<[RegExp, string]> = [
  [/(?<![\p{L}\p{N}])(?:c|si|see)[\s-]?(?:sharp|şarp)(?![\p{L}\p{N}])/giu, "C#"],
  [/(?<![\p{L}\p{N}])f[\s-]?sharp(?![\p{L}\p{N}])/giu, "F#"],
  [/(?<![\p{L}\p{N}])(?:c|si)[\s-]?(?:plus plus|artı artı)(?![\p{L}\p{N}])/giu, "C++"],
  [/(?<![\p{L}\p{N}])(?:asp\s?\.?\s?net|asp dot net)(?![\p{L}\p{N}])/giu, "ASP.NET"],
  [/(?<![\p{L}\p{N}.])(?:dot|dat)\s?net(?![\p{L}\p{N}])/giu, ".NET"],
  [/(?<![\p{L}\p{N}])(?:link\s?q|linq|link[yu]?u)(?![\p{L}\p{N}])/giu, "LINQ"],
  [/(?<![\p{L}\p{N}])(?:async|eysink)\s(?:await|aveyt|a wait)(?![\p{L}\p{N}])/giu, "async await"]
];
export const spell = (text: string): string => once(SPELLINGS.reduce((said, [heard, written]) => said.replace(heard, written), text));

/** The model sometimes writes a sentence down twice. Short ones may be meant ("No. No."), so only longer ones go. */
const once = (text: string): string => text.split(/(?<=[.!?…])\s+/).filter((sentence, at, all) => sentence !== all[at - 1] || sentence.split(/\s+/).length < 4).join(" ");

interface Waiting { resolve: (text: string) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }

/**
 * Writes down what the owner says, on this computer. The sound is never stored and goes nowhere else. The program behind
 * it takes about 1.5 GB of memory, so it starts when somebody speaks and ends after a quarter of an hour of silence.
 */
export class Ear {
  private child: ChildProcess | undefined;
  private idle: NodeJS.Timeout | undefined;
  private next = 0;
  private readonly waiting = new Map<number, Waiting>();

  constructor(private readonly config: SpeechConfig) {}

  protected command(): [string, string[]] {
    return [this.config.python, ["-I", "-X", "utf8", SCRIPT, this.config.model, String(this.config.threads ?? Math.min(8, availableParallelism()))]];
  }

  /** Whether the program and the model are still where the config says. */
  ready(): boolean { return existsSync(this.config.model) && existsSync(this.config.python); }

  /** Start early: the owner pressed the microphone and will need it in a few seconds. */
  wake(): void { this.start(); }

  async hear(sound: Buffer, lang: "en" | "tr", prompt: string): Promise<string> {
    if (this.waiting.size >= MOST_WAITING) throw new EarError("ear_busy", "Too much is waiting to be written down.");
    const child = this.start(), id = this.next += 1;
    return new Promise((resolve, reject) => {
      // One that hangs would hold up every sentence after it.
      const timer = setTimeout(() => this.stop("The recognizer took too long."), PIECE_MS);
      this.waiting.set(id, { resolve, reject, timer });
      child.stdin!.write(`${JSON.stringify({ id, lang, prompt, bytes: sound.length })}\n`);
      child.stdin!.write(sound);
    });
  }

  private start(): ChildProcess {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.stop("The recognizer went to sleep."), IDLE_MS);
    this.idle.unref();
    if (this.child) return this.child;
    const passed = Object.fromEntries(["PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "SystemRoot", "TEMP", "TMP", "TMPDIR", "LANG"].flatMap((name) => process.env[name] === undefined ? [] : [[name, process.env[name]]]));
    const child = spawn(...this.command(), { stdio: ["pipe", "pipe", "pipe"], windowsHide: true, env: { ...passed, HF_HUB_OFFLINE: "1" } });
    this.child = child;
    let errors = "";
    child.stderr!.setEncoding("utf8").on("data", (chunk: string) => { errors = `${errors}${chunk}`.slice(-2_000); });
    child.stdin!.on("error", () => undefined);
    createInterface({ input: child.stdout! }).on("line", (line) => {
      let said: { id?: number; text?: string; error?: string };
      try { said = JSON.parse(line) as typeof said; } catch { return; }
      const asked = said.id === undefined ? undefined : this.waiting.get(said.id);
      if (!asked) return;
      this.waiting.delete(said.id!);
      clearTimeout(asked.timer);
      if (typeof said.text === "string") asked.resolve(spell(said.text)); else asked.reject(new EarError("ear_failed", said.error ?? "The recognizer failed."));
    });
    const gone = (why: string) => { if (this.child === child) { this.child = undefined; this.fail(why); } };
    child.on("error", () => gone("The recognizer could not start."));
    child.on("close", () => {
      if (this.child === child) process.stderr.write(`The speech recognizer stopped: ${errors.trim().split("\n").at(-1) || "no reason given"}\n`);
      gone("The recognizer stopped.");
    });
    return child;
  }

  private fail(why: string): void {
    for (const { reject, timer } of this.waiting.values()) { clearTimeout(timer); reject(new EarError("ear_failed", why)); }
    this.waiting.clear();
  }
  private stop(why: string): void {
    const { child } = this;
    this.child = undefined;
    clearTimeout(this.idle);
    child?.kill();
    this.fail(why);
  }
  close(): void { this.stop("The server is closing."); }
}
