import { randomBytes } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";

export type Lang = "en" | "tr";
/** The language of the computer, which decides what the first question is asked in. */
export const systemLang = (locale = process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale): Lang => /^tr/i.test(locale) ? "tr" : "en";

/** The line that puts a folder on the PATH in the shell the person uses. */
export const addToPath = (dir: string, shell = process.env.SHELL ?? "") => shell.endsWith("/fish") ? `fish_add_path "${dir}"` : `echo 'export PATH="${dir}:$PATH"' >> ~/${shell.endsWith("/zsh") ? ".zshrc" : shell.endsWith("/bash") && process.platform !== "darwin" ? ".bashrc" : ".profile"}`;

export const WORDS = {
  en: {
    lang: "Language / Dil: en or tr?", restore: "Do you have a backup to bring back? Type its repository (owner/name), or press Enter to start fresh.",
    url: "Will you reach it from other devices at an https address of your own? Type the address, or press Enter if it is only for this computer.",
    badUrl: "Type an address such as https://mentor.example.com, without a path.",
    agent: (found: string) => `Who should answer in your library: claude, codex, gemini, antigravity, or none?${found ? ` Found here: ${found}.` : ""}`, backup: "Keep a backup in a private GitHub repository? (y/n)",
    vault: "Preparing your library...", key: (where: string) => `The repository does not let this machine in yet. Add this key to it${where} with permission to write (it opens only that repository), then run this again:`, service: "Starting the server, now and whenever this machine starts...", up: "It is running.", down: (log: string) => `The server did not answer. Its messages are in ${log}`,
    noService: "The server was not set to start by itself. Start it with: npm run dev:http",
    open: "Open", password: "Password", kept: (file: string) => `it is in ${file}`, signIn: (command: string) => `So that your companion can answer, sign in once: ${command}`, install: (program: string, command: string) => `${program} is not installed here yet (its desktop app is not enough). Install its command-line program, sign in with "${command}", then run: mentor-agent service install`,
    installAgent: (program: string, command: string) => `${program} is not installed here yet (its desktop app is not enough). Run "${command}", then sign in with the command it shows.`,
    later: "Later:", status: "is everything all right?", update: "get the newest version", backupLater: "keep a private copy of your notes", path: (dir: string) => `The command "mentor-agent" is in ${dir}. To use it anywhere, run this once and open a new terminal:\n  ${addToPath(dir)}`,
    tunnel: "The address must lead to this machine over https. See docs/remote.md for a Cloudflare Tunnel or a reverse proxy.",
    guarded: (folder: string) => `macOS keeps background programs out of ${folder}. Move the folder somewhere else, for example ~/life-mentor, and run this again.`,
    backupOff: (reason: string) => `The backup is not connected yet: ${reason}`, backupOn: "Your notes are backed up."
  },
  tr: {
    lang: "Language / Dil: en or tr?", restore: "Geri yüklenecek bir yedeğin var mı? Reposunu yaz (hesap/repo) ya da sıfırdan başlamak için Enter'a bas.",
    url: "Başka cihazlardan kendi https adresinle mi ulaşacaksın? Adresi yaz ya da yalnızca bu bilgisayar içinse Enter'a bas.",
    badUrl: "https://mentor.example.com gibi, sonunda yol olmayan bir adres yaz.",
    agent: (found: string) => `Kütüphanende sana kim cevap versin: claude, codex, gemini, antigravity ya da none (hiçbiri)?${found ? ` Burada kurulu: ${found}.` : ""}`, backup: "Notların özel bir GitHub reposuna yedeklensin mi? (e/h)",
    vault: "Kütüphanen hazırlanıyor...", key: (where: string) => `Repo bu makineyi henüz içeri almıyor. Bu anahtarı yazma izniyle ona ekle${where} (yalnızca o repoyu açar), sonra bunu yeniden çalıştır:`, service: "Sunucu başlatılıyor; bundan sonra makineyle birlikte açılacak...", up: "Çalışıyor.", down: (log: string) => `Sunucu cevap vermedi. Mesajları burada: ${log}`,
    noService: "Sunucu kendiliğinden başlayacak şekilde kurulmadı. Başlatmak için: npm run dev:http",
    open: "Aç", password: "Parola", kept: (file: string) => `${file} içinde`, signIn: (command: string) => `Yoldaşının cevap verebilmesi için bir kez giriş yap: ${command}`, install: (program: string, command: string) => `${program} burada henüz kurulu değil (masaüstü uygulaması yetmez). Komut satırı programını kur, "${command}" ile giriş yap, sonra şunu çalıştır: mentor-agent service install`,
    installAgent: (program: string, command: string) => `${program} burada henüz kurulu değil (masaüstü uygulaması yetmez). "${command}" komutunu çalıştır, sonra gösterdiği komutla giriş yap.`,
    later: "Sonrası için:", status: "her şey yolunda mı?", update: "en yeni sürümü al", backupLater: "notlarının özel bir kopyasını tut", path: (dir: string) => `"mentor-agent" komutu ${dir} içinde. Her yerden kullanmak için şunu bir kez çalıştır ve yeni bir terminal aç:\n  ${addToPath(dir)}`,
    tunnel: "Bu adres https ile bu makineye gelmeli. Cloudflare Tunnel ya da ters vekil için docs/remote.md dosyasına bak.",
    guarded: (folder: string) => `macOS arka plan programlarını ${folder} klasörüne sokmaz. Klasörü başka yere taşı, örneğin ~/life-mentor, ve yeniden çalıştır.`,
    backupOff: (reason: string) => `Yedek henüz bağlı değil: ${reason}`, backupOn: "Notların yedekleniyor."
  }
} as const;

