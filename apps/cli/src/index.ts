#!/usr/bin/env node
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, userInfo } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { saveMeeting, learningGet, saveLearning, saveWeek, formatNext, savePlan, AgentSchema, BackupError, backupKey, Backups, defaultStateDir, parseRemote, restoreBackup, type RestoredSettings, briefAgenda, checkAgent, RUNNER_NAMES, RUNNERS, BriefsSchema, capture, createAgentToken, defaultConfigPath, defaultCreateMessage, prepareBrief, formatToday, grantScopes, listAgentTokens, parseVaultGrants, revokeAgentToken, LifeMentor, loadConfig, loadEnvBeside, notificationsVault, pauseNudges, pollTelegram, PURPOSES, RITUAL_IDS, installSpeech, SessionLinks, sendTestNotification, setAgent, setSpeech, setFrontmatter, skipRitual, snoozeRitual, startHistory, telegramChats, tick, todaySummary, VAULT_META_DIR, vaultLocale, vaultMetaDir, type RitualId, type Runner } from "@life-mentor/core";
import { CLIENTS, connectSnippet, isClient } from "./connect.js";
import { addLayoutRoutes } from "./routes.js";
import { checkRemote } from "./remote-check.js";
import { manageSchedule, schedulePlan } from "./schedule.js";
import { addDeployKey, defaultRepo, ensureRepo, ghReady } from "./github.js";
import { agentFolder, askHealth, guardedFolder, restartService, serverLog, serviceInstalled, servicePlan, stableNode, stopWindows, waitForHealth, withFolder } from "./service.js";
import { asker, publicOrigin, systemLang, WORDS, writeCommand, writeSecrets, type Lang } from "./setup.js";
import { exec, update, updatesFor } from "./update.js";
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
    if (agent) await setAgent(configPath, agent as Runner);
    output({ ok: true, target, template, history, ...(template === "personal" ? { lang, purposes } : {}), ...(agent ? { agent } : {}), config });
    return;
  }
  if (command === "connect") {
    if (!isClient(args[0])) throw new Error(`Usage: mentor-agent connect <${CLIENTS.join("|")}>`);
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
    if (!args[0]) throw new Error("Usage: mentor-agent check-remote <https://your-host>");
    const results = await checkRemote(args[0]);
    for (const result of results) process.stdout.write(`${result.pass ? "PASS" : "FAIL"}  ${result.description}${result.detail && !result.pass ? `
      ${result.detail}` : ""}
`);
    process.exitCode = results.every((result) => result.pass) ? 0 : 1;
    return;
  }
  if (command === "agent" && args[0] === "set") {
    if (args[1] !== "off" && !(RUNNERS as readonly string[]).includes(args[1] ?? "")) throw new Error(`Usage: mentor-agent agent set <${RUNNERS.join("|")}|off>`);
    const runner = args[1] as Runner | "off";
    const agent = await setAgent(configPath, runner);
    if (runner === "off") return output({ agent, next: "Restart the server: mentor-agent service restart" });
    if (runner === "gemini" || runner === "antigravity") return output({ agent, next: googleSetup(runner) });
    const login = runner === "claude" ? "claude auth login" : "codex login";
    return output({ agent, next: `Sign in with "${login}" as the user that runs the server, then run "mentor-agent service install", which also restarts it. A server you start by hand only needs a restart.` });
  }
  if (command === "speech") {
    const restart = "Restart the server: mentor-agent service restart";
    if (args[0] === "off") { await setSpeech(configPath, null); return output({ speech: null, next: restart }); }
    const config = await loadConfig(configPath);
    if (args[0] === "install") {
      const speech = await installSpeech(config.stateDir, flag("--python"), (line) => { process.stderr.write(`${line}\n`); });
      await setSpeech(configPath, speech);
      return output({ speech, next: restart });
    }
    if (args[0]) throw new Error("Usage: mentor-agent speech [install [--python <path>] | off]");
    const { speech } = config;
    return output({ speech: speech ?? null, ready: speech ? existsSync(speech.python) && existsSync(speech.model) : false, ...(speech ? {} : { next: "mentor-agent speech install" }) });
  }
  if (command === "setup") return setup();
  if (command === "update") {
    const result = await update(repo, async () => {
      const plan = await service();
      if (!serviceInstalled(plan)) return (await exec(process.execPath, [cliPath, "doctor", "--config", resolve(configPath)], repo)).ok;
      const since = Date.now();
      // The new version writes its own service files, so a change to them arrives with the update.
      const started = await exec(process.execPath, [cliPath, "service", "install", "--config", resolve(configPath)], repo);
      return started.ok && await waitForHealth(await localAddress(), since);
    }, (line) => process.stderr.write(`${line}\n`));
    if (result.rolledBack) process.exitCode = 1;
    return output(result);
  }
  if (command === "backup" && args[0] === "restore") {
    if (!positional()[1]) throw new Error("Usage: mentor-agent backup restore <owner/name or address> [folder]");
    return output(await restore(positional()[1]!, positional()[2]));
  }
  await loadEnvBeside(configPath);
  const kernel = new LifeMentor(await loadConfig(configPath));
  findInstalledAgents(kernel.config.stateDir);
  if (command === "doctor") return output({ ...await kernel.doctor(), ...(kernel.config.agent ? { agent: await checkAgent(kernel.config.agent) } : {}) });
  if (command === "agent" && args[0] === "install") return output(await installAgent(args[1] ?? kernel.config.agent?.runner ?? "", kernel.config.stateDir));
  if (command === "service") {
    const action = args[0], plan = await service();
    if (action !== "install" && action !== "uninstall" && action !== "restart" && action !== "status") throw new Error("Usage: mentor-agent service <install|uninstall|restart|status> [--dry-run]");
    const { stateDir } = kernel.config, address = await localAddress(), dry = args.includes("--dry-run");
    if (action === "status") return output({ installed: serviceInstalled(plan), ...await askHealth(address), address, log: serverLog(stateDir) });
    if (action === "restart") {
      if (!serviceInstalled(plan)) throw new Error("The service is not installed. Run mentor-agent service install.");
      const since = Date.now();
      await restartService(plan, stateDir);
      const ok = await waitForHealth(address, since);
      if (!ok) process.exitCode = 1;
      return output({ action, ok, address });
    }
    if (!dry) await mkdir(stateDir, { recursive: true });
    if (!dry && plan.platform === "win32" && serviceInstalled(plan)) await stopWindows(stateDir);
    const done = await manageSchedule(action, plan, dry);
    // An install from before the rename gets the new command here too, for example during an update.
    if (action === "install" && !dry) await writeCommand(stableNode(process.execPath, process.env.PATH ?? ""), cliPath, resolve(configPath));
    // The running server sends the reminders, so a separate check would only do the same work twice.
    const ticks = schedule(stateDir, 5);
    const replaced = action === "install" && !dry && ticks.files.every((file) => existsSync(file.path));
    if (replaced) await manageSchedule("uninstall", ticks, false);
    return output({ ...done, address, ...(replaced ? { replaced: "The separate schedule for reminders was removed; the server sends them now." } : {}) });
  }
  if (command === "backup") return output(await backup(kernel));
  if (command === "status") {
    const vaultId = notificationsVault(kernel), address = await localAddress();
    const [server, backups, doctor, agent, updates] = await Promise.all([askHealth(address), new Backups(kernel).status(vaultId), kernel.doctor(), kernel.config.agent ? checkAgent(kernel.config.agent) : null, updatesFor(repo)]);
    const problems = [
      ...(server.ok ? [] : [`The server does not answer at ${address}. Its messages are in ${serverLog(kernel.config.stateDir)}.`]),
      ...doctor.checks.filter((check) => !check.ok).map((check) => `The vault ${check.vaultId} is not at ${check.path}.`),
      ...(agent && !agent.installed ? [`${RUNNER_NAMES[agent.runner]} was not found.`] : agent && !agent.signedIn ? [`${RUNNER_NAMES[agent.runner]} is not signed in.`] : []),
      ...(backups.connected && backups.problem ? [`Backup: ${backups.problem.message}`] : [])
    ];
    if (problems.length > 0) process.exitCode = 1;
    return output({ ok: problems.length === 0, problems, server: { address, ...server, startsByItself: serviceInstalled(await service()) }, agent, backup: backups, updates: updates?.behind ?? null });
  }
  if (command === "agent") {
    if (args[0] !== "status") throw new Error("Usage: mentor-agent agent <status|set <claude|codex|gemini|antigravity|off>>");
    if (!kernel.config.agent) return output({ agent: null, next: "mentor-agent agent set <claude|codex|gemini|antigravity>" });
    const check = await checkAgent(kernel.config.agent);
    return output({ agent: RUNNER_NAMES[check.runner], ...check, dailyTurns: kernel.config.agent.dailyTurns, tidyTime: kernel.config.agent.tidyTime ?? null });
  }
  if (command === "validate") return output(await kernel.validate(args[0]));
  if (command === "vaults") return output(kernel.listVaults());
  if (command === "search") return output(await kernel.search(args.join(" ")));
  // A leading vault ID is optional; without one, the personal vault (or notifications.vaultId) is used.
  const withVault = () => splitVaultArg(args, kernel.config.vaults.map((vault) => vault.id), notificationsVault(kernel));
  if (command === "context") {
    const goalPath = flag("--goal");
    if (args.includes("--goal") && (!goalPath || goalPath.startsWith("--"))) throw new Error("Supply a goal note path after --goal.");
    return output(await kernel.contextBundle(flag("--vault") ?? notificationsVault(kernel), { goalPath, date: flag("--date") }));
  }
  if (command === "read") {
    const { vaultId, rest } = withVault();
    if (!rest[0]) throw new Error("Usage: mentor-agent read [vaultId] <path>");
    return output(await kernel.readNote(vaultId, rest[0]));
  }
  if (command === "list") {
    const { vaultId, rest } = withVault();
    return output(await kernel.listNotes(vaultId, { ...(rest[0] ? { type: rest[0] } : {}), ...(rest[1] ? { status: rest[1] } : {}) }));
  }
  if (command === "tasks") return output(await kernel.openTasks(args[0] ? { vaultId: args[0] } : {}));
  if (command === "rituals") return output(await kernel.ritualStatus(withVault().vaultId));
  if (command === "agenda") {
    if (args[0] === "preview" || args[0] === "apply") {
      if (!args[1]) throw new Error("Usage: mentor-agent agenda <preview|apply> <request.json> [--approve]");
      const request = JSON.parse(await readFile(resolve(invocationRoot, args[1]), "utf8"));
      return output(await saveMeeting(kernel, request, { client: { name: "mentor-agent-cli" } }, { apply: args[0] === "apply", approved: args.includes("--approve") }));
    }
    const { vaultId, rest } = withVault();
    return output(await kernel.ritualAgenda(vaultId, ritualArg(rest[0]), rest[1] ? { date: rest[1] } : {}));
  }
  if (command === "migrate") {
    if (!args[0]) throw new Error("Usage: mentor-agent migrate <vaultId> [--apply]");
    const vault = kernel.config.vaults.find((candidate) => candidate.id === args[0]);
    const starterDir = resolve(here, "../../../templates", starterFolder(vault ? await vaultLocale(vault.path) ?? "en" : "en"));
    const apply = args.includes("--apply");
    const report = await kernel.migrate(args[0], { starterDir });
    // The new notes need routes. They are added once, with the layout, so a route the owner removed later stays removed.
    const config = vault?.kind === "personal" && report.from < report.to ? await extendRoutes(args[0], report.from, apply) : { routes: [], fields: [] };
    return output({ ...(apply ? await kernel.migrate(args[0], { apply, starterDir }) : report), config });
  }
  if (command === "tick") {
    // Locally there is no long-running listener, so each check also reads Telegram replies.
    const telegram = args.includes("--dry-run") ? null : await pollTelegram(kernel).catch((error: Error) => ({ error: error.message }));
    // Without a server running, the schedule also keeps the backup going.
    if (!args.includes("--dry-run")) await new Backups(kernel).syncAll().catch((error: Error) => process.stderr.write(`Backup failed: ${error.message}\n`));
    return output({ ...await tick(kernel, { dryRun: args.includes("--dry-run") }), ...(telegram && !("enabled" in telegram && !telegram.enabled) ? { telegram } : {}) });
  }
  if (command === "capture") return output(await capture(kernel, notificationsVault(kernel), args.join(" "), { source: "cli", context: { client: { name: "life-mentor-cli" } } }));
  if (command === "today") {
    const vaultArg = args.find((arg) => !arg.startsWith("--"));
    const id = vaultArg ?? notificationsVault(kernel);
    const summary = await todaySummary(kernel, id);
    if (args.includes("--json")) return output(summary);
    const vault = kernel.config.vaults.find(v => v.id === id)!;
    const locale = kernel.config.notifications?.locale ?? (await vaultLocale(vault.path) === "tr" ? "tr" : "en");
    process.stdout.write(formatToday(summary, locale) + "\n");
    return;
  }
  if (command === "insights") {
    const kind = positional()[0] ?? "week";
    if (kind !== "week" && kind !== "month" && kind !== "quarter") throw new Error("Usage: mentor-agent insights [week|month|quarter] [YYYY-MM-DD] [--vault id]");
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
    if (!args[0] || args[0].startsWith("--")) throw new Error("Usage: mentor-agent undo <requestId> [--apply]");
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
    throw new Error("Usage: mentor-agent token <create <name> [--vaults startup:write,personal:read] [--read-only]|list|revoke <name>>");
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
      if (!device || (args[2] !== undefined && !project)) throw new Error("No such computer or project. See mentor-agent link list.");
      return output({ removed: await links.remove({ deviceId: device.id, ...(project ? { projectId: project.id } : {}) }) });
    }
    throw new Error("Usage: mentor-agent link <code [--vault id]|list|remove <device> [project]>");
  }
  if (command === "telegram") {
    if (args[0] === "setup") return output({ chats: await telegramChats(kernel), next: "Put your chat's id in LIFE_MENTOR_TELEGRAM_CHAT_ID in the .env beside the config." });
    if (args[0] === "poll") return output(await pollTelegram(kernel));
    throw new Error("Usage: mentor-agent telegram <setup|poll>");
  }
  if (command === "notify") {
    if (args[0] !== "test") throw new Error("Usage: mentor-agent notify test [channel index]");
    return output(await sendTestNotification(kernel, args[1] === undefined ? {} : { index: Number(args[1]) }));
  }
  if (command === "snooze") return output(await snoozeRitual(kernel, ritualArg(args[0]), minutes(args[1] ?? "60m")));
  if (command === "skip") return output(await skipRitual(kernel, notificationsVault(kernel), ritualArg(args[0]), args.slice(1).join(" "), { client: { name: "life-mentor-cli" } }));
  if (command === "pause") return output(await pauseNudges(kernel, args[0] ?? ""));
  if (command === "resume") return output(await pauseNudges(kernel, null));
  if (command === "ics") { process.stdout.write(await kernel.ritualCalendar(args[0] ?? notificationsVault(kernel))); return; }
  if (command === "schedule") {
    const action = args[0];
    if (action !== "install" && action !== "uninstall" && action !== "status") throw new Error("Usage: mentor-agent schedule <install|uninstall|status> [--every 5] [--dry-run]");
    if (action === "install" && serviceInstalled(await service())) throw new Error("The server already runs as a service and sends the reminders itself.");
    const every = args.indexOf("--every");
    const plan = schedule(kernel.config.stateDir, every >= 0 ? Number(args[every + 1]) : 5);
    return output(await manageSchedule(action, plan, args.includes("--dry-run")));
  }
  if (command === "learning") {
    const [action, file] = args;
    if (action === "get" && file) return output(await learningGet(kernel, {
      vaultId: flag("--vault") ?? notificationsVault(kernel), roomPath: file, lang: flag("--lang") ?? kernel.config.notifications?.locale ?? "en"
    }));
    if (!file || (action !== "preview" && action !== "apply")) throw new Error("Usage: mentor-agent learning get <room.md> [--vault id] [--lang tr|en] or learning <preview|apply> <request.json> [--approve]");
    const request = JSON.parse(await readFile(resolve(invocationRoot, file), "utf8"));
    return output(await saveLearning(kernel, request, { client: { name: "mentor-agent-cli" } }, { apply: action === "apply", approved: args.includes("--approve") }));
  }
  if (command === "week") {
    if (args[0] === "preview" || args[0] === "apply") {
      if (!args[1]) throw new Error("Usage: mentor-agent week <preview|apply> <file.json> [--approve]");
      const request = JSON.parse(await readFile(resolve(invocationRoot, args[1]), "utf8"));
      return output(await saveWeek(kernel, request, { client: { name: "mentor-agent-cli" } }, { apply: args[0] === "apply", approved: args.includes("--approve") }));
    }
    const { vaultId, rest } = withVault();
    const week = await kernel.week(vaultId, rest[0]);
    return output({ ...week, firstStep: formatNext(week, kernel.config.notifications?.locale ?? "en") });
  }
  if (command === "plan") {
    const [action, file] = args;
    if (!file || (action !== "preview" && action !== "apply")) throw new Error("Usage: mentor-agent plan <preview|apply> <file.json> [--approve] [--confirm-change]");
    const request = JSON.parse(await readFile(resolve(invocationRoot, file), "utf8"));
    return output(await savePlan(kernel, request, { client: { name: "mentor-agent-cli" } }, {
      apply: action === "apply", approval: { approved: args.includes("--approve"), confirmedChange: args.includes("--confirm-change") }
    }));
  }
  if (command === "preview" || command === "apply") {
    const request = JSON.parse(await readFile(resolve(invocationRoot, args[0] ?? ""), "utf8"));
    return output(command === "preview" ? await kernel.previewWrite(request) : await kernel.applyWrite(request, { client: { name: "life-mentor-cli" } }));
  }
  process.stderr.write("Usage: mentor-agent <init|connect|check-remote|doctor|validate|vaults|search|context|read|list|tasks|rituals|agenda|learning|week|plan|preview|apply|migrate|tick|notify|snooze|skip|pause|resume|ics|schedule|setup|service|status|update|backup|capture|today|telegram|token|link|undo|insights|brief|agent> [...args] [--config path]\n");
  process.exitCode = 1;
}

