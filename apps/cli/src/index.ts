#!/usr/bin/env node
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AgentSchema, briefAgenda, checkAgent, RUNNER_NAMES, RUNNERS, BriefsSchema, capture, createAgentToken, defaultConfigPath, defaultCreateMessage, prepareBrief, formatToday, grantScopes, listAgentTokens, parseVaultGrants, revokeAgentToken, LifeMentor, loadConfig, loadEnvBeside, notificationsVault, pauseNudges, pollTelegram, PURPOSES, RITUAL_IDS, SessionLinks, sendTestNotification, setFrontmatter, skipRitual, snoozeRitual, startHistory, telegramChats, tick, todaySummary, VAULT_META_DIR, vaultLocale, vaultMetaDir, type RitualId } from "@life-mentor/core";
import { CLIENTS, connectSnippet, isClient } from "./connect.js";
import { addLayoutRoutes } from "./routes.js";
import { checkRemote } from "./remote-check.js";
import { manageSchedule, schedulePlan } from "./schedule.js";
import { splitVaultArg } from "./vault-arg.js";

const argv = process.argv.slice(2);
// `--config <path>` lets the OS scheduler run the CLI from any directory.
const configFlag = argv.indexOf("--config");
const explicitConfig = configFlag >= 0 ? argv.splice(configFlag, 2)[1] : undefined;
const [command, ...args] = argv;
const invocationRoot = process.env.INIT_CWD ? resolve(process.env.INIT_CWD) : process.cwd();
const configPath = explicitConfig ? resolve(invocationRoot, explicitConfig) : defaultConfigPath(invocationRoot);
const here = dirname(fileURLToPath(import.meta.url));

function output(value: unknown) { process.stdout.write(`${JSON.stringify(value, null, 2)}\n`); }

