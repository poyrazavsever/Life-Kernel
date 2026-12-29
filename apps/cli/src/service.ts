import { existsSync, realpathSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { run, systemdQuote, xml, type SchedulePlan } from "./schedule.js";

export interface ServicePaths { node: string; server: string; config: string; stateDir: string; home: string; path: string; uid?: number; user?: string }
export interface ServicePlan extends SchedulePlan { restart?: string[] }

const LABEL = "dev.life-mentor.server";
const UNIT = "life-mentor.service";
const none = { files: [], remove: { argv: [], allowFailure: true } };

/**
 * The files and commands that keep the server running: started with the machine or the user's sign-in, and again after a
 * crash. It runs as the user, never as root, so it finds the user's own sign-in to Claude Code or Codex.
 */
export function servicePlan(platform: NodeJS.Platform, paths: ServicePaths): ServicePlan {
  const log = join(paths.stateDir, "server.log");
  // The server sends reminders itself, so no separate schedule is needed. PATH is where the agent's program is found.
  const env = { LIFE_MENTOR_CONFIG: paths.config, LIFE_MENTOR_SCHEDULER: "on", PATH: paths.path };
  if (platform === "win32") {
    // Task Scheduler needs administrator rights to start something at sign-in; the Startup folder does not.
    const script = join(paths.stateDir, "life-mentor-server.cmd"), stop = join(paths.stateDir, "server.stop");
    const starter = join(paths.home, "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "Life Mentor Agent.vbs");
    const cmd = (value: string) => value.replaceAll("%", "%%");
    return {
      platform,
      files: [
        { path: script, content: ["@echo off", "chcp 65001 >nul", ...Object.entries(env).map(([key, value]) => `set "${key}=${cmd(value)}"`), ":again", `if exist "${cmd(stop)}" exit /b`, `"${cmd(paths.node)}" "${cmd(paths.server)}" >> "${cmd(log)}" 2>&1`, "ping -n 6 127.0.0.1 >nul", "goto again", ""].join("\r\n") },
        // UTF-16 with a byte order mark is the only encoding in which Windows Script Host reads every letter of a path.
        { path: starter, content: `\uFEFFCreateObject("WScript.Shell").Run """${script}""", 0, False\r\n`, encoding: "utf16le" }
      ],
      install: [{ argv: ["wscript.exe", starter] }], uninstall: [], status: { argv: ["cmd.exe", "/c", "if", "exist", script, "(exit 0)", "else", "(exit 1)"] }, legacy: none
    };
  }
  if (platform === "darwin") {
    const plist = join(paths.home, "Library", "LaunchAgents", `${LABEL}.plist`), domain = `gui/${paths.uid ?? 501}`;
    return {
      platform,
      files: [{ path: plist, content: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(paths.node)}</string>
    <string>${xml(paths.server)}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
${Object.entries(env).map(([key, value]) => `    <key>${key}</key>\n    <string>${xml(value)}</string>`).join("\n")}
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>ThrottleInterval</key>
  <integer>10</integer>
  <key>StandardOutPath</key>
  <string>${xml(log)}</string>
  <key>StandardErrorPath</key>
  <string>${xml(log)}</string>
</dict>
</plist>
` }],
      install: [{ argv: ["launchctl", "bootout", `${domain}/${LABEL}`], allowFailure: true }, { argv: ["launchctl", "enable", `${domain}/${LABEL}`], allowFailure: true }, { argv: ["launchctl", "bootstrap", domain, plist], retry: true }],
      uninstall: [{ argv: ["launchctl", "bootout", `${domain}/${LABEL}`], allowFailure: true }],
      status: { argv: ["launchctl", "print", `${domain}/${LABEL}`] },
      restart: ["launchctl", "kickstart", "-k", `${domain}/${LABEL}`], legacy: none
    };
  }
  return {
    platform,
    files: [{ path: join(paths.home, ".config", "systemd", "user", UNIT), content: `[Unit]
Description=Life Mentor Agent
StartLimitIntervalSec=0

[Service]
ExecStart=${[paths.node, paths.server].map(systemdQuote).join(" ")}
${Object.entries(env).map(([key, value]) => `Environment=${systemdQuote(`${key}=${value}`)}`).join("\n")}
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
` }],
    // Lingering starts the user's services with the machine, before anyone signs in.
    install: [{ argv: ["systemctl", "--user", "daemon-reload"] }, { argv: ["systemctl", "--user", "enable", UNIT] }, { argv: ["systemctl", "--user", "restart", UNIT] }, { argv: ["loginctl", "enable-linger", ...(paths.user ? [paths.user] : [])], allowFailure: true }],
    uninstall: [{ argv: ["systemctl", "--user", "disable", "--now", UNIT], allowFailure: true }],
    status: { argv: ["systemctl", "--user", "is-active", UNIT] },
    hint: "This system has no systemd for users. Use Docker (docs/self-hosting.md), or start apps/mcp/dist/http.js with your own service manager.",
    restart: ["systemctl", "--user", "restart", UNIT], legacy: none
  };
}

/** Where `life-mentor agent install` puts the programs it installs. npm has no bin folder of its own on Windows. */
export const agentFolder = (stateDir: string, platform: NodeJS.Platform = process.platform) => platform === "win32" ? join(stateDir, "tools") : join(stateDir, "tools", "bin");

/** The PATH with a folder at its end, so a program the owner installed themselves still comes first. */
export const withFolder = (path: string, folder: string, separator: string = delimiter) => path.split(separator).includes(folder) ? path : [path, folder].filter(Boolean).join(separator);

/** Where the server's messages are: systemd keeps them in its journal, elsewhere they go to a file. */
export const serverLog = (stateDir: string, platform: NodeJS.Platform = process.platform) => platform === "linux" ? "journalctl --user -u life-mentor" : join(stateDir, "server.log");

/** A path to Node.js that stays when it is updated: a package manager's own folder carries the version and disappears. */
export function stableNode(execPath: string, path: string): string {
  const real = (file: string) => { try { return realpathSync(file); } catch { return undefined; } };
  const own = real(execPath);
  for (const folder of path.split(delimiter).filter(Boolean)) {
    const candidate = join(folder, process.platform === "win32" ? "node.exe" : "node");
    if (own && real(candidate) === own) return candidate;
  }
  return execPath;
}

/** Folders macOS keeps background programs out of, unless the owner allows it. */
export const guardedFolder = (path: string, home: string) => ["Desktop", "Documents", "Downloads", "Library/Mobile Documents", "Library/CloudStorage"].find((folder) => path.startsWith(`${join(home, folder)}/`));

/** The server writes its process ID here, so it can be stopped where there is no service manager. */
async function stopByPid(stateDir: string): Promise<void> {
  const pid = await readFile(join(stateDir, "server.json"), "utf8").then((text) => (JSON.parse(text) as { pid?: number }).pid, () => undefined);
  if (pid) try { process.kill(pid); } catch { /* already gone */ }
}

export async function stopWindows(stateDir: string): Promise<void> {
  await writeFile(join(stateDir, "server.stop"), "");
  await stopByPid(stateDir);
  // The script looks for the file after its pause of five seconds.
  await delay(6_500);
  await rm(join(stateDir, "server.stop"), { force: true });
}

export const serviceInstalled = (plan: ServicePlan) => plan.files.every((file) => existsSync(file.path));

export async function restartService(plan: ServicePlan, stateDir: string): Promise<void> {
  // On Windows the script starts the server again by itself.
  if (!plan.restart) return stopByPid(stateDir);
  const result = await run({ argv: plan.restart });
  if (!result.ok) throw new Error(`${plan.restart[0]} failed: ${result.output || "no output"}.`);
}

export interface Health { ok: boolean; version?: string; startedAt?: string }
export async function askHealth(address: string): Promise<Health> {
  try {
    const answer = await fetch(new URL("/health", address), { signal: AbortSignal.timeout(4_000) });
    const body = await answer.json() as { ok?: boolean; service?: string; version?: string; startedAt?: string };
    return { ok: answer.ok && body.ok === true && body.service === "life-mentor", ...(body.version ? { version: body.version } : {}), ...(body.startedAt ? { startedAt: body.startedAt } : {}) };
  } catch { return { ok: false }; }
}

/** Wait until a server that started after `since` answers. */
export async function waitForHealth(address: string, since: number, seconds = 40): Promise<boolean> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await delay(500)) {
    const health = await askHealth(address);
    if (health.ok && health.startedAt && Date.parse(health.startedAt) >= since) return true;
  }
  return false;
}