const repo = resolve(here, "../../..");
/** The built program, which services and later versions start; `npm run cli` itself runs from the sources. */
const cliPath = join(repo, "apps/cli/dist/index.js");
const uid = process.getuid ? { uid: process.getuid() } : {};

const schedule = (stateDir: string, every: number) => schedulePlan(process.platform, { node: stableNode(process.execPath, process.env.PATH ?? ""), cli: cliPath, config: resolve(configPath), stateDir, home: homedir(), ...uid }, every);

const startPath = process.env.PATH ?? "";
/** Programs from `agent install` are found without the owner changing their PATH, here and in the service. */
function findInstalledAgents(stateDir: string) { process.env.PATH = withFolder(process.env.PATH ?? "", agentFolder(stateDir)); }

async function service() {
  const { stateDir } = await loadConfig(configPath);
  findInstalledAgents(stateDir);
  // npm puts its own folders in front of the PATH while it runs a script; they are of no use to a service.
  const path = [...new Set((process.env.PATH ?? "").split(process.platform === "win32" ? ";" : ":"))].filter((folder) => folder && !/node_modules|node-gyp-bin/.test(folder)).join(process.platform === "win32" ? ";" : ":");
  return servicePlan(process.platform, { node: stableNode(process.execPath, path), server: join(repo, "apps/mcp/dist/http.js"), config: resolve(configPath), stateDir, home: homedir(), path, user: userInfo().username, ...uid });
}

