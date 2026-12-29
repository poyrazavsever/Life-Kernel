/* global process, console, fetch */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const icons = {
  feat: "✨", fix: "🐛", docs: "📝", style: "💄", perf: "⚡️",
  refactor: "♻️", test: "✅", ci: "👷", chore: "🔨",
  "chore(deps)": "⬆️", "chore(release)": "🔖"
};
const labels = { feat: "enhancement", fix: "bug", docs: "documentation", test: "tests", ci: "github_actions", "chore(deps)": "dependencies" };

export function titleFor(subject) {
  const match = /^(?:(\S+) )?([a-z]+)(\([a-z0-9]+(?:-[a-z0-9]+)*\))?!?: (\S.*)$/u.exec(subject);
  if (!match || !Object.hasOwn(icons, match[2]) || /[.\s]$/.test(subject) || /[\r\n]/.test(subject)) {
    throw new Error("Use type(scope): describe the change without a final period. See CONTRIBUTING.md.");
  }
  const [, prefix, type, scope = ""] = match;
  const key = type + scope;
  const icon = icons[key] ?? icons[type];
  if (prefix && prefix.replaceAll("\uFE0F", "") !== icon.replaceAll("\uFE0F", "")) {
    throw new Error("Use " + icon + " for " + key + " or omit the emoji.");
  }
  return { title: prefix ? subject : icon + " " + subject, label: labels[key] ?? labels[type] };
}

async function checkPullRequest() {
  const { pull_request: pr, repository } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const { title, label } = titleFor(pr.title);
  console.log("Suggested merge title:", title);
  if (pr.head.repo?.full_name !== repository.full_name || pr.user.type === "Bot" || !process.env.GITHUB_TOKEN) return;
  const send = async (path, method, data) => {
    const response = await fetch(process.env.GITHUB_API_URL + "/repos/" + repository.full_name + path, {
      method, headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error("GitHub returned " + response.status);
  };
  if (title !== pr.title) await send("/pulls/" + pr.number, "PATCH", { title });
  if (label && !pr.labels.some(item => item.name === label)) {
    await send("/issues/" + pr.number + "/labels", "POST", { labels: [label] });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv[2] === "--pr") await checkPullRequest();
    else if (process.argv[2] === "--commit") {
      const file = process.argv[3];
      const message = readFileSync(file, "utf8");
      const subject = message.split(/\r?\n/, 1)[0];
      if (!/^(Merge |Revert "|fixup! |squash! )/.test(subject)) {
        const { title } = titleFor(subject);
        if (subject !== title) {
          writeFileSync(file, title + message.slice(subject.length));
        }
      }
    } else console.log(titleFor(process.argv.slice(2).join(" ")).title);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