async function main() {
  if (command === "init") {
    const template = flag("--template") ?? "personal";
    if (!isTemplate(template)) throw new Error(`Unknown template ${template}. Use ${TEMPLATES.join(", ")}.`);
    const id = flag("--id") ?? template;
    if (!/^[a-z0-9][a-z0-9-_]*$/.test(id)) throw new Error("--id must use lowercase letters, digits, - and _.");
    const target = resolve(invocationRoot, positional()[0] ?? `vaults/${template}`);
    const agent = flag("--agent");
    if (agent !== undefined && !(RUNNERS as readonly string[]).includes(agent)) throw new Error(`--agent must be ${RUNNERS.join(" or ")}.`);
    const purposes = (flag("--purpose") ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    const unknown = purposes.filter((purpose) => !(PURPOSES as readonly string[]).includes(purpose));
    if (unknown.length > 0) throw new Error(`Unknown purpose ${unknown.join(", ")}. Use any of ${PURPOSES.join(", ")}, separated by commas.`);
    const existingLocale = await vaultLocale(target);
    const lang = flag("--lang") ?? existingLocale ?? "en";
    if (lang !== "en" && lang !== "tr") throw new Error("--lang must be en or tr.");
    if (template !== "personal" && (lang !== "en" || purposes.length > 0)) throw new Error("--lang tr and --purpose are for the personal template.");
    if (existingLocale && existingLocale !== lang) throw new Error(`${target} already holds a vault in ${existingLocale}; use another folder for ${lang}.`);
    await mkdir(target, { recursive: true });
    const fresh = (await readdir(target)).length === 0;
    // A vault from before the rename keeps its own marker folder, so its layout version stays true.
    const skipMeta = vaultMetaDir(target) !== VAULT_META_DIR;
    await cp(resolve(here, "../../../templates", template === "personal" ? starterFolder(lang) : `${template}-vault`), target, { recursive: true, errorOnExist: false, force: false, filter: (source) => !(skipMeta && basename(source) === VAULT_META_DIR) });
    if (purposes.length > 0) {
      const method = resolve(target, "system/Method.md");
      await writeFile(method, setFrontmatter(await readFile(method, "utf8"), { purposes }), "utf8");
    }
    // A new vault keeps its history, which is what makes "undo" possible. A folder that already held files is left as it was.
    const history = fresh && !args.includes("--no-history") && await startHistory(target);
    const config = await registerVault(target, template, id, lang, history);
    if (agent) await setAgent(agent);
    output({ ok: true, target, template, history, ...(template === "personal" ? { lang, purposes } : {}), ...(agent ? { agent } : {}), config });
    return;
  }
  if (command === "connect") {
    if (!isClient(args[0])) throw new Error(`Usage: life-mentor connect <${CLIENTS.join("|")}>`);
    const stdioPath = resolve(here, "../../mcp/dist/stdio.js");
    const vaults = flag("--vaults");
    if (vaults) parseVaultGrants(vaults, (await loadConfig(configPath)).vaults.map((vault) => vault.id));
    const { file, content } = connectSnippet(args[0], stdioPath, resolve(configPath), vaults);
    process.stdout.write(`# ${file}
${content}
`);
    return;
  }
  if (command === "check-remote") {
    if (!args[0]) throw new Error("Usage: life-mentor check-remote <https://your-host>");
    const results = await checkRemote(args[0]);
    for (const result of results) process.stdout.write(`${result.pass ? "PASS" : "FAIL"}  ${result.description}${result.detail && !result.pass ? `
      ${result.detail}` : ""}
`);
    process.exitCode = results.every((result) => result.pass) ? 0 : 1;
    return;
  }
  if (command === "agent" && args[0] === "set") {
    if (args[1] !== "off" && !(RUNNERS as readonly string[]).includes(args[1] ?? "")) throw new Error(`Usage: life-mentor agent set <${RUNNERS.join("|")}|off>`);
    return output({ agent: await setAgent(args[1]!), next: args[1] === "off" ? "Restart the server." : `Sign in with "${args[1] === "claude" ? "claude auth login" : "codex login"}" as the user that runs the server, then restart the server.` });
  }
  await loadEnvBeside(configPath);
  const kernel = new LifeMentor(await loadConfig(configPath));
  if (command === "doctor") return output({ ...await kernel.doctor(), ...(kernel.config.agent ? { agent: await checkAgent(kernel.config.agent) } : {}) });
  if (command === "agent") {
    if (args[0] !== "status") throw new Error("Usage: life-mentor agent <status|set <claude|codex|off>>");
    if (!kernel.config.agent) return output({ agent: null, next: "life-mentor agent set <claude|codex>" });
    const check = await checkAgent(kernel.config.agent);
    return output({ agent: RUNNER_NAMES[check.runner], ...check, dailyTurns: kernel.config.agent.dailyTurns, tidyTime: kernel.config.agent.tidyTime ?? null });
  }
  if (command === "validate") return output(await kernel.validate(args[0]));
  if (command === "vaults") return output(kernel.listVaults());
  if (command === "search") return output(await kernel.search(args.join(" ")));
  // A leading vault ID is optional; without one, the personal vault (or notifications.vaultId) is used.
  const withVault = () => splitVaultArg(args, kernel.config.vaults.map((vault) => vault.id), notificationsVault(kernel));
  if (command === "read") {
    const { vaultId, rest } = withVault();
    if (!rest[0]) throw new Error("Usage: life-mentor read [vaultId] <path>");
    return output(await kernel.readNote(vaultId, rest[0]));
  }
  if (command === "list") {
    const { vaultId, rest } = withVault();
    return output(await kernel.listNotes(vaultId, { ...(rest[0] ? { type: rest[0] } : {}), ...(rest[1] ? { status: rest[1] } : {}) }));
  }
  if (command === "tasks") return output(await kernel.openTasks(args[0] ? { vaultId: args[0] } : {}));
  if (command === "rituals") return output(await kernel.ritualStatus(withVault().vaultId));
  if (command === "agenda") {
    const { vaultId, rest } = withVault();
    return output(await kernel.ritualAgenda(vaultId, ritualArg(rest[0]), rest[1] ? { date: rest[1] } : {}));
  }
  if (command === "migrate") {
    if (!args[0]) throw new Error("Usage: life-mentor migrate <vaultId> [--apply]");
    const vault = kernel.config.vaults.find((candidate) => candidate.id === args[0]);
    const starterDir = resolve(here, "../../../templates", starterFolder(vault ? await vaultLocale(vault.path) ?? "en" : "en"));
    const apply = args.includes("--apply");
    const report = await kernel.migrate(args[0], { starterDir });
    // The new notes need routes. They are added once, with the layout, so a route the owner removed later stays removed.
    const config = vault?.kind === "personal" && report.from < report.to ? await extendRoutes(args[0], apply) : { routes: [], fields: [] };
    return output({ ...(apply ? await kernel.migrate(args[0], { apply, starterDir }) : report), config });
  }
  if (command === "tick") {
    // Locally there is no long-running listener, so each check also reads Telegram replies.
    const telegram = args.includes("--dry-run") ? null : await pollTelegram(kernel).catch((error: Error) => ({ error: error.message }));
    return output({ ...await tick(kernel, { dryRun: args.includes("--dry-run") }), ...(telegram && !("enabled" in telegram && !telegram.enabled) ? { telegram } : {}) });
  }
  if (command === "capture") return output(await capture(kernel, notificationsVault(kernel), args.join(" "), { source: "cli", context: { client: { name: "life-mentor-cli" } } }));
  if (command === "today") {
    const vaultArg = args.find((arg) => !arg.startsWith("--"));
    const summary = await todaySummary(kernel, vaultArg ?? notificationsVault(kernel));
    if (args.includes("--json")) return output(summary);
    process.stdout.write(`${formatToday(summary, kernel.config.notifications?.locale ?? "en")}\n`);
    return;
  }
  if (command === "insights") {
    const kind = positional()[0] ?? "week";
    if (kind !== "week" && kind !== "month" && kind !== "quarter") throw new Error("Usage: life-mentor insights [week|month|quarter] [YYYY-MM-DD] [--vault id]");
    const insights = await kernel.insights(flag("--vault") ?? notificationsVault(kernel), { period: kind, ...(positional()[1] ? { date: positional()[1]! } : {}) });
    if (args.includes("--json")) return output(insights);
    process.stdout.write(`${insights.period.key} (${insights.period.start} to ${insights.period.through})\n${insights.observations.map((line) => `- ${line}`).join("\n") || "- Not enough recorded days for observations yet."}\n`);
    return;
  }
  if (command === "brief") {
    // Previews a brief on demand. This sends the ritual's agenda to the Claude API, so it needs briefs enabled.
    const ritual = ritualArg(positional()[0] ?? "morning-plan");
    const briefs = kernel.config.notifications?.briefs;
    if (!briefs?.enabled) throw new Error("Briefs are off. Set notifications.briefs.enabled to true to send agendas to the Claude API.");
    const vaultId = notificationsVault(kernel);
    const result = await prepareBrief(defaultCreateMessage(BriefsSchema.parse(briefs)), briefs, ritual, briefAgenda(await kernel.ritualAgenda(vaultId, ritual)), kernel.config.notifications!.locale);
    if (!result.ok) throw new Error(result.error);
    process.stdout.write(`${result.text}\n`);
    return;
  }
  if (command === "undo") {
    if (!args[0] || args[0].startsWith("--")) throw new Error("Usage: life-mentor undo <requestId> [--apply]");
    return output(await kernel.undo(args[0], { apply: args.includes("--apply") }));
  }
  if (command === "token") {
    const stateDir = kernel.config.stateDir;
    if (args[0] === "list") return output(await listAgentTokens(stateDir));
    if (args[0] === "revoke") return output({ revoked: await revokeAgentToken(stateDir, args[1] ?? "") });
    if (args[0] === "create") {
      const vaults = flag("--vaults");
      const readOnly = args.includes("--read-only");
      const scopes = ["life-mentor:read", ...(readOnly ? [] : ["life-mentor:write"]), ...(vaults ? grantScopes(parseVaultGrants(vaults, kernel.config.vaults.map((vault) => vault.id))) : [])];
      const created = await createAgentToken(stateDir, positional()[1] ?? "", scopes);
      return output({ ...created, note: "Copy the token now; only its hash is stored. Send it as Authorization: Bearer <token>." });
    }
    throw new Error("Usage: life-mentor token <create <name> [--vaults startup:write,personal:read] [--read-only]|list|revoke <name>>");
  }
  if (command === "link") {
    const links = new SessionLinks(kernel);
    if (args[0] === "list") return output(await links.list());
    if (args[0] === "code") {
      const { code, expiresAt } = await links.createCode(flag("--vault") ?? notificationsVault(kernel));
      const address = process.env.LIFE_MENTOR_PUBLIC_URL ?? `http://127.0.0.1:${process.env.LIFE_MENTOR_PORT ?? "8787"}`;
      return output({ code, expiresAt, run: linkCommand(address, code), next: "Run this in the project's folder on the computer you want to connect. The server must be running." });
    }
    if (args[0] === "remove") {
      const device = (await links.list()).find(({ name }) => name === args[1]);
      const project = args[2] === undefined ? undefined : device?.projects.find(({ name }) => name === args[2]);
      if (!device || (args[2] !== undefined && !project)) throw new Error("No such computer or project. See life-mentor link list.");
      return output({ removed: await links.remove({ deviceId: device.id, ...(project ? { projectId: project.id } : {}) }) });
    }
    throw new Error("Usage: life-mentor link <code [--vault id]|list|remove <device> [project]>");
  }
  if (command === "telegram") {
    if (args[0] === "setup") return output({ chats: await telegramChats(kernel), next: "Put your chat's id in LIFE_MENTOR_TELEGRAM_CHAT_ID in the .env beside the config." });
    if (args[0] === "poll") return output(await pollTelegram(kernel));
    throw new Error("Usage: life-mentor telegram <setup|poll>");
  }
  if (command === "notify") {
    if (args[0] !== "test") throw new Error("Usage: life-mentor notify test [channel index]");
    return output(await sendTestNotification(kernel, args[1] === undefined ? {} : { index: Number(args[1]) }));
  }
  if (command === "snooze") return output(await snoozeRitual(kernel, ritualArg(args[0]), minutes(args[1] ?? "60m")));
  if (command === "skip") return output(await skipRitual(kernel, notificationsVault(kernel), ritualArg(args[0]), args.slice(1).join(" "), { client: { name: "life-mentor-cli" } }));
  if (command === "pause") return output(await pauseNudges(kernel, args[0] ?? ""));
  if (command === "resume") return output(await pauseNudges(kernel, null));
  if (command === "ics") { process.stdout.write(await kernel.ritualCalendar(args[0] ?? notificationsVault(kernel))); return; }
  if (command === "schedule") {
    const action = args[0];
    if (action !== "install" && action !== "uninstall" && action !== "status") throw new Error("Usage: life-mentor schedule <install|uninstall|status> [--every 5] [--dry-run]");
    const every = args.indexOf("--every");
    const plan = schedulePlan(process.platform, {
      node: process.execPath, cli: fileURLToPath(import.meta.url), config: resolve(configPath), stateDir: kernel.config.stateDir, home: homedir(),
      ...(process.getuid ? { uid: process.getuid() } : {})
    }, every >= 0 ? Number(args[every + 1]) : 5);
    return output(await manageSchedule(action, plan, args.includes("--dry-run")));
  }
  if (command === "preview" || command === "apply") {
    const request = JSON.parse(await readFile(resolve(invocationRoot, args[0] ?? ""), "utf8"));
    return output(command === "preview" ? await kernel.previewWrite(request) : await kernel.applyWrite(request, { client: { name: "life-mentor-cli" } }));
  }
  process.stderr.write("Usage: life-mentor <init|connect|check-remote|doctor|validate|vaults|search|read|list|tasks|rituals|agenda|preview|apply|migrate|tick|notify|snooze|skip|pause|resume|ics|schedule|capture|today|telegram|token|link|undo|insights|brief|agent> [...args] [--config path]\n");
  process.exitCode = 1;
}

const TEMPLATES = ["personal", "startup", "work"] as const;
type Template = (typeof TEMPLATES)[number];
const isTemplate = (value: string): value is Template => (TEMPLATES as readonly string[]).includes(value);

function flag(name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

/** Arguments that are neither flags nor flag values. */
function positional(): string[] {
  return args.filter((arg, index) => !arg.startsWith("--") && !(index > 0 && args[index - 1]!.startsWith("--") && ["--template", "--id", "--every", "--config", "--vaults", "--vault", "--lang", "--purpose", "--agent"].includes(args[index - 1]!)));
}

type ConfigFile = { timezone?: string; vaults: Array<{ id: string; kind: string; path: string; mode: string; routes: Record<string, unknown> }> } & Record<string, unknown>;

/**
 * Add the new vault to the config, or write a config if none exists (from the example for a personal
 * vault). An existing vault with the same ID or path is left alone. Returns what happened.
 */
async function registerVault(vault: string, template: Template, id: string, lang: string, history: boolean) {
  const path = resolve(configPath);
  const example = JSON.parse(await readFile(resolve(here, "../../../life-mentor.config.example.json"), "utf8")) as ConfigFile;
  const routes = template === "personal" ? example.vaults[0]!.routes : JSON.parse(await readFile(resolve(vault, vaultMetaDir(vault), "routes.json"), "utf8")) as Record<string, unknown>;
  const entry = { id, kind: template, path: `./${relative(dirname(path), vault).replaceAll("\\", "/")}`, mode: "read-write", ...(history ? { history: "git" } : {}), routes };
  let existing: ConfigFile | null = null;
  try { existing = JSON.parse(await readFile(path, "utf8")) as ConfigFile; } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (!existing) {
    const fresh = template === "personal" ? { ...example, vaults: [entry], notifications: { ...example.notifications as object, locale: lang } } : { version: 1, stateDir: "./.life-mentor-data", vaults: [entry] };
    await writeFile(path, `${JSON.stringify({ ...fresh, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    return { path, created: true, added: id };
  }
  const samePath = existing.vaults.find((candidate) => resolve(dirname(path), candidate.path) === resolve(vault));
  if (samePath || existing.vaults.some((candidate) => candidate.id === id)) return { path, created: false, added: null, existing: samePath?.id ?? id };
  existing.vaults.push(entry);
  await writeFile(path, `${JSON.stringify(existing, null, 2)}\n`, "utf8");
  return { path, created: false, added: id };
}

/** Choose who answers in the library room. Other settings of an agent that is already there stay. */
async function setAgent(runner: string) {
  const path = resolve(configPath);
  const config = JSON.parse(await readFile(path, "utf8")) as ConfigFile;
  if (runner === "off") delete config.agent;
  else {
    const before = config.agent as Record<string, unknown> | undefined;
    // A program and a model belong to one agent, so they do not move to another.
    const { command: _command, model: _model, ...kept } = before ?? { dailyTurns: 80, tidyTime: "05:00" };
    config.agent = AgentSchema.parse(before?.runner === runner ? before : { ...kept, runner });
  }
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return config.agent ?? null;
}

const starterFolder = (lang: string) => lang === "tr" ? "starter-vault-tr" : "starter-vault";

/** Add the routes and writable fields that layout 4 needs to a personal vault in the config. */
async function extendRoutes(id: string, apply: boolean) {
  const path = resolve(configPath);
  const config = JSON.parse(await readFile(path, "utf8")) as ConfigFile;
  const example = JSON.parse(await readFile(resolve(here, "../../../life-mentor.config.example.json"), "utf8")) as ConfigFile;
  const added = addLayoutRoutes(config.vaults.find((vault) => vault.id === id)!, example.vaults[0]!.routes);
  if (apply && added.routes.length + added.fields.length > 0) {
    await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, "utf8").catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "EROFS" && error.code !== "EACCES" && error.code !== "EPERM") throw error;
      throw new Error(`${path} cannot be changed from here, and nothing was migrated. Copy these from life-mentor.config.example.json into the vault's routes, then run migrate again: ${[...added.routes, ...added.fields].join(", ")}.`, { cause: error });
    });
  }
  return added;
}

/** The one command that connects a computer: it runs the server's own link program. */
const linkCommand = (address: string, code: string) => `curl -fsSL ${new URL("/link.mjs", address).href} | node --input-type=module - connect --server ${new URL(address).origin} --code ${code}`;

function ritualArg(value: string | undefined): RitualId {
  if (!value || !(RITUAL_IDS as readonly string[]).includes(value)) throw new Error(`Name a ritual: ${RITUAL_IDS.join(", ")}.`);
  return value as RitualId;
}

/** "45", "45m", "2h" in minutes. */
function minutes(value: string): number {
  const match = /^(\d+)\s*(m|min|h)?$/.exec(value.trim());
  if (!match) throw new Error("Give a duration such as 30m or 2h.");
  return Number(match[1]) * (match[2] === "h" ? 60 : 1);
}

main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });

