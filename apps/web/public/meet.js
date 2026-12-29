// Starting to talk when nobody answers in the room yet: put an agent here, or go on in an AI app the owner already uses.
import { appLinks } from "./library.js";
import { speak } from "./company.js";
import { button, call, el, explain, text } from "./shared.js";

const HELP = { antigravity: "https://antigravity.google/docs/sdk/quickstart/", claude: "https://code.claude.com/docs/en/setup", codex: "https://developers.openai.com/codex/cli" };
const SIGN_IN = { claude: "claude auth login", codex: "codex login" };
const mark = (id) => id === "gemini" || id === "antigravity" ? el("strong", { "aria-hidden": "true" }, id === "gemini" ? "✦" : "△") : el("img", { src: id === "claude" ? "brand-claude.svg" : "brand-openai.svg", alt: "", width: 26, height: 26 });

/** `prompt` is what an app should be asked; `begin` runs once an agent is in the room. */
export async function showMeet(place, { intro, prompt, begin, signedOut }) {
  const words = () => text().meet;
  const here = el("div", { class: "here", "aria-live": "polite" }, el("p", { class: "quiet" }, words().checking));
  const copy = navigator.clipboard ? button(words().copy, async (event) => {
    const label = event.currentTarget.firstChild;
    try { await navigator.clipboard.writeText(prompt); label.textContent = words().copied; } catch { /* the sentence can still be selected */ }
  }, { class: "button small" }) : null;
  place.replaceChildren(el("div", { class: "speech" }, speak(intro, 900)), here,
    el("h3", {}, words().elsewhere), el("p", {}, words().elsewhereHelp),
    el("div", { class: "brands" }, appLinks(prompt).map(({ id, name, href }) => el("a", { class: `brand ${id}`, href, ...(href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, mark(id), el("span", {}, el("strong", {}, name), el("small", {}, words().opens))))),
    el("details", {}, el("summary", {}, words().notOpened), el("div", { class: "command" }, el("code", { tabindex: "0" }, prompt), copy)));

  async function check() {
    let found;
    try { found = await call("POST", "agent", {}); } catch (error) {
      if (error.code === "signed_out") return signedOut(error);
      return here.replaceChildren(el("p", { class: "quiet" }, explain(error)));
    }
    if (!found.choice || found.chosen) return here.replaceChildren(...(found.chosen ? [el("p", { class: "quiet" }, words().otherVault)] : []));
    const problem = el("p", { class: "error", role: "alert" });
    const choices = found.agents.map(({ runner, name, installed, signedIn }) => {
      if (!installed) return el("a", { class: `brand ${runner} away`, href: HELP[runner], target: "_blank", rel: "noopener noreferrer" }, mark(runner), el("span", {}, el("strong", {}, name), el("small", {}, words().notInstalled)));
      if (!signedIn) return el("div", { class: `brand ${runner} away` }, mark(runner), el("span", {}, el("strong", {}, name), el("small", {}, SIGN_IN[runner] ? words().notSignedIn : words().key, " ", el("code", {}, SIGN_IN[runner] ?? "LIFE_MENTOR_GEMINI_API_KEY"))));
      return el("button", { type: "button", class: `brand ${runner}`, onclick: async (event) => {
        for (const other of here.querySelectorAll("button")) other.disabled = true;
        event.currentTarget.querySelector("small").textContent = words().coming;
        try { await call("POST", "agent/choose", { runner }); await begin(); } catch (error) {
          if (error.code === "signed_out") return signedOut(error);
          await check();
          here.append(el("p", { class: "error", role: "alert" }, explain(error)));
        }
      } }, mark(runner), el("span", {}, el("strong", {}, name), el("small", {}, words().ready)));
    });
    const all = found.agents.every(({ installed, signedIn }) => installed && signedIn);
    here.replaceChildren(el("h3", {}, words().here), el("p", {}, words().hereHelp), el("div", { class: "brands" }, choices), problem, ...(all ? [] : [button(words().again, () => { here.replaceChildren(el("p", { class: "quiet" }, words().checking)); void check(); }, { class: "button small" })]));
  }
  await check();
}
