import { mkdir, mkdtemp, readFile, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { addDeployKey, ensureRepo, type Gh } from "./github.js";
import { agentFolder, guardedFolder, serverLog, servicePlan, stableNode, withFolder } from "./service.js";
import { addToPath, publicOrigin, systemLang, writeSecrets, WORDS } from "./setup.js";
import { update, type Exec } from "./update.js";

const paths = { node: "/usr/bin/node", server: "/home/u/life mentor/apps/mcp/dist/http.js", config: "/home/u/a&b/100%/life-mentor.config.json", stateDir: "/home/u/state", home: "/home/u", path: "/usr/bin:/home/u/.local/bin", uid: 501, user: "u" };

describe("servicePlan", () => {
  it("starts with the machine on Linux, restarts after a crash, and escapes what systemd would expand", () => {
    const plan = servicePlan("linux", paths), unit = plan.files[0]!.content;
    expect(unit).toContain('ExecStart="/usr/bin/node" "/home/u/life mentor/apps/mcp/dist/http.js"');
    expect(unit).toContain('Environment="LIFE_MENTOR_CONFIG=/home/u/a&b/100%%/life-mentor.config.json"');
    expect(unit).toMatch(/Restart=always[\s\S]*WantedBy=default\.target/);
    expect(plan.install.at(-1)!.argv).toEqual(["loginctl", "enable-linger", "u"]);
  });
  it("starts at sign-in on macOS and stays up", () => {
    const plan = servicePlan("darwin", paths), plist = plan.files[0]!.content;
    expect(plist).toContain("<string>/home/u/a&amp;b/100%/life-mentor.config.json</string>");
    expect(plist).toMatch(/<key>RunAtLoad<\/key>\s*<true\/>\s*<key>KeepAlive<\/key>\s*<true\/>/);
    expect(plan.restart).toEqual(["launchctl", "kickstart", "-k", "gui/501/dev.life-mentor.server"]);
  });
  it("needs no administrator on Windows", () => {
    const [script, starter] = servicePlan("win32", { ...paths, node: "C:\\Program Files\\nodejs\\node.exe", stateDir: "C:\\Yazılım\\100%", home: "C:\\Users\\u" }).files;
    expect(script!.content).toContain("chcp 65001 >nul\r\n");
    expect(script!.content).toContain("C:\\Yazılım\\100%%");
    expect(script!.content).toMatch(/:again\r\nif exist .*server\.stop" exit \/b\r\n"C:\\Program Files\\nodejs\\node\.exe"/);
    expect(starter!.path).toMatch(/Startup[\\/]Life Mentor Agent\.vbs$/);
    expect(starter).toMatchObject({ encoding: "utf16le", content: expect.stringMatching(/^\uFEFFCreateObject\("WScript\.Shell"\)\.Run """C:\\Yazılım/) });
  });
});

it("finds a program from `agent install`, after the owner's own, and names the real place of the messages", () => {
  expect(agentFolder("/s", "linux")).toBe(join("/s", "tools", "bin"));
  expect(agentFolder("/s", "win32")).toBe(join("/s", "tools"));
  expect(withFolder("/usr/bin", "/s/tools/bin", ":")).toBe("/usr/bin:/s/tools/bin");
  expect(withFolder("/s/tools/bin:/usr/bin", "/s/tools/bin", ":")).toBe("/s/tools/bin:/usr/bin");
  expect(withFolder("", "/s/tools/bin", ":")).toBe("/s/tools/bin");
  expect(serverLog("/s", "linux")).toBe("journalctl --user -u life-mentor");
  expect(serverLog("/s", "darwin")).toBe(join("/s", "server.log"));
});

it.skipIf(process.platform === "win32")("names Node.js by the path that stays after an update", async () => {
  const root = await mkdtemp(join(tmpdir(), "lm-node-")), cellar = join(root, "Cellar/node/24.1/bin"), bin = join(root, "bin");
  await mkdir(cellar, { recursive: true });
  await mkdir(bin);
  await writeFile(join(cellar, "node"), "");
  await symlink(join(cellar, "node"), join(bin, "node"));
  expect(stableNode(join(cellar, "node"), ["/nowhere", bin].join(delimiter))).toBe(join(bin, "node"));
  expect(stableNode(join(cellar, "node"), "/nowhere")).toBe(join(cellar, "node"));
});

describe("setup", () => {
  it("makes long secrets once, keeps those that exist, and lets only the owner read them", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "lm-env-")), ".env");
    const first = await writeSecrets(file, {});
    expect(first).toEqual({ made: true, secret: expect.stringMatching(/^[\w-]{32}$/) });
    expect(await writeSecrets(file, {})).toEqual({ made: false, secret: first.secret });
    const open = await writeSecrets(file, { url: "https://mentor.example.com" });
    expect(open.made && open.secret !== first.secret).toBe(true);
    expect(await readFile(file, "utf8")).toContain(`LIFE_MENTOR_API_TOKEN=${first.secret}\nLIFE_MENTOR_PUBLIC_URL=https://mentor.example.com\n`);
    if (process.platform !== "win32") expect((await stat(file)).mode & 0o777).toBe(0o600);
  });
  it("checks the address, the language, and the folder", () => {
    expect(publicOrigin("https://mentor.example.com/")).toBe("https://mentor.example.com");
    for (const bad of ["http://mentor.example.com", "https://mentor.example.com/room", "mentor.example.com", "https://a:b@mentor.example.com"]) expect(publicOrigin(bad), bad).toBeNull();
    expect([systemLang("tr_TR.UTF-8"), systemLang("de_DE")]).toEqual(["tr", "en"]);
    expect(Object.keys(WORDS.tr)).toEqual(Object.keys(WORDS.en));
    if (process.platform !== "win32") expect([guardedFolder("/Users/u/Documents/x", "/Users/u"), guardedFolder("/Users/u/Documents2/x", "/Users/u")]).toEqual(["Documents", undefined]);
  });
});

describe("update", () => {
  /** A checkout one commit behind. `fails` says which step does not work on the new version. */
  const fake = (fails: "" | "build" | "start", state = { counted: "0\t1", dirty: "" }) => {
    let head = "old", healthy = 0;
    const steps: string[] = [];
    const run: Exec = async (file, args) => {
      const line = [file, ...args].join(" ");
      steps.push(line);
      if (line.includes("rev-list")) return { ok: true, out: state.counted };
      if (line.includes("status")) return { ok: true, out: state.dirty };
      if (line.includes("merge")) head = "new";
      if (line.includes("reset")) head = "old";
      if (line.includes("rev-parse")) return { ok: true, out: head };
      return { ok: !(line === "npm run build" && fails === "build" && head === "new"), out: "" };
    };
    return { run, steps, start: async () => { healthy += 1; return !(fails === "start" && healthy === 1); }, head: () => head };
  };
  it("builds and hands over to the new version", async () => {
    const { run, start } = fake("");
    expect(await update("/x", start, () => undefined, run)).toEqual({ updated: true, from: "old", to: "new" });
  });
  it.each(["build", "start"] as const)("puts the old version back when the new one fails to %s", async (fails) => {
    const { run, start, steps, head } = fake(fails);
    expect(await update("/x", start, () => undefined, run)).toMatchObject({ updated: false, to: "old", rolledBack: expect.any(String) });
    expect(head()).toBe("old");
    expect(steps.slice(-2)).toEqual(["npm ci --no-audit --no-fund", "npm run build"]);
  });
  it("leaves a changed program alone", async () => {
    for (const state of [{ counted: "0\t1", dirty: " M x" }, { counted: "1\t1", dirty: "" }]) {
      const { run, start, head } = fake("", state);
      await expect(update("/x", start, () => undefined, run)).rejects.toThrow(/changed here/);
      expect(head()).toBe("old");
    }
  });
});

describe("the GitHub repository", () => {
  const github = (visibility: string | null, keys = "") => {
    const calls: string[] = [];
    const run: Gh = async (args) => {
      calls.push(args.join(" "));
      if (args[1] === "view") return visibility ? { ok: true, out: visibility, err: "" } : { ok: false, out: "", err: "GraphQL: Could not resolve to a Repository" };
      return { ok: true, out: args.includes("--jq") ? keys : "", err: "" };
    };
    return { run, calls };
  };
  it("is made private, and a public one is refused", async () => {
    const missing = github(null);
    expect(await ensureRepo("me/notes", true, missing.run)).toBe("created");
    expect(missing.calls.at(-1)).toContain("repo create me/notes --private");
    await expect(ensureRepo("me/notes", false, github(null).run)).rejects.toMatchObject({ code: "invalid" });
    await expect(ensureRepo("me/notes", true, github("PUBLIC").run)).rejects.toMatchObject({ code: "public" });
    expect(await ensureRepo("me/notes", true, github("PRIVATE").run)).toBe("found");
  });
  it("gets the key once", async () => {
    const fresh = github("PRIVATE"), known = github("PRIVATE", "ssh-ed25519 AAAA");
    await addDeployKey("me/notes", "ssh-ed25519 AAAA life-mentor-backup", fresh.run);
    await addDeployKey("me/notes", "ssh-ed25519 AAAA life-mentor-backup", known.run);
    expect([fresh.calls.length, known.calls.length]).toEqual([2, 1]);
    expect(fresh.calls[1]).toContain("read_only=false");
  });
});

describe("the line for the PATH", () => {
  it("fits the shell", () => {
    expect(addToPath("/home/me/.local/bin", "/bin/zsh")).toBe(`echo 'export PATH="/home/me/.local/bin:$PATH"' >> ~/.zshrc`);
    expect(addToPath("/home/me/.local/bin", "/usr/bin/fish")).toBe('fish_add_path "/home/me/.local/bin"');
  });
});
