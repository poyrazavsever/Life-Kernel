import { glyph as icon } from "./glyph.js";
// The page a conversation fills: the way back, meetings, and earlier conversations at the side, and the conversation in the middle.
import { byAge } from "./library.js";
import { el, text } from "./shared.js";

const words = () => text().talk;
const ICON = { onboarding: "wave", "morning-plan": "sun", "daily-circle": "moon", "weekly-review": "week", "monthly-review": "month", "quarterly-review": "flag" };
const recall = () => { try { return localStorage.getItem("chat-side") === "slim"; } catch { return false; } };
const remember = (slim) => { try { localStorage.setItem("chat-side", slim ? "slim" : "wide"); } catch { /* it lasts until the page is left */ } };
/** What stands before a name in the list: a meeting's own drawing, or a speech bubble. */
export const talkIcon = (kind) => ICON[kind] ?? "talk";

/**
 * `link` makes the address of a kind of talk, and `kind` is the open one. `fresh` starts a new conversation and `search`
 * finds earlier ones; without them there is nobody to talk to yet, and the list of conversations is left out.
 */
export function chatPage({ meetings, link, kind, leave, fresh, search, back, listed }) {
  const page = words().page, title = el("h1", {}), scroll = el("div", { class: "chat-scroll", tabindex: "-1" }), under = el("footer", { class: "chat-foot" });
  const list = el("nav", { class: "chat-list", "aria-label": page.menu });
  const show = (open) => { node.classList.toggle("listing", open); menu.setAttribute("aria-expanded", String(open)); };
  const menu = el("button", { type: "button", class: "button square chat-menu", "aria-label": page.menu, title: page.menu, "aria-expanded": "false", onclick: () => show(!node.classList.contains("listing")) }, el("span", {}, icon("menu")));
  const row = (name, label, attributes, tag = "button") => el(tag, { ...(tag === "button" ? { type: "button" } : {}), class: "side-row", title: label, ...attributes }, icon(name), el("span", {}, label));
  const fold = el("button", { type: "button", class: "side-fold", onclick: () => slim(!node.classList.contains("slim")) }, icon("side"));
  function slim(on, keep = true) {
    node.classList.toggle("slim", on);
    fold.setAttribute("aria-expanded", String(!on));
    fold.setAttribute("aria-label", on ? page.unfold : page.fold);
    fold.title = on ? page.unfold : page.fold;
    if (keep) remember(on);
  }

  // ---- looking for a conversation ----
  let talks = [], opened, found = null, waiting, asking = 0;
  const field = el("input", { type: "search", placeholder: page.search, "aria-label": page.search, maxlength: "200", oninput: () => { clearTimeout(waiting); waiting = setTimeout(look, field.value.trim() ? 220 : 0); },
    onkeydown: (event) => { if (event.key === "Escape" && field.value) { event.stopPropagation(); event.preventDefault(); field.value = ""; look(); } } });
  async function look() {
    const mine = asking += 1, query = field.value.trim();
    const answer = query ? await search(query) : null;
    if (mine !== asking) return;
    found = answer;
    draw();
  }
  const seek = search ? el("label", { class: "side-search", title: page.search, onclick: () => { if (node.classList.contains("slim")) { slim(false); field.focus(); } } }, icon("search"), field) : null;

  const nameOf = (talk) => talk.title || (meetings.find(([id]) => id === talk.kind)?.[1] ?? page.untitled);
  const entry = (talk) => el("li", {}, el("a", { class: "side-row", href: listed ? listed(talk.id) : `${link(talk.kind)}/${talk.id}`, "aria-current": talk.id === opened ? "page" : false, title: nameOf(talk) }, icon(talkIcon(talk.kind)),
    el("span", {}, nameOf(talk), talk.found ? el("small", {}, talk.found) : null)));
  function draw() {
    const shown = found ?? talks;
    list.replaceChildren(...(found ? [el("h2", {}, found.length ? page.found(found.length) : page.nothing), el("ul", {}, shown.map(entry))]
      : talks.length ? byAge(talks).flatMap(([group, of]) => [el("h2", {}, page[group]), el("ul", {}, of.map(entry))]) : [el("p", {}, page.none)]));
  }

  const side = el("aside", { class: "chat-side", onclick: (event) => { if (event.target.closest("a, .fresh")) show(false); } },
    el("div", { class: "side-top" }, row(back ? "rooms" : "shelf", back ?? page.back, { onclick: leave, class: "side-row side-back" }), fold),
    fresh ? row("pen", words().fresh, { onclick: fresh, class: "side-row fresh" }) : null, seek,
    el("div", { class: "side-lists" },
      !meetings.length ? null : el("nav", { "aria-label": page.meetings }, el("h2", {}, page.meetings), el("ul", {}, meetings.map(([id, name]) => el("li", {}, row(talkIcon(id), name, { href: link(id), "aria-current": id === kind ? "page" : false }, "a"))))),
      fresh ? list : null));
  const node = el("div", { class: "chat" }, side, el("div", { class: "chat-shade", onclick: () => show(false) }), el("section", { class: "chat-main" }, el("header", { class: "chat-top" }, menu, title), scroll, under));
  slim(recall(), false);
  // The page opens as it was left; only later changes move.
  requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add("moving")));
  return {
    node, title, scroll, under,
    /** Put the cursor in the search for conversations. */
    seek() { if (!seek) return; slim(false); show(true); field.focus(); },
    /** Fill the list of conversations; `open` is the ID of the one on the page. */
    conversations(all, open) { talks = all; opened = open; if (!found) draw(); }
  };
}