async function localAddress(): Promise<string> {
  await loadEnvBeside(configPath);
  return `http://127.0.0.1:${process.env.LIFE_MENTOR_PORT ?? "8787"}`;
}

const keyHelp = (address: string, publicKey: string, again: string) => {
  const { github } = parseRemote(address);
  return { connected: false, key: publicKey, next: [`Add this key to the repository${github ? ` at https://github.com/${github}/settings/keys/new` : ""} and allow it to write. It opens only that repository.`, `Then run again: ${again}`] };
};

async function backup(kernel: LifeMentor) {
  const [action, address] = positional(), vaultId = flag("--vault") ?? notificationsVault(kernel), backups = new Backups(kernel);
  if (action === "status") return backups.status(vaultId);
  if (action === "now") return backups.sync(vaultId, { force: true });
  if (action === "disconnect") return { disconnected: await backups.disconnect(vaultId), next: "The repository and its key on GitHub are still there. Remove them on GitHub if you no longer need them." };
  if (action === "resolve") {
    const keep = flag("--keep");
    if (keep !== "here" && keep !== "backup") throw new Error("Usage: mentor-agent backup resolve --keep <here|backup>. It brings both sides together; where both changed the same lines, this side is kept. The other stays in the history.");
    return backups.resolve(vaultId, keep);
  }
  if (action !== "connect") throw new Error("Usage: mentor-agent backup <connect [owner/name]|status|now|resolve --keep <here|backup>|restore <owner/name> [folder]|disconnect> [--vault id]");
  return connectBackup(kernel, vaultId, address);
}

async function connectBackup(kernel: LifeMentor, vaultId: string, given?: string) {
  const backups = new Backups(kernel), ready = await ghReady();
  if (!given && !ready) throw new Error("Sign in to GitHub first (gh auth login, from https://cli.github.com), or make an empty private repository and run: mentor-agent backup connect <owner/name>");
  const address = given ?? await defaultRepo(vaultId), { github } = parseRemote(address);
  if (github && ready) await ensureRepo(github, true);
  const publicKey = await backupKey(kernel.config.stateDir, vaultId, address);
  if (github && ready && publicKey) await addDeployKey(github, publicKey);
  try { return { repository: github ?? address, ...await backups.connect(vaultId, address) }; } catch (error) {
    if (!publicKey || !(error instanceof BackupError) || error.code !== "denied") throw error;
    return keyHelp(address, publicKey, `mentor-agent backup connect ${address}`);
  }
}

/** Bring a vault and its settings back from a copy, and go on keeping that copy. */
async function restore(address: string, folder?: string) {
  const path = resolve(configPath), base = dirname(path);
  const before = await readFile(path, "utf8").catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return null; throw error; });
  const existing = before === null ? null : JSON.parse(before) as ConfigFile;
  const stateDir = existing ? (await loadConfig(path)).stateDir : resolve(base, defaultStateDir(base));
  const { github } = parseRemote(address), publicKey = await backupKey(stateDir, "personal", address);
  if (github && publicKey && await ghReady()) { await ensureRepo(github, false); await addDeployKey(github, publicKey); }
  const target = resolve(invocationRoot, folder ?? join(base, "vaults/personal"));
  let restored: Awaited<ReturnType<typeof restoreBackup>>;
  try { restored = await restoreBackup({ address, target, stateDir }); } catch (error) {
    if (!publicKey || !(error instanceof BackupError) || error.code !== "denied") throw error;
    return keyHelp(address, publicKey, `mentor-agent backup restore ${address}${folder ? ` ${folder}` : ""}`);
  }
  const { settings, commit } = restored;
  const id = settings?.vault.id ?? "personal";
  const same = existing?.vaults.find((vault) => vault.id === id);
  if (same && resolve(base, same.path) !== target) return { restored: target, commit, connected: false, next: [`${path} already has a vault called ${id} somewhere else. The notes are restored; change the config by hand to use them.`] };
  if (!same) {
    if (settings) await writeRestored(path, before, existing, settings, target);
    else await registerVault(target, "personal", id, await vaultLocale(target) ?? "en", true);
  }
  const kernel = new LifeMentor(await loadConfig(path));
  return { restored: target, commit, config: path, ...await new Backups(kernel).connect(id, address), next: ["Secrets are never in a backup: apps and computers that were connected have to be connected again."] };
}

