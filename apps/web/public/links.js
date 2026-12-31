// The page that connects other computers and their projects.
import { button, call, el, explain, language, text } from "./shared.js";

/** The one command that connects a computer. An address without https needs the owner's say-so on that computer too. */
export function connectCommand(origin, code) {
  const { protocol, hostname } = new URL(origin);
  const here = ["localhost", "127.0.0.1", "[::1]"].includes(hostname), open = protocol !== "https:" && !here;
  return { here, open, line: `curl -fsSL ${origin}/link.mjs | node --input-type=module - connect --server ${origin} --code ${code}${open ? " --allow-http" : ""}` };
}
/** Leaves the folder it is run in out of the notes. */
const EXCLUDE = "node ~/.life-mentor/link.mjs exclude";
/** Opens the folder it is run in for the mentor, until it is stopped. */
export const HOMEWORK = "node ~/.life-mentor/link.mjs homework";

/** A command to run on a computer, with a button that copies it. */
export function command(line) {
  const words = text().links;
  const copy = navigator.clipboard ? button(words.copy, async (event) => {
    const label = event.currentTarget.firstChild;
    try { await navigator.clipboard.writeText(line); label.textContent = words.copied; } catch { /* it can still be selected */ }
  }) : null;
  return el("div", { class: "command" }, el("code", { tabindex: "0" }, line), copy);
}

/** `vault` says which vault is open; `moment` writes a time; `signedOut` leads back to the door. */
export function createLinks({ vault, moment, signedOut }) {
  const words = () => text().links;
  let turn = 0;

  async function open(place) {
    const mine = turn += 1;
    const say = el("div", { "aria-live": "polite" }), list = el("div", {});
    const failed = (target, error) => { if (error.code === "signed_out") return signedOut(error); target.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error))); };
    const connect = button(words().connect, async () => {
      connect.disabled = true;
      try {
        const { code, expiresAt } = await call("POST", "links/code", { vault: vault() });
        const { here, open: plain, line } = connectCommand(location.origin, code);
        say.replaceChildren(el("p", {}, words().run), command(line), el("p", {}, words().once(new Date(expiresAt).toLocaleTimeString(language() === "tr" ? "tr-TR" : "en-GB", { hour: "2-digit", minute: "2-digit" })), here ? ` ${words().here}` : "", plain ? ` ${words().plainHttp}` : ""));
        connect.firstChild.textContent = words().another;
      } catch (error) { failed(say, error); }
      connect.disabled = false;
    }, { class: "button primary" });
    place.replaceChildren(el("h2", {}, words().title), el("p", { class: "lede" }, words().help), el("p", { class: "lede" }, words().stays), el("p", { class: "start" }, connect), say, list);

    const remover = (body) => {
      const spot = el("div", { class: "remove" });
      const offer = () => spot.replaceChildren(button(body.projectId ? words().removeProject : words().removeDevice, () => {
        spot.replaceChildren(el("p", {}, el("strong", {}, words().sure), " ", words().sureHelp), el("div", { class: "row" },
          button(words().remove, async () => { try { show(await call("POST", "links/remove", { vault: vault(), ...body })); } catch (error) { failed(spot, error); } }, { class: "button primary" }), button(words().keep, offer)));
        spot.querySelector("button").focus();
      }));
      offer();
      return spot;
    };
    function show(devices) {
      if (mine !== turn) return;
      if (devices.length === 0) return list.replaceChildren(el("p", { class: "blank" }, words().none));
      list.replaceChildren(...devices.map((device) => el("section", { class: "device" },
        el("h3", {}, device.name), el("p", { class: "quiet" }, words().since(moment(device.createdAt))),
        device.projects.length ? el("ul", { class: "entries" }, device.projects.map((project) => el("li", { class: "linked" },
          el("div", {}, el("strong", {}, project.name), el("small", {}, project.lastAt ? words().last(project.sessions, moment(project.lastAt)) : words().waiting)), remover({ deviceId: device.id, projectId: project.id })))) : el("p", {}, words().noProjects),
        remover({ deviceId: device.id }))), el("p", {}, words().more), command(EXCLUDE));
    }
    try { show(await call("POST", "links", { vault: vault() })); } catch (error) { if (mine === turn) failed(list, error); }
  }
  return { open };
}
