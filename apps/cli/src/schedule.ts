import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export interface SchedulePaths {
  /** Absolute path of the Node.js binary. */
  node: string;
  /** Absolute path of the built CLI. */
  cli: string;
  /** Absolute path of life-mentor.config.json. */
  config: string;
  stateDir: string;
  home: string;
  uid?: number;
}

export interface ScheduleCommand { argv: string[]; allowFailure?: boolean; verbatim?: boolean; /** Try again for a few seconds: launchd needs a moment to let go of a program that was running. */ retry?: boolean }
export interface SchedulePlan {
  platform: NodeJS.Platform;
  files: Array<{ path: string; content: string; encoding?: BufferEncoding }>;
  install: ScheduleCommand[];
  uninstall: ScheduleCommand[];
  status: ScheduleCommand;
  /** What to do when the system has no such scheduler. */
  hint?: string;
  /** What `schedule install` set up before the project was renamed; replaced so reminders do not run twice. */
  legacy: { files: string[]; remove: ScheduleCommand };
}

const TASK = "LifeMentor\\Tick";
const LABEL = "dev.life-mentor.tick";
const OLD_LABEL = "dev.lifekernel.tick";
export const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const systemdQuote = (value: string) => `"${value.replace(/%/g, "%%").replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * The files and commands that run `life-mentor tick` every few minutes with the operating system's own
 * scheduler: Task Scheduler on Windows, launchd on macOS, and a systemd user timer on Linux.
 */
export function schedulePlan(platform: NodeJS.Platform, paths: SchedulePaths, everyMinutes = 5): SchedulePlan {
  if (!Number.isInteger(everyMinutes) || everyMinutes < 1 || everyMinutes > 60) throw new Error("--every must be between 1 and 60 minutes.");
  const lastTick = join(paths.stateDir, "last-tick.json");
  if (platform === "win32") {
    // A wrapper script keeps the task command short and free of nested quoting. The file is UTF-8, but Task
    // Scheduler runs it under the OEM code page (857 on Turkish Windows), which would garble a path such as
    // C:\Yazılım; chcp 65001 makes cmd.exe read the paths as written.
    const script = join(paths.stateDir, "life-mentor-tick.cmd");
    return {
      platform,
      files: [{ path: script, content: `@echo off\r\nchcp 65001 >nul\r\n"${paths.node}" "${paths.cli}" tick --config "${paths.config}" > "${lastTick}" 2>&1\r\n` }],
      install: [{ argv: ["schtasks", "/Create", "/TN", TASK, "/SC", "MINUTE", "/MO", String(everyMinutes), "/TR", `"\\"${script}\\""`, "/F"], verbatim: true }],
      uninstall: [{ argv: ["schtasks", "/Delete", "/TN", TASK, "/F"], allowFailure: true }],
      status: { argv: ["schtasks", "/Query", "/TN", TASK, "/FO", "LIST"] },
      legacy: { files: [join(paths.stateDir, "lifekernel-tick.cmd")], remove: { argv: ["schtasks", "/Delete", "/TN", "LifeKernel\\Tick", "/F"], allowFailure: true } }
    };
  }
  if (platform === "darwin") {
    const plist = join(paths.home, "Library", "LaunchAgents", `${LABEL}.plist`);
    const domain = `gui/${paths.uid ?? 501}`;
    const args = [paths.node, paths.cli, "tick", "--config", paths.config].map((arg) => `    <string>${xml(arg)}</string>`).join("\n");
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
${args}
  </array>
  <key>StartInterval</key>
  <integer>${everyMinutes * 60}</integer>
  <key>RunAtLoad</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${xml(lastTick)}</string>
  <key>StandardErrorPath</key>
  <string>${xml(lastTick)}</string>
</dict>
</plist>
` }],
      install: [{ argv: ["launchctl", "bootout", `${domain}/${LABEL}`], allowFailure: true }, { argv: ["launchctl", "bootstrap", domain, plist] }],
      uninstall: [{ argv: ["launchctl", "bootout", `${domain}/${LABEL}`], allowFailure: true }],
      status: { argv: ["launchctl", "print", `${domain}/${LABEL}`] },
      legacy: { files: [join(paths.home, "Library", "LaunchAgents", `${OLD_LABEL}.plist`)], remove: { argv: ["launchctl", "bootout", `${domain}/${OLD_LABEL}`], allowFailure: true } }
    };
  }
  const units = join(paths.home, ".config", "systemd", "user");
  return {
    platform,
    files: [
      { path: join(units, "life-mentor-tick.service"), content: `[Unit]\nDescription=Life Mentor Agent ritual reminders\n\n[Service]\nType=oneshot\nExecStart=${[paths.node, paths.cli, "tick", "--config", paths.config].map(systemdQuote).join(" ")}\n` },
      { path: join(units, "life-mentor-tick.timer"), content: `[Unit]\nDescription=Check Life Mentor Agent rituals every ${everyMinutes} minutes\n\n[Timer]\nOnCalendar=*:0/${everyMinutes}\nPersistent=true\nAccuracySec=30s\n\n[Install]\nWantedBy=timers.target\n` }
    ],
    install: [{ argv: ["systemctl", "--user", "daemon-reload"] }, { argv: ["systemctl", "--user", "enable", "--now", "life-mentor-tick.timer"] }],
    uninstall: [{ argv: ["systemctl", "--user", "disable", "--now", "life-mentor-tick.timer"], allowFailure: true }],
    status: { argv: ["systemctl", "--user", "status", "life-mentor-tick.timer", "--no-pager"] },
    hint: "Without systemd, add this line with crontab -e instead: */5 * * * * <node> <cli> tick --config <config>",
    legacy: { files: [join(units, "lifekernel-tick.timer"), join(units, "lifekernel-tick.service")], remove: { argv: ["systemctl", "--user", "disable", "--now", "lifekernel-tick.timer"], allowFailure: true } }
  };
}

