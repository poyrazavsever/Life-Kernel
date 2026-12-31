// The small list over the composer: things to add, commands, notes, and models. The keyboard stays where it was.
import { el, icon } from "./shared.js";

let count = 0;

/** Items are { icon, label, hint, checked, run }. Only one list is open at a time; `owner` is the control the keyboard is on. */
export function createPopup() {
  const id = `popup-${count += 1}`, title = el("p", { class: "popup-title" }), list = el("ul", { role: "listbox", id });
  const node = el("div", { class: "popup", hidden: true, onpointerdown: (event) => { event.preventDefault(); } }, title, list);
  let items = [], at = 0, owner = null, kind = "";
  const outside = (event) => { if (!node.contains(event.target) && !owner?.contains(event.target)) close(); };
  function mark(next) {
    at = (next + items.length) % items.length;
    [...list.children].forEach((row, index) => { row.setAttribute("aria-selected", String(index === at)); });
    list.children[at]?.scrollIntoView({ block: "nearest" });
    owner?.setAttribute("aria-activedescendant", `${id}-${at}`);
  }
  function close() {
    if (node.hidden) return;
    node.hidden = true;
    kind = "";
    document.removeEventListener("pointerdown", outside, true);
    for (const name of ["aria-activedescendant", "aria-controls"]) owner?.removeAttribute(name);
    owner?.setAttribute("aria-expanded", "false");
    owner = null;
  }
  function pick(index) { const { run } = items[index]; close(); run(); }
  function open(name, control, heading, next, empty = "") {
    if (owner && owner !== control) close();
    items = next; owner = control; kind = name;
    title.textContent = next.length ? heading : empty;
    list.setAttribute("aria-label", heading);
    list.replaceChildren(...next.map((item, index) => el("li", { role: "option", id: `${id}-${index}`, class: item.checked ? "checked" : "", onpointermove: () => { if (at !== index) mark(index); }, onclick: () => pick(index) },
      item.icon ? typeof item.icon === "string" ? icon(item.icon) : item.icon : null, el("span", {}, el("strong", {}, item.label), item.hint ? el("small", {}, item.hint) : null), item.checked ? icon("check") : null)));
    if (node.hidden) document.addEventListener("pointerdown", outside, true);
    node.hidden = false;
    node.dataset.kind = name;
    control.setAttribute("aria-expanded", "true");
    control.setAttribute("aria-controls", id);
    if (next.length) mark(Math.max(0, next.findIndex(({ checked }) => checked))); else control.removeAttribute("aria-activedescendant");
  }
  return {
    node, open, close,
    kind: () => kind,
    /** Take a key while the list is open; true when it was used. */
    key(event) {
      if (node.hidden) return false;
      if (event.key === "Escape") close();
      else if (!items.length) return false;
      else if (event.key === "ArrowDown") mark(at + 1);
      else if (event.key === "ArrowUp") mark(at - 1);
      else if (event.key === "Enter" || event.key === "Tab") pick(at);
      else return false;
      event.preventDefault();
      event.stopPropagation();
      return true;
    }
  };
}
