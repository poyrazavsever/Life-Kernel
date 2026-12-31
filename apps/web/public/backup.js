// The copy of the library in the owner's own repository: whether it is up to date, and what to do when it has stopped.
import { button, call, el, explain, text } from "./shared.js";

/** The repository as a person would name it. */
export const nameOf = (remote) => /^git@github\.com:(.+)\.git$/.exec(remote)?.[1] ?? remote;

export async function showBackup(place, { vault, moment, signedOut, changed }) {
  const words = () => text().backup;
  const failed = (error) => {
    if (error.code === "signed_out") return signedOut(error);
    place.querySelector(".error")?.remove();
    place.append(el("p", { class: "error", role: "alert" }, explain(error)));
  };
  const act = (label, path, body, primary) => button(label, async () => {
    for (const other of place.querySelectorAll("button")) other.disabled = true;
    place.setAttribute("aria-busy", "true");
    try { show(await call("POST", path, { vault: vault(), ...body })); } catch (error) {
      // The copy moved on while the owner was deciding, so the question is asked again with what it holds now.
      if (error.code === "backup_changed") try { show(await call("POST", "backup", { vault: vault() })); } catch { /* the first reason is the one to show */ }
      failed(error);
      for (const other of place.querySelectorAll("button")) other.disabled = false;
    }
    place.removeAttribute("aria-busy");
  }, { class: primary ? "button primary" : "button" });

  function show(view) {
    changed(Boolean(view.problem?.notified));
    const head = el("h2", {}, words().title);
    if (!view.connected) return place.replaceChildren(head, el("p", { class: "lede" }, words().off), el("div", { class: "command" }, el("code", { tabindex: "0" }, "mentor-agent backup connect")));
    const { problem } = view, where = el("p", { class: "quiet" }, words().where(nameOf(view.remote)), view.pushedAt ? ` ${words().last(moment(view.pushedAt))}` : "");
    if (!problem) return place.replaceChildren(head, el("p", { class: "lede" }, words().on), where, act(words().now, "backup/now"));
    if (problem.code === "diverged") {
      const clash = problem.conflicts.length > 0, bring = (keep, label, primary) => act(label, "backup/resolve", { keep, commit: problem.commit }, primary);
      return place.replaceChildren(head, el("div", { class: "stopped", role: "status" }, el("p", {}, el("strong", {}, words().diverged(problem.commits))), el("p", {}, clash ? words().clash : words().clean),
        clash ? el("ul", { class: "list" }, problem.conflicts.map((path) => el("li", {}, path))) : null),
      el("div", { class: "row" }, clash ? [bring("here", words().keepHere, true), bring("backup", words().keepBackup)] : bring("here", words().combine, true)), where);
    }
    place.replaceChildren(head, el("div", { class: "stopped", role: "status" }, el("p", {}, el("strong", {}, words().stopped)), el("p", {}, words().problems[problem.code] ?? words().problems.failed), el("p", { class: "quiet" }, problem.message)), act(words().again, "backup/now", {}, true), where);
  }
  try { show(await call("POST", "backup", { vault: vault() })); } catch (error) { failed(error); }
}
