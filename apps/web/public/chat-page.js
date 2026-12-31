// The page a conversation fills: the list of meetings and conversations at the side, and the conversation in the middle.
import { byAge } from "./library.js";
import { button, el, icon, text } from "./shared.js";

const words = () => text().talk;

/**
 * `link` makes the address of a kind of talk, and `kind` is the open one. `fresh` starts a new conversation; without it
 * there is nobody to talk to yet, and the list of conversations is left out.
 */
export function chatPage({ meetings, link, kind, leave, fresh }) {
  const page = words().page, title = el("h1", {}), scroll = el("div", { class: "chat-scroll", tabindex: "-1" }), under = el("footer", { class: "chat-foot" }), list = el("nav", { class: "chat-list", "aria-label": page.menu });
  const show = (open) => { node.classList.toggle("listing", open); menu.setAttribute("aria-expanded", String(open)); };
  const menu = el("button", { type: "button", class: "button square chat-menu", "aria-label": page.menu, title: page.menu, "aria-expanded": "false", onclick: () => show(!node.classList.contains("listing")) }, el("span", {}, icon("menu")));
  const side = el("aside", { class: "chat-side", onclick: (event) => { if (event.target.closest("a, .fresh")) show(false); } },
    el("button", { type: "button", class: "chat-back", onclick: leave }, "\u2039 ", page.back),
    fresh ? button(words().fresh, fresh, { class: "button primary fresh" }) : null,
    el("nav", { "aria-label": page.meetings }, el("h2", {}, page.meetings), el("ul", {}, meetings.map(([id, name]) => el("li", {}, el("a", { href: link(id), "aria-current": id === kind ? "page" : false }, name))))),
    fresh ? list : null);
  const node = el("div", { class: "chat" }, side, el("div", { class: "chat-shade", onclick: () => show(false) }), el("section", { class: "chat-main" }, el("header", { class: "chat-top" }, menu, title), scroll, under));
  return {
    node, title, scroll, under,
    /** Fill the list of conversations; `open` is the ID of the one on the page. */
    conversations(talks, open) {
      list.replaceChildren(...(talks.length ? byAge(talks).flatMap(([group, of]) => [el("h2", {}, page[group]), el("ul", {}, of.map((talk) => el("li", {},
        el("a", { href: `${link(talk.kind)}/${talk.id}`, "aria-current": talk.id === open ? "page" : false, title: talk.title || false }, talk.title || (meetings.find(([id]) => id === talk.kind)?.[1] ?? page.untitled)))))]) : [el("p", {}, page.none)]));
    }
  };
}
