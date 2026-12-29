// Builds the live demo into demo/dist: the real web app, with the answers of a real server recorded from an invented library.
// Run `npm run build` first. Usage: node scripts/build-demo.mjs
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LifeMentor, loadConfig, OwnerLibrary, PendingWrites } from "@life-mentor/core";
import { COMPANION, CONTENT } from "../demo/content.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), ".."), out = join(repo, "demo", "dist");
const work = await realpath(await mkdtemp(join(tmpdir(), "life-mentor-demo-")));
const HOUR = 3_600_000, started = new Date();
const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const day = (n) => { const date = new Date(started); date.setHours(12); date.setDate(date.getDate() + n); return iso(date); };
const sunday = day((7 - started.getDay()) % 7 || 7);

async function record(lang) {
  const root = join(work, lang), content = CONTENT[lang]({ day });
  execFileSync(process.execPath, [join(repo, "apps/cli/dist/index.js"), "init", join(root, "personal"), "--lang", lang, "--config", join(root, "life-mentor.config.json")], { cwd: work, stdio: "ignore", env: { ...process.env, INIT_CWD: work, LIFE_MENTOR_CONFIG: join(root, "life-mentor.config.json") } });
  const kernel = new LifeMentor(await loadConfig(join(root, "life-mentor.config.json"))), vault = join(root, "personal"), vaultId = kernel.config.vaults[0].id;
  const library = new OwnerLibrary(kernel), pending = new PendingWrites(kernel);

  for (const [index, { path, type, area, at, fields = {}, source = "user statement", body }] of content.notes.entries()) {
    const front = { id: `demo-${index}`, type, status: "active", area, privacy: "personal", ai_access: "context", created: day(at), updated: day(at), source, source_date: day(at), ...fields };
    await mkdir(dirname(join(vault, path)), { recursive: true });
    await writeFile(join(vault, path), `---\n${Object.entries(front).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n")}\n---\n\n${body}`, "utf8");
    const time = new Date(started.getTime() + at * 24 * HOUR);
    await utimes(join(vault, path), time, time);
  }
  const git = (...args) => execFileSync("git", ["-c", "user.name=demo", "-c", "user.email=demo@localhost", "-c", "commit.gpgSign=false", "-C", vault, ...args], { stdio: "ignore" });
  git("add", "--all");
  git("commit", "--quiet", "-m", "demo");

  const times = new Map();
  let count = 0;
  const request = async ({ route, path, create, section, body, hoursAgo = 0 }) => {
    const requestId = `demo-${lang}-${String(count += 1).padStart(4, "0")}`, base = { requestId, vaultId, route, source: "daily circle", sourceDate: day(0) };
    times.set(requestId, new Date(started.getTime() - hoursAgo * HOUR).toISOString());
    if (create) return { ...base, operation: "create", title: create, body };
    return { ...base, operation: "update_section", targetPath: path, section, expectedSha256: (await kernel.readNote(vaultId, path)).sha256, body };
  };
  const client = { client: { id: "room", name: "Codex" } };
  const write = async (change) => kernel.applyWrite({ ...await request(change), approved: true }, client);

  const known = new Map();
  /** Everything the web app can ask for right now. Notes that did not change since an earlier state are left out. */
  const look = async () => {
    const { books, areas } = await library.books(vaultId), notes = {};
    for (const { path } of books) {
      const note = await library.open(vaultId, path), written = JSON.stringify(note);
      if (known.get(path) !== written) notes[path] = note;
      known.set(path, written);
    }
    const { changes } = await library.changes(vaultId), full = [];
    for (const change of changes) full.push({ ...await library.change(vaultId, change.requestId), at: times.get(change.requestId) ?? change.at, undoable: false });
    return { books, areas, notes, changes: full };
  };

  for (const change of content.earlier) await write(change);
  const states = [await look()];
  for (const change of content.circle) await write(change);
  const wish = await request(content.wish);
  await pending.propose(wish, client);
  states.push(await look());
  const waiting = await pending.list(vaultId);
  await pending.decide(vaultId, [wish.requestId], true);
  const accepted = await look();
  // Declining leaves the library as it was after the circle.
  states.push(accepted, { ...states[1], notes: Object.fromEntries(Object.keys(accepted.notes).map((path) => [path, states[1].notes[path] ?? states[0].notes[path]])) });
  return { today: day(0), sunday, companion: { ...COMPANION, purposes: ["career", "learning"] }, states, pending: waiting, talk: content.talk };
}

// What a link to the demo shows in a chat or a post. These readers need the picture's full address.
const SITE = "https://poyrazavsever.github.io/life-mentor-agent/";
const CARD = [["property", "og:title", "Life Mentor Agent"], ["property", "og:description", "A pixel companion that remembers your life, in a library you own."], ["property", "og:type", "website"], ["property", "og:url", SITE], ["property", "og:image", `${SITE}social.png`], ["property", "og:image:width", "1280"], ["property", "og:image:height", "640"], ["name", "twitter:card", "summary_large_image"]]
  .map(([kind, name, content]) => `<meta ${kind}="${name}" content="${content}">`).join("\n");
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";
try {
  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, "data"), { recursive: true });
  for (const lang of ["en", "tr"]) {
    const text = JSON.stringify(await record(lang));
    // The recording must not carry anything from the machine that made it.
    if (text.includes(work) || text.includes(repo)) throw new Error("The recording contains a path of this machine.");
    await writeFile(join(out, "data", `${lang}.json`), text, "utf8");
  }
  for (const [folder, page] of [["room", "room.html"], ["studio", "index.html"]]) {
    const html = await readFile(join(repo, "apps/web/public", page), "utf8");
    await cp(join(repo, "apps/web/public"), join(out, folder), { recursive: true });
    await rm(join(out, folder, "room.html"), { force: true });
    for (const file of ["demo.js", "demo.css"]) await cp(join(repo, "demo", file), join(out, folder, file));
    await writeFile(join(out, folder, "index.html"), html.replace("<meta charset=\"utf-8\">", `$&\n<meta http-equiv="Content-Security-Policy" content="${POLICY}">\n${CARD}`)
      .replace("<script type=\"module\"", "<link rel=\"stylesheet\" href=\"demo.css\">\n<script type=\"module\" src=\"demo.js\"></script>\n$&"), "utf8");
  }
  await cp(join(repo, "assets/brand/social.png"), join(out, "social.png"));
  await writeFile(join(out, "index.html"), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Life Mentor Agent</title>\n${CARD}\n<link rel="icon" href="room/favicon.ico">\n<meta http-equiv="refresh" content="0; url=room/">\n</head>\n<body><a href="room/">Open the demo</a></body>\n</html>\n`, "utf8");
  await writeFile(join(out, ".nojekyll"), "", "utf8");
  console.log(`The demo is in ${out}. Look at it with: npx --yes http-server demo/dist, or any static file server.`);
} finally { await rm(work, { recursive: true, force: true }); }