/** Asks when someone is there to answer; otherwise every question takes its default. */
export function asker(interactive: boolean) {
  const lines = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  return {
    async ask(question: string, fallback: string, valid: (answer: string) => boolean = () => true): Promise<string> {
      if (!lines) return fallback;
      for (;;) {
        const answer = (await lines.question(`\n${question}\n${fallback ? `[${fallback}] ` : ""}> `)).trim() || fallback;
        if (valid(answer)) return answer;
      }
    },
    close() { lines?.close(); }
  };
}

export const publicOrigin = (value: string): string | null => {
  const url = URL.parse(value);
  return url?.protocol === "https:" && url.pathname === "/" && !url.search && !url.username ? url.origin : null;
};

/** Add what is missing to the .env beside the config. Values already there are kept. Returns the owner's password. */
export async function writeSecrets(file: string, options: { url?: string; port?: string }): Promise<{ secret: string; made: boolean }> {
  const text = await readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return ""; throw error; });
  const have = parseEnv(text), random = () => randomBytes(24).toString("base64url");
  const add: Record<string, string> = {};
  if (!have.LIFE_MENTOR_API_TOKEN) add.LIFE_MENTOR_API_TOKEN = random();
  if (options.url && !have.LIFE_MENTOR_PUBLIC_URL) {
    add.LIFE_MENTOR_PUBLIC_URL = options.url;
    if (!have.LIFE_MENTOR_OWNER_SECRET) add.LIFE_MENTOR_OWNER_SECRET = random();
  }
  if (options.port && !have.LIFE_MENTOR_PORT) add.LIFE_MENTOR_PORT = options.port;
  const lines = Object.entries(add).map(([key, value]) => `${key}=${value}\n`).join("");
  if (lines) await writeFile(file, `${text}${text && !text.endsWith("\n") ? "\n" : ""}${lines}`, { encoding: "utf8", mode: 0o600 });
  await chmod(file, 0o600).catch(() => undefined);
  const key = (have.LIFE_MENTOR_PUBLIC_URL ?? add.LIFE_MENTOR_PUBLIC_URL) ? "LIFE_MENTOR_OWNER_SECRET" : "LIFE_MENTOR_API_TOKEN";
  return { secret: (add[key] ?? have[key])!, made: key in add };
}

/** A `mentor-agent` command for this install. One from before the rename, `life-mentor`, stays as it is and runs the same program. Returns the folder when it is not on the PATH, or null when all is well. */
export async function writeCommand(node: string, cli: string, config: string): Promise<string | null> {
  if (process.platform === "win32") return null;
  const folder = join(homedir(), ".local", "bin"), file = join(folder, "mentor-agent"), quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  const before = await readFile(file, "utf8").catch(() => null);
  if (before !== null && !before.includes("# Mentor Agent")) return null;
  await mkdir(folder, { recursive: true });
  await writeFile(file, `#!/bin/sh\n# Mentor Agent\nif [ -z "$LIFE_MENTOR_CONFIG" ]; then LIFE_MENTOR_CONFIG=${quote(config)}; export LIFE_MENTOR_CONFIG; fi\nexec ${quote(node)} ${quote(cli)} "$@"\n`, "utf8");
  await chmod(file, 0o755);
  return (process.env.PATH ?? "").split(delimiter).includes(folder) ? null : folder;
}
