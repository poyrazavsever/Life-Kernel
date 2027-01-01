import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { Backups, checkAgent, replaceFile, defaultConfigPath, LifeMentor, loadConfig, loadEnvBeside, pollTelegram, setAgent, tick } from "@life-mentor/core";
import { RoomAgent } from "./agent/room.js";
import { createHttpApp } from "./app.js";
import { Ear } from "./ear.js";
import { validatePublicUrl } from "./oauth.js";
import { companionVault } from "./web.js";

const configPath = defaultConfigPath(process.cwd());
await loadEnvBeside(configPath);
const host = process.env.LIFE_MENTOR_HOST ?? "127.0.0.1";
const port = Number(process.env.LIFE_MENTOR_PORT ?? "8787");
const origins = new Set((process.env.LIFE_MENTOR_ALLOWED_ORIGINS ?? "").split(",").map((v) => v.trim()).filter(Boolean));
const kernel = new LifeMentor(await loadConfig(configPath));

const publicUrl = process.env.LIFE_MENTOR_PUBLIC_URL;
const ownerSecret = process.env.LIFE_MENTOR_OWNER_SECRET;
if (Boolean(publicUrl) !== Boolean(ownerSecret)) throw new Error("Set both LIFE_MENTOR_PUBLIC_URL and LIFE_MENTOR_OWNER_SECRET to enable OAuth, or neither.");

let agent: RoomAgent | undefined;
/** Let the configured agent into the room. */
function enter(): RoomAgent {
  const here = agent = new RoomAgent(kernel, companionVault(kernel).vault.id);
  here.start();
  // Do not leave an answer running, and paid for, after the server is gone.
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => { void here.close().finally(() => process.exit(0)); });
  return here;
}
if (kernel.config.agent) {
  const { config } = enter();
  void checkAgent(config).then(({ installed, signedIn }) => {
    if (!installed) process.stderr.write(`The agent in the room cannot answer: ${config.command ?? config.runner} was not found. Install it, or set agent.command in the config.\n`);
    else if (!signedIn) process.stderr.write(`The agent in the room cannot answer: sign in to ${config.command ?? config.runner} as the user that runs this server.\n`);
  });
}

const ear = kernel.config.speech ? new Ear(kernel.config.speech) : undefined;
if (ear && !ear.ready()) process.stderr.write("Speech recognition is set up but its files are gone. Run: mentor-agent speech install\n");
// The recognizer ends when its input closes, so it never outlives the server.
const app = createHttpApp(kernel, {
  ...(agent ? { agent } : {}),
  ...(ear ? { ear } : {}),
  chooseAgent: async (runner) => {
    companionVault(kernel);
    const chosen = await setAgent(configPath, runner);
    if (chosen) kernel.config.agent = chosen;
    return enter();
  },
  token: process.env.LIFE_MENTOR_API_TOKEN || undefined,
  origins,
  host,
  oauth: publicUrl && ownerSecret ? { publicUrl: validatePublicUrl(publicUrl), ownerSecret, stateDir: kernel.config.stateDir } : undefined,
  calendarToken: process.env.LIFE_MENTOR_CALENDAR_TOKEN || undefined,
  captureToken: process.env.LIFE_MENTOR_CAPTURE_TOKEN || undefined
});

// In remote and Docker mode the server checks rituals itself; locally, `mentor-agent schedule install` does.
if (process.env.LIFE_MENTOR_SCHEDULER === "on") {
  const minutes = Number(process.env.LIFE_MENTOR_TICK_MINUTES ?? "5");
  if (!(minutes >= 1 && minutes <= 60)) throw new Error("LIFE_MENTOR_TICK_MINUTES must be between 1 and 60.");
  const check = () => tick(kernel).then((result) => {
    for (const nudge of result.sent) for (const channel of nudge.channels) if (!channel.ok) process.stderr.write(`Reminder ${nudge.ritual} on ${channel.type} failed: ${channel.error}\n`);
  }, (error: unknown) => process.stderr.write(`Reminder check failed: ${error instanceof Error ? error.message : String(error)}\n`));
  void check();
  setInterval(check, minutes * 60_000).unref();

  // Telegram replies arrive by long polling, so button presses and captures are handled within seconds.
  if (kernel.config.notifications?.channels.some((channel) => channel.type === "telegram")) {
    const listen = async (): Promise<void> => {
      for (;;) {
        try { await pollTelegram(kernel, { timeoutSeconds: 25 }); } catch (error: unknown) {
          process.stderr.write(`Telegram poll failed: ${error instanceof Error ? error.message : String(error)}\n`);
          await new Promise((resolve) => setTimeout(resolve, 30_000));
        }
      }
    };
    void listen();
  }
}
// Vaults with a backup are committed and pushed every few minutes.
new Backups(kernel).start((message) => process.stderr.write(`Backup failed: ${message}\n`));

app.listen(port, host, (error?: Error) => {
  if (error) { process.stderr.write(`The server could not start: ${error.message}\n`); process.exit(1); }
  void mkdir(kernel.config.stateDir, { recursive: true }).then(() => replaceFile(join(kernel.config.stateDir, "server.json"), `${JSON.stringify({ pid: process.pid, port })}\n`)).catch(() => undefined);
  process.stderr.write(`Mentor Agent listening on http://${host}:${port}${publicUrl ? ` (OAuth issuer ${publicUrl})` : ""}\n`);
});
