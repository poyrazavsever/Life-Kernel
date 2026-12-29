import assert from "node:assert/strict";
import test from "node:test";
import { titleFor } from "./title.mjs";

test("format a squash title and suggest existing labels", () => {
  assert.deepEqual(titleFor("feat(room): add voice"), { title: "✨ feat(room): add voice", label: "enhancement" });
  assert.equal(titleFor("🐛 fix: keep edits").title, "🐛 fix: keep edits");
  assert.equal(titleFor("chore(deps): bump SDK").label, "dependencies");
  assert.equal(titleFor("chore(release): publish v2").title, "🔖 chore(release): publish v2");
  assert.equal(titleFor("refactor(link-client)!: change payload").title, "♻️ refactor(link-client)!: change payload");
  assert.equal(titleFor("⚡ perf: speed up indexing").label, undefined);
});
test("reject ambiguous, mismatched or multiline titles", () => {
  for (const title of ["changes", "fix(Web): login", "fix: ", "feat: new.", "fix: one\ntwo", "✨ docs: update", "other: unknown", "constructor: invalid"]) {
    assert.throws(() => titleFor(title));
  }
});

test("the hook preserves the body and refuses an invalid title", async (t) => {
  const { mkdtempSync, readFileSync, rmSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { spawnSync } = await import("node:child_process");
  const { execPath } = await import("node:process");
  const dir = mkdtempSync(join(tmpdir(), "mentor-title-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, "COMMIT_EDITMSG");
  const check = () => spawnSync(execPath, [".github/scripts/title.mjs", "--commit", file]).status;
  writeFileSync(file, "docs: explain setup\n\nCloses #123\n");
  assert.equal(check(), 0);
  assert.equal(readFileSync(file, "utf8"), "📝 docs: explain setup\n\nCloses #123\n");
  writeFileSync(file, "updates");
  assert.equal(check(), 1);
});
