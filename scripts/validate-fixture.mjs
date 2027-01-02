// Clean-install check: init the starter vault in a temp dir, then run doctor and validate through the built CLI.
import { deepStrictEqual } from "node:assert";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repo, "apps/cli/dist/index.js");
const work = await mkdtemp(join(tmpdir(), "life-mentor-fixture-"));

const run = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], {
  cwd: work, encoding: "utf8", env: { ...process.env, INIT_CWD: work, LIFE_MENTOR_CONFIG: join(work, "life-mentor.config.json") }
}));

const runIn = (folder, ...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], {
  cwd: work, encoding: "utf8", env: { ...process.env, INIT_CWD: work, LIFE_MENTOR_CONFIG: join(work, folder, "life-mentor.config.json") }
}));

async function markdown(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await markdown(full, base));
    else if (entry.name.endsWith(".md")) out.push(full.slice(base.length + 1).replaceAll("\\", "/"));
  }
  return out;
}

async function brokenLinks(vault) {
  const files = await markdown(vault);
  const known = new Set(files.map((f) => f.replace(/\.md$/, "")));
  const broken = [];
  for (const file of files) {
    const text = await readFile(join(vault, file), "utf8");
    for (const [, target] of text.matchAll(/\[\[([^\]|#]+)/g)) {
      if (!target.includes("{{") && !known.has(target.trim())) broken.push(`${file} -> ${target}`);
    }
  }
  return broken;
}

try {
  const init = run("init", "vaults/personal");
  if (!init.history) throw new Error("init should keep the history of a new vault");
  if (!init.config.created) throw new Error(`init should create a config: ${JSON.stringify(init)}`);
  const generated = run("doctor");
  if (!generated.ok || !generated.checks[0].path.replaceAll("\\", "/").endsWith("vaults/personal")) throw new Error(`the generated config does not point at the vault: ${JSON.stringify(generated)}`);
  if (run("init", "vaults/personal").config.created) throw new Error("init must not overwrite an existing config");
  for (const template of ["startup", "work"]) {
    const added = run("init", `vaults/${template}`, "--template", template);
    if (added.config.added !== template) throw new Error(`init --template ${template} should add the vault: ${JSON.stringify(added)}`);
    const broken = await brokenLinks(join(work, "vaults", template));
    if (broken.length) throw new Error(`broken wikilinks in the ${template} template: ${broken.join("; ")}`);
  }
  const all = run("validate");
  if (!all.ok) throw new Error(`templates fail validation: ${JSON.stringify(all.issues)}`);
  if (run("vaults").map((vault) => vault.id).join(",") !== "personal,startup,work") throw new Error("init should register every template vault");
  await writeFile(join(work, "life-mentor.config.json"), JSON.stringify({
    version: 1, stateDir: "./state", timezone: "UTC",
    vaults: [{ id: "personal", kind: "personal", path: "./vaults/personal", mode: "read-write", routes: {} }]
  }));
  const doctor = run("doctor");
  const validation = run("validate");
  if (!doctor.ok) throw new Error(`doctor failed: ${JSON.stringify(doctor)}`);
  if (!validation.ok || validation.notes === 0) throw new Error(`validate failed: ${JSON.stringify(validation)}`);
  const migration = run("migrate", "personal");
  if (migration.from !== migration.to || migration.changes.length) throw new Error(`a fresh vault should need no migration: ${JSON.stringify(migration)}`);
  const quiet = run("tick", "--dry-run");
  if (quiet.enabled !== false) throw new Error(`tick should be off without a notifications section: ${JSON.stringify(quiet)}`);
  const plan = run("schedule", "install", "--dry-run", "--config", join(work, "life-mentor.config.json"));
  if (!plan.dryRun || plan.files.length === 0 || !plan.files.some((file) => /(^|[\s"'>])tick([\s"'<]|$)/m.test(file.content))) throw new Error(`schedule dry run looks wrong: ${JSON.stringify(plan)}`);
  const calendar = execFileSync(process.execPath, [cli, "ics", "personal"], { cwd: work, encoding: "utf8", env: { ...process.env, INIT_CWD: work, LIFE_MENTOR_CONFIG: join(work, "life-mentor.config.json") } });
  if (!calendar.startsWith("BEGIN:VCALENDAR") || calendar.includes("BEGIN:VEVENT")) throw new Error("a fresh vault's calendar should be empty");
  const today = run("today", "--json");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today.date) || today.focus !== null) throw new Error(`today looks wrong for a fresh vault: ${JSON.stringify(today)}`);
  try {
    run("brief", "morning-plan");
    throw new Error("brief must refuse while briefs are off");
  } catch (error) {
    if (!String(error.stderr ?? error.message).includes("Briefs are off")) throw error;
  }
  // The vault ID is optional on a one-vault setup and still accepted when given.
  for (const withVault of [[], ["personal"]]) {
    const status = run("rituals", ...withVault);
    if (!Array.isArray(status.rituals)) throw new Error(`rituals without a vault ID looks wrong: ${JSON.stringify(status)}`);
    const agenda = run("agenda", ...withVault, "daily-circle");
    if (agenda.ritual !== "daily-circle") throw new Error(`agenda without a vault ID looks wrong: ${JSON.stringify(agenda)}`);
  }
  const insights = run("insights", "week", "--json");
  if (insights.period.kind !== "week" || insights.days.recorded !== 0 || insights.observations.length !== 0) throw new Error(`a fresh vault should have empty insights: ${JSON.stringify(insights)}`);
  const broken = await brokenLinks(join(work, "vaults/personal"));
  if (broken.length) throw new Error(`broken wikilinks: ${broken.join("; ")}`);

  // Every purpose in both languages gives a valid vault with working links.
  for (const lang of ["en", "tr"]) for (const purpose of ["life", "goals", "career", "learning", "creating"]) {
    const name = `${lang}-${purpose}`;
    const made = runIn(name, "init", `${name}/vault`, "--lang", lang, "--purpose", purpose);
    const check = runIn(name, "validate");
    if (made.lang !== lang || !check.ok) throw new Error(`the ${name} vault is not valid: ${JSON.stringify(check)}`);
    const links = await brokenLinks(join(work, name, "vault"));
    if (links.length) throw new Error(`broken wikilinks in the ${name} vault: ${links.join("; ")}`);
    if (!(await readFile(join(work, name, "vault/system/Method.md"), "utf8")).includes(purpose)) throw new Error(`the ${name} vault does not record its purpose`);
  }

  // A read-only agent and the built CLI should see exactly the same plan.
  const folder = join(work, "tr-learning");
  await writeFile(join(folder, "vault/mentorships/sql.md"), "---\ntype: mentorship\nstatus: active\nai_access: context\nnext_action: Sorguyu dene\n---\n# SQL\n## Yol haritası\n\n## Tekrar\n- [ ] JOIN (1/5) 📅 2000-01-01\n");
  const client = new Client({ name: "mentor-fixture", version: "1" });
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [join(repo, "apps/mcp/dist/stdio.js")], cwd: folder,
      env: { LIFE_MENTOR_CONFIG: join(folder, "life-mentor.config.json"), LIFE_MENTOR_VAULTS: "personal:read" }
    }));
    const result = await client.callTool({ name: "mentor_today", arguments: { vaultId: "personal" } });
    const summary = runIn("tr-learning", "today", "--json");
    deepStrictEqual(summary.mentorships, [{ path: "mentorships/sql.md", title: "SQL", nextAction: "Sorguyu dene", practiceDue: ["JOIN"] }]);
    deepStrictEqual(JSON.parse(result.content[0].text), summary);

    // A second process can read a CLI plan immediately but cannot replay the writer's request.
    const request = { vaultId: "personal", requestId: "fixture-plan-01", kind: "goal", title: "SQL", text: "İki sorgu yaz", sourceDate: "2026-11-01", lang: "tr" };
    await writeFile(join(work, "plan.json"), JSON.stringify(request));
    const preview = runIn("tr-learning", "plan", "preview", "plan.json");
    const apply = () => runIn("tr-learning", "plan", "apply", "plan.json", "--approve");
    const saved = apply();
    deepStrictEqual(saved.afterSha256, preview.afterSha256);
    deepStrictEqual(apply().replayed, true);
    const read = await client.callTool({ name: "note_read", arguments: { vaultId: "personal", path: saved.path } });
    const note = JSON.parse(read.content[0].text);
    deepStrictEqual(note.sha256, saved.afterSha256);
    if (!note.content.includes(request.text) || !note.content.includes("mentor-agent-cli")) throw new Error("Plan provenance missing");
    const blocked = await client.callTool({ name: "plan_apply", arguments: { request, approved: true } });
    deepStrictEqual(blocked.isError, true);

    const weekly = { vaultId: "personal", date: summary.date, requestId: "week-cli-fixture", change: { type: "block", id: "cli", date: summary.date, start: "12:00", minutes: 45 } };
    await writeFile(join(work, "week.json"), JSON.stringify(weekly));
    const weekPreview = runIn("tr-learning", "week", "preview", "week.json");
    deepStrictEqual(runIn("tr-learning", "week", "apply", "week.json").afterSha256, weekPreview.afterSha256);
    const week = runIn("tr-learning", "week");
    deepStrictEqual(week.remainingMinutes, 45);
    const remote = await client.callTool({ name: "week_get", arguments: { vaultId: "personal" } });
    deepStrictEqual(JSON.parse(remote.content[0].text), week);
    deepStrictEqual(runIn("tr-learning", "today", "--json").calendar.sha256, week.sha256);

    const roomPath = "mentorships/sql.md";
    const learning = () => runIn("tr-learning", "learning", "get", roomPath, "--lang", "tr");
    const placement = { vaultId: "personal", roomPath, date: summary.date, requestId: "placement-cli-01", expectedSha256: learning().sha256,
      change: { type: "place", lang: "tr", track: "sql", goalPath: saved.path, answers: ["3", "1"] } };
    await writeFile(join(work, "placement.json"), JSON.stringify(placement));
    const proposed = runIn("tr-learning", "learning", "preview", "placement.json");
    deepStrictEqual(proposed.proposal.start, 1);
    deepStrictEqual(runIn("tr-learning", "learning", "apply", "placement.json").afterSha256, proposed.afterSha256);
    const remotePath = await client.callTool({ name: "learning_get", arguments: { vaultId: "personal", roomPath, lang: "tr" } });
    deepStrictEqual(JSON.parse(remotePath.content[0].text), learning());
    deepStrictEqual(learning().plan.next.allocation, 35);
    const attempt = { ...placement, requestId: "attempt-cli-01", expectedSha256: learning().sha256, change: {
      type: "attempt", id: learning().plan.next.id, phase: "independent", evidence: { source: "statement", note: "I tried the query." }
    } };
    await writeFile(join(work, "attempt.json"), JSON.stringify(attempt));
    const check = runIn("tr-learning", "learning", "preview", "attempt.json");
    deepStrictEqual(runIn("tr-learning", "learning", "apply", "attempt.json").afterSha256, check.afterSha256);
    deepStrictEqual(learning().plan.next.mastery.history[0].result, "unverified");
    const agenda = () => runIn("tr-learning", "agenda", "daily-circle");
    const meeting = { vaultId: "personal", date: summary.date, ritual: "daily-circle", requestId: "meeting-cli-01",
      expectedSha256: agenda().meeting.sha256, next: "Try another query", complete: true };
    await writeFile(join(work, "meeting.json"), JSON.stringify(meeting));
    const close = runIn("tr-learning", "agenda", "preview", "meeting.json");
    deepStrictEqual(runIn("tr-learning", "agenda", "apply", "meeting.json").afterSha256, close.afterSha256);
    deepStrictEqual(agenda().meeting.status, "done");
    const context = runIn("tr-learning", "context", "--goal", saved.path);
    deepStrictEqual(context.notes[0].path, saved.path);
    deepStrictEqual(context.notes.some(n => n.path === roomPath), true);
    const scoped = await client.callTool({ name: "context_bundle", arguments: { vaultId: "personal", goalPath: saved.path } });
    deepStrictEqual(JSON.parse(scoped.content[0].text), context);
  } finally { await client.close(); }

  // A vault and config from before layouts 4 and 5 gain the new shelves and routes and lose nothing.
  const old = join(work, "en-life");
  const configFile = join(old, "life-mentor.config.json");
  const config = JSON.parse(await readFile(configFile, "utf8"));
  const newRoutes = ["companion", "course", "book", "idea", "finance", "mentorship", "lesson"];
  for (const route of newRoutes) delete config.vaults[0].routes[route];
  config.vaults[0].routes.goal.fields = ["status"];
  await writeFile(configFile, JSON.stringify(config));
  for (const path of ["companion", "courses", "books", "ideas", "finances", "mentorships", "lessons", "schedule/Week Themes.md", "state/Open Questions.md"]) await rm(join(old, "vault", path), { recursive: true });
  await writeFile(join(old, "vault/.life-mentor/vault.json"), '{ "specVersion": 1, "layoutVersion": 3, "kind": "personal" }');
  const before = new Map(await Promise.all((await markdown(join(old, "vault"))).map(async (path) => [path, await readFile(join(old, "vault", path), "utf8")])));
  const planned = runIn("en-life", "migrate", "personal");
  if (planned.applied || planned.config.routes.join() !== newRoutes.join() || planned.config.fields.join() !== "goal.area") throw new Error(`the migration plan looks wrong: ${JSON.stringify(planned)}`);
  if (JSON.parse(await readFile(configFile, "utf8")).vaults[0].routes.book) throw new Error("a migration plan must not change the config");
  runIn("en-life", "migrate", "personal", "--apply");
  for (const [path, content] of before) if (await readFile(join(old, "vault", path), "utf8") !== content) throw new Error(`migration changed ${path}`);
  if (!JSON.parse(await readFile(configFile, "utf8")).vaults[0].routes.book) throw new Error("migration should add the new routes");
  if (!runIn("en-life", "validate").ok || runIn("en-life", "migrate", "personal").changes.length) throw new Error("the migrated vault should be valid and up to date");
  process.stdout.write(`fixture ok: ${validation.notes} notes validated\n`);
} finally {
  await rm(work, { recursive: true, force: true });
}
