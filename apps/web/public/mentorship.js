// The hall of the mentorships: a door for each room, and opening a new one. The rooms themselves are in subject.js.
import { door, paper, planks } from "./scenery.js";
import { button, call, el, explain, icon, text } from "./shared.js";
import { drawn, picture } from "./world.js";

const words = () => text().rooms;
const KINDS = ["software", "study", "economy", "life", "blank"];
export const roomLink = (path) => `#/in/${encodeURIComponent(path)}`;
export const lessonLink = (path, id) => `#/lesson/${encodeURIComponent(path)}${id ? `/${id}` : ""}`;
const once = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** The first step that is not done, as [stage, step], or null at the end of the road. */
export function nextStep(stages) {
  for (const [stage, { steps }] of stages.entries()) { const step = steps.findIndex(({ done, omitted }) => !done && !omitted); if (step >= 0) return [stage, step]; }
  return null;
}
const progress = ({ done, total }) => total ? el("span", { class: "road-bar", role: "img", "aria-label": words().progress(done, total) }, el("i", { style: { width: `${Math.round((done / total) * 100)}%` } })) : null;

/** Where the first door of the hall leads: the conversation about the whole life, or the library while nobody can answer. */
export const lifeLink = (canTalk) => canTalk ? "#/talk/chat" : "#/";

/** The hall: the life mentorship, which is always there, a door for each subject, and an empty frame for the next one. */
export async function showHall(place, { vault, lost, canTalk }) {
  place.replaceChildren(el("p", { class: "quiz-wait", role: "status" }, text().talk.opening));
  let rooms = [], problem;
  try { rooms = await call("POST", "mentorships", { vault }); } catch (error) { if (lost(error)) return; problem = explain(error); }
  if (!place.isConnected) return;
  const gate = (room) => el("li", {}, el("a", { class: `gate${room.status === "active" ? "" : " resting"}`, href: roomLink(room.path) }, el("strong", {}, room.title), drawn(door(), 2, { "aria-hidden": "true" }),
    el("span", { class: "gate-note" }, progress(room), el("small", {}, room.status !== "active" ? words().statuses[room.status] ?? room.status : room.practice.due.length ? words().due(room.practice.due.length) : room.total ? words().progress(room.done, room.total) : words().fresh))));
  const life = el("li", {}, el("a", { class: "gate life", href: lifeLink(canTalk()) }, el("strong", {}, words().life), drawn(door(), 2, { "aria-hidden": "true" }), el("span", { class: "gate-note" }, el("small", {}, words().lifeHelp))));
  place.replaceChildren(el("section", { class: "hall", style: { "--paper": picture(paper()), "--planks": picture(planks()) } }, el("header", {}, el("h2", {}, words().title), el("p", {}, words().help), problem ? el("p", { class: "error", role: "alert" }, problem) : null),
    el("ul", { class: "gates" }, life, rooms.map(gate), problem ? null : el("li", {}, el("button", { type: "button", class: "gate new", onclick: () => showNew(place, { vault, lost, canTalk, back: () => showHall(place, { vault, lost, canTalk }) }) }, el("strong", {}, words().add), el("span", { class: "frame", "aria-hidden": "true" }, icon("attach")), el("span", { class: "gate-note" }, el("small", {}, words().addHelp)))))));
}

function showNew(place, { vault, lost, canTalk, back }) {
  const request = once(), problem = el("p", { class: "error", role: "alert" });
  const name = el("input", { type: "text", maxlength: "80", required: true, autocomplete: "off", placeholder: words().names.software });
  const kinds = el("fieldset", { class: "kinds" }, el("legend", {}, words().which), KINDS.map((kind, index) => el("label", {}, el("input", { type: "radio", name: "kind", value: kind, checked: index === 0, onchange: () => { name.placeholder = words().names[kind]; } }), icon(`room-${kind}`), el("span", {}, el("strong", {}, words().kinds[kind][0]), el("small", {}, words().kinds[kind][1])))));
  const open = button(words().open, () => {}, { type: "submit", class: "button primary" });
  const form = el("form", { class: "new-room", onsubmit: async (event) => {
    event.preventDefault();
    const title = name.value.replace(/[[\]|]/g, " ").trim();
    if (!title) return name.focus();
    open.disabled = true;
    problem.textContent = "";
    try {
      const { path } = await call("POST", "mentorship/new", { vault, requestId: request, title, kind: form.querySelector("input[name=kind]:checked").value });
      // The interview starts by itself: that is what the room was opened for.
      if (canTalk()) { wanted = "interview"; location.hash = lessonLink(path); } else location.hash = roomLink(path);
    } catch (error) { open.disabled = false; if (!lost(error)) problem.textContent = explain(error); }
  } }, el("h2", {}, words().add), kinds, el("label", { class: "field" }, words().name, name), el("p", { class: "quiet" }, words().then), problem, el("div", { class: "row" }, button(words().back, back), open));
  place.replaceChildren(form);
  name.focus();
}

/** What a button in a room asked for; the conversation takes it when it opens. */
let wanted = "";
export const takeAct = () => { const act = wanted; wanted = ""; return act; };

/** Go into the room's conversation with what a button asks for. */
export function ask(path, act) { wanted = act; location.hash = lessonLink(path); }

/** Whether the room is open, rests, or is finished; it stands under the roadmap. */
export function roomState(room, { vault, lost, changed }) {
  const box = el("section", { class: "room-settings" }), problem = el("p", { class: "error", role: "alert" });
  async function set(status) {
    try { room = await call("POST", "mentorship/set", { vault, path: room.path, requestId: once(), status }); problem.textContent = ""; changed(room); draw(); box.querySelector("[aria-pressed=true]")?.focus(); } catch (error) {
      if (!lost(error)) problem.textContent = explain(error);
    }
  }
  function draw() {
    box.replaceChildren(el("h3", {}, words().status), el("div", { class: "choices", role: "group", "aria-label": words().status }, ["active", "paused", "done"].map((id) => el("button", { type: "button", class: "choice", "aria-pressed": String(room.status === id), onclick: () => { if (room.status !== id) void set(id); } }, words().statuses[id]))), problem);
  }
  draw();
  return box;
}