async function writeRestored(path: string, before: string | null, existing: ConfigFile | null, settings: RestoredSettings, target: string) {
  const entry = { ...settings.vault, path: `./${relative(dirname(path), target).replaceAll("\\", "/")}` };
  const { timezone, notifications, agent } = settings;
  const config = existing ? { ...existing, vaults: [...existing.vaults, entry] } : { version: 1, stateDir: "./.life-mentor-data", ...(timezone ? { timezone } : {}), vaults: [entry], ...(notifications ? { notifications } : {}), ...(agent ? { agent } : {}) };
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  // The settings came from outside, so they have to pass the same check as any config.
  try { await loadConfig(path); } catch (error) {
    if (before === null) await rm(path, { force: true }); else await writeFile(path, before, "utf8");
    throw new Error(`The notes are restored in ${target}, but the settings in the backup are not valid: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}

function googleSetup(runner: string) {
  return (runner === "antigravity" ? "Install google-antigravity in a venv and set LIFE_MENTOR_PYTHON to its Python executable. " : "") +
    "Set LIFE_MENTOR_GEMINI_API_KEY on the server and restart it. See docs/clients.md.";
}

const AGENT_PACKAGES = { claude: "@anthropic-ai/claude-code", codex: "@openai/codex" } as const;
/** Install the owner's choice from npm into the state directory. For the Docker image, which ships neither program. */
async function installAgent(runner: string, stateDir: string) {
  if (runner === "gemini" || runner === "antigravity") return { next: googleSetup(runner) };
  if (runner !== "claude" && runner !== "codex") throw new Error("Usage: mentor-agent agent install <claude|codex>");
  const prefix = join(stateDir, "tools");
  await mkdir(prefix, { recursive: true });
  if (process.env.HOME) await mkdir(process.env.HOME, { recursive: true });
  const name = AGENT_PACKAGES[runner];
  const done = await exec("npm", ["install", "--global", "--prefix", prefix, "--no-audit", "--no-fund", `${name}@latest`], stateDir);
  if (!done.ok) throw new Error(`npm could not install ${name}: ${done.out.split("\n").slice(-5).join("\n")}`);
  const command = join(prefix, process.platform === "win32" ? `${runner}.cmd` : `bin/${runner}`);
  const version = await exec(command, ["--version"], stateDir);
  if (!version.ok) throw new Error(`${name} was installed but does not start: ${version.out.split("\n").at(-1)}`);
  const shell = withFolder(startPath, agentFolder(stateDir)) === startPath ? runner : `"${command}"`;
  const restart = serviceInstalled(await service()) ? " Then run: mentor-agent service install" : "";
  return { installed: name, version: version.out, command, next: `Sign in with: ${shell} ${runner === "claude" ? "auth login" : "login --device-auth"}${restart}` };
}

/** Everything from a fresh checkout to a running library. Safe to run again: what is there already is kept. */
async function setup() {
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !args.includes("--yes");
  const questions = asker(interactive), say = (line = "") => process.stdout.write(`${line}\n`);
  const self = async (...rest: string[]) => {
    const ran = await exec(process.execPath, [cliPath, ...rest, "--config", resolve(configPath)], repo);
    if (!ran.ok) throw new Error(ran.out.split("\n").at(-1));
    return JSON.parse(ran.out) as Record<string, unknown>;
  };
  try {
    const path = resolve(configPath), base = dirname(path), exists = existsSync(path);
    const vaultPath = resolve(invocationRoot, positional()[0] ?? join(base, "vaults/personal"));
    const lang = (flag("--lang") ?? (exists ? await vaultLocale(vaultPath) : null) ?? await questions.ask(WORDS.en.lang, systemLang(), (answer) => answer === "en" || answer === "tr")) as Lang;
    if (lang !== "en" && lang !== "tr") throw new Error("--lang must be en or tr.");
    const words = WORDS[lang];
    const guarded = process.platform === "darwin" ? guardedFolder(repo, homedir()) ?? guardedFolder(vaultPath, homedir()) : undefined;
    if (guarded && !args.includes("--no-service")) throw new Error(words.guarded(guarded));

    const from = exists ? "" : flag("--restore") ?? await questions.ask(words.restore, "", (answer) => { try { return !answer || Boolean(parseRemote(answer)); } catch (error) { say((error as Error).message); return false; } });
    const asked = flag("--url") ?? (exists ? "" : await questions.ask(words.url, "", (answer) => { const ok = !answer || publicOrigin(answer) !== null; if (!ok) say(words.badUrl); return ok; }));
    const url = asked ? publicOrigin(asked) : undefined;
    if (url === null) throw new Error(words.badUrl);

    let agent = flag("--agent");
    if (agent !== undefined && ![...RUNNERS, "none"].includes(agent)) throw new Error("--agent must be claude, codex, gemini, antigravity, or none.");
    if (!agent && !exists && !from) {
      const checks = await Promise.all(RUNNERS.map(runner => checkAgent(AgentSchema.parse({ runner }))));
      const found = checks.filter(({ runner, installed, signedIn }) =>
        runner === "gemini" || runner === "antigravity" ? signedIn : installed
      ).map(check => check.runner);
      agent = await questions.ask(words.agent(found.join(", ")), found.find(runner => runner === "claude" || runner === "codex") ?? "none", (answer) => [...RUNNERS, "none"].includes(answer));
    }

    say(`\n${words.vault}`);
    if (from) {
      const back = await self("backup", "restore", from, vaultPath);
      if (!back.restored) { const { github } = parseRemote(from); say(words.key(github ? `, https://github.com/${github}/settings/keys/new` : "")); say(`\n${String(back.key)}`); process.exitCode = 1; return; }
      if (agent) await self("agent", "set", agent === "none" ? "off" : agent);
    } else if (!exists) await self("init", vaultPath, "--lang", lang, ...(flag("--purpose") ? ["--purpose", flag("--purpose")!] : []), ...(agent && agent !== "none" ? ["--agent", agent] : []));
    else if (agent) await self("agent", "set", agent === "none" ? "off" : agent);

    const envFile = join(base, ".env"), secrets = await writeSecrets(envFile, { ...(url ? { url } : {}), ...(flag("--port") ? { port: flag("--port")! } : {}) });
    const missing = await writeCommand(stableNode(process.execPath, process.env.PATH ?? ""), cliPath, path);
    const address = await localAddress(), { stateDir, agent: chosen } = await loadConfig(path);

    let running = false;
    if (args.includes("--no-service")) say(words.noService);
    else {
      say(words.service);
      const since = Date.now();
      try { await self("service", "install"); running = await waitForHealth(address, since); say(running ? words.up : words.down(serverLog(stateDir))); } catch (error) { say((error as Error).message); say(words.noService); }
      if (!running) process.exitCode = 1;
    }

    const kernel = new LifeMentor(await loadConfig(path)), vaultId = notificationsVault(kernel);
    let backedUp = (await new Backups(kernel).status(vaultId)).connected;
    if (!backedUp && (args.includes("--backup") || (interactive && await ghReady() && /^[yeYE]/.test(await questions.ask(words.backup, lang === "tr" ? "h" : "n"))))) {
      try { const made = await connectBackup(kernel, vaultId); backedUp = made.connected && !("problem" in made && made.problem); say(backedUp ? words.backupOn : words.backupOff("mentor-agent backup connect")); } catch (error) { say(words.backupOff((error as Error).message)); }
    }

    const shown = process.env.LIFE_MENTOR_PUBLIC_URL ?? address.replace("127.0.0.1", "localhost"), name = process.platform === "win32" ? "npm run cli --" : "mentor-agent";
    say(`\n${words.open}: ${shown}/studio`);
    // Shown once, in the owner's own terminal. A log of an unattended install only learns where it is.
    say(`${words.password}: ${secrets.made && process.stdout.isTTY ? secrets.secret : words.kept(envFile)}`);
    if (process.env.LIFE_MENTOR_PUBLIC_URL) say(words.tunnel);
    if (chosen) {
      const found = await checkAgent(chosen), signIn = chosen.runner === "claude" ? "claude auth login" : "codex login";
      if (chosen.runner === "gemini" || chosen.runner === "antigravity") { if (!found.signedIn) say(googleSetup(chosen.runner)); }
      else if (!found.installed) say(process.platform === "win32" ? words.install(RUNNER_NAMES[chosen.runner], signIn) : words.installAgent(RUNNER_NAMES[chosen.runner], `mentor-agent agent install ${chosen.runner}`)); else if (!found.signedIn) say(words.signIn(signIn));
    }
    say(`\n${words.later}\n  ${name} status          ${words.status}\n  ${name} update          ${words.update}${backedUp ? "" : `\n  ${name} backup connect  ${words.backupLater}`}`);
    if (missing) say(`\n${words.path(missing)}`);
  } finally { questions.close(); }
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
  return args.filter((arg, index) => !arg.startsWith("--") && !(index > 0 && args[index - 1]!.startsWith("--") && ["--template", "--id", "--every", "--config", "--vaults", "--vault", "--lang", "--purpose", "--agent", "--url", "--port", "--restore", "--keep"].includes(args[index - 1]!)));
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

const starterFolder = (lang: string) => lang === "tr" ? "starter-vault-tr" : "starter-vault";

/** Add the routes and writable fields that newer layouts need to a personal vault in the config. */
async function extendRoutes(id: string, from: number, apply: boolean) {
  const path = resolve(configPath);
  const config = JSON.parse(await readFile(path, "utf8")) as ConfigFile;
  const example = JSON.parse(await readFile(resolve(here, "../../../life-mentor.config.example.json"), "utf8")) as ConfigFile;
  const added = addLayoutRoutes(config.vaults.find((vault) => vault.id === id)!, example.vaults[0]!.routes, from);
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

