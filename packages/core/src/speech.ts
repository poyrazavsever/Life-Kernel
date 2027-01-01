import { execFile } from "node:child_process";
import { mkdir, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { z } from "zod";
import { replaceFile } from "./files.js";

/** Speech recognition on the owner's own server; absent means the browser writes down what is said. */
export const SpeechSchema = z.strictObject({
  /** The Python that has faster-whisper. */
  python: z.string().min(1),
  /** The folder with the model. */
  model: z.string().min(1),
  /** Processor cores it may use; absent means all, up to eight. */
  threads: z.number().int().min(1).max(64).optional()
});
export type SpeechConfig = z.infer<typeof SpeechSchema>;

/** Whisper large-v3-turbo for CTranslate2, at a fixed state, so an install never fetches something else one day. */
export const SPEECH_MODEL = { repo: "deepdml/faster-whisper-large-v3-turbo-ct2", revision: "4df90f75321148c3a29a9e2351b7ddf8f5b115a8", files: ["config.json", "model.bin", "preprocessor_config.json", "tokenizer.json", "vocabulary.json"] };
const PACKAGE = "faster-whisper==1.2.1";

const run = (command: string, args: string[], minutes: number) => new Promise<{ ok: boolean; out: string }>((done) => {
  execFile(command, args, { timeout: minutes * 60_000, windowsHide: true, maxBuffer: 20_000_000, env: { ...process.env, HF_HUB_DISABLE_TELEMETRY: "1", PIP_DISABLE_PIP_VERSION_CHECK: "1" } }, (error, stdout, stderr) => done({ ok: !error, out: `${stdout}\n${stderr}`.trim() }));
});
const last = (out: string) => out.split("\n").slice(-4).join("\n");

/** Keep the setting in the config file, or take it out with null. */
export async function setSpeech(configPath: string, speech: SpeechConfig | null): Promise<void> {
  const path = resolve(configPath), config = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
  if (speech) config.speech = SpeechSchema.parse(speech); else delete config.speech;
  await replaceFile(path, `${JSON.stringify(config, null, 2)}\n`);
}

/** Put the recognizer and its model (about 1.6 GB) into the state folder. Run again, it goes on where it stopped. */
export async function installSpeech(stateDir: string, given: string | undefined, say: (line: string) => void): Promise<SpeechConfig> {
  const folder = join(stateDir, "speech"), venv = join(folder, "venv"), model = join(folder, "model");
  const python = join(venv, ...(process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]));
  await mkdir(folder, { recursive: true, mode: 0o700 });
  if (!(await run(python, ["-m", "pip", "--version"], 1)).ok) {
    const found = given ?? (process.platform === "win32" ? "python" : "python3");
    say("Preparing Python");
    await rm(venv, { recursive: true, force: true });
    const made = await run(found, ["-m", "venv", venv], 3);
    if (!made.ok) throw new Error(`${found} could not prepare a folder for the recognizer. It needs Python 3.10 or newer with venv; on Debian and Ubuntu: sudo apt install python3-venv. Another Python: --python <path>.\n${last(made.out)}`);
  }
  say("Installing the recognizer");
  const installed = await run(python, ["-m", "pip", "install", "--quiet", PACKAGE], 15);
  if (!installed.ok) throw new Error(`The recognizer could not be installed.\n${last(installed.out)}`);
  say("Fetching the model, 1.6 GB");
  const fetched = await run(python, ["-I", "-c", "import json, sys; from huggingface_hub import snapshot_download; m = json.loads(sys.argv[1]); snapshot_download(m['repo'], revision=m['revision'], allow_patterns=m['files'], local_dir=sys.argv[2])", JSON.stringify(SPEECH_MODEL), model], 60);
  if (!fetched.ok) throw new Error(`The model could not be fetched. Run the command again to go on.\n${last(fetched.out)}`);
  return { python, model };
}

/** Programming words as they are said in English or Turkish. The recognizer is given them, so it writes them as they are written. */
export const SOFTWARE_TERMS = ["C#", ".NET", "ASP.NET Core", "Entity Framework", "LINQ", "async await", "dependency injection", "JavaScript", "TypeScript", "React", "Node.js", "Python", "PostgreSQL", "SQL", "JOIN", "index", "query", "API", "JSON", "Docker", "GitHub", "commit", "push", "pull request", "Visual Studio Code"];