export function run(command: ScheduleCommand): Promise<{ ok: boolean; output: string }> {
  return new Promise((resolve) => {
    const [file, ...args] = command.argv;
    execFile(file!, args, { windowsHide: true, windowsVerbatimArguments: command.verbatim ?? false, timeout: 30_000 }, (error, stdout, stderr) => {
      resolve({ ok: !error, output: `${stdout}${stderr}`.trim() });
    });
  });
}

/** Install, remove, or inspect the scheduled check. With `dryRun`, only describe what would happen. */
export async function manageSchedule(action: "install" | "uninstall" | "status", plan: SchedulePlan, dryRun: boolean) {
  // Only when its files are there, so a new install never reports a failed command for a task it never had.
  const old = plan.legacy.files.some((file) => existsSync(file)) ? [plan.legacy.remove] : [];
  if (dryRun) return { action, dryRun, files: plan.files, commands: (action === "install" ? [...plan.install, ...old] : action === "uninstall" ? [...plan.uninstall, ...old] : [plan.status]).map((command) => command.argv) };
  if (action === "status") {
    const result = await run(plan.status);
    return { action, installed: result.ok, output: result.output, ...(old.length > 0 ? { note: "A schedule from before the rename exists and still runs. Run schedule install to replace it." } : {}) };
  }
  if (action === "install") for (const file of plan.files) {
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.content, file.encoding ?? "utf8");
  }
  const steps = [];
  for (const command of [...(action === "install" ? plan.install : plan.uninstall), ...old]) {
    let result = await run(command);
    for (let attempt = 0; !result.ok && command.retry && attempt < 10; attempt += 1) { await delay(500); result = await run(command); }
    steps.push({ command: command.argv.join(" "), ok: result.ok, ...(result.ok ? {} : { output: result.output }) });
    if (!result.ok && !command.allowFailure) {
      throw new Error(`${command.argv[0]} failed: ${result.output || "no output"}.${plan.hint ? ` ${plan.hint}` : ""}`);
    }
  }
  for (const file of plan.legacy.files) await rm(file, { force: true });
  if (action === "uninstall") for (const file of plan.files) await rm(file.path, { force: true });
  return { action, ok: true, steps, files: plan.files.map((file) => file.path) };
}
