// Mentorship rooms: the hall with a door for each, opening a new one, and the room itself with the roadmap on its wall.
import { dressed, OUTFITS } from "./companion.js";
import { createCompany, speak } from "./company.js";
import { command, HOMEWORK } from "./links.js";
import { door, paper, planks } from "./scenery.js";
import { button, call, el, explain, icon, text } from "./shared.js";
import { drawn, picture } from "./world.js";

const words = () => text().rooms;
const KINDS = ["software", "study", "economy", "life", "blank"], TEACHING = ["balanced", "examples", "questions", "practice", "brief"];
export const roomLink = (path) => `#/in/${encodeURIComponent(path)}`;
export const lessonLink = (path, id) => `#/lesson/${encodeURIComponent(path)}${id ? `/${id}` : ""}`;
const once = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** The first step that is not done, as [stage, step], or null at the end of the road. */
export function nextStep(stages) {
  for (const [stage, { steps }] of stages.entries()) { const step = steps.findIndex(({ done }) => !done); if (step >= 0) return [stage, step]; }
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

/** The room: the companion in its clothes, the roadmap on the wall, and the lessons on a board. */
export async function showRoom(place, path, { vault, lost, canTalk, catalog, look, phase, noteLink, name }) {
  let room, company;
  place.replaceChildren(el("p", { class: "quiz-wait", role: "status" }, text().talk.opening));
  const fail = (error) => { if (!lost(error)) place.replaceChildren(el("p", { class: "quiz-wait error", role: "alert" }, explain(error))); };
  try { room = (await call("POST", "mentorships", { vault })).find((candidate) => candidate.path === path); } catch (error) { return fail(error); }
  if (!room) return fail({ code: "no_room" });
  if (!place.isConnected) return;

  const act = (which, primary) => button(words().acts[which][0], () => { wanted = which; location.hash = lessonLink(path); }, { class: `button${primary ? " primary" : ""}`, disabled: !canTalk() });
  async function set(change) {
    try { room = await call("POST", "mentorship/set", { vault, path, requestId: once(), ...change }); draw(false); place.querySelector(`[data-set="${Object.keys(change)[0]}"] [aria-pressed=true]`)?.focus(); } catch (error) {
      if (!lost(error)) place.querySelector(".room-problem").textContent = explain(error);
    }
  }
  const choices = (key, all, names) => el("div", { class: "choices", role: "group", "aria-label": words()[key], "data-set": key }, all.map((id) => el("button", { type: "button", class: "choice", "aria-pressed": String(room[key] === id), onclick: () => { if (room[key] !== id) void set({ [key]: id }); } }, names[id])));

  const homework = el("section", { class: "mentor-part homework" });
  /** Which folders are open on the owner's computers, looked up again while the room is on the screen. */
  async function watch() {
    let desks = [];
    try { desks = await call("POST", "desks", { vault, quiet: true }); } catch (error) { if (lost(error)) return; }
    if (!homework.isConnected) return;
    const state = JSON.stringify(desks), { title, open, reads, runs, nothing, how, stop, connect } = words().homework;
    if (homework.dataset.state !== state) {
      homework.dataset.state = state;
      homework.replaceChildren(el("h3", {}, title), ...(desks.length ? [el("ul", { class: "desks" }, desks.map(({ name, device, commands }) => el("li", {}, icon("folder"), el("span", {}, el("strong", {}, open(name, device)), el("small", {}, `${reads} ${commands.length ? runs(commands.join(", ")) : nothing}`))))), el("p", { class: "quiet" }, stop)]
        : [el("p", {}, how), command(HOMEWORK), el("p", { class: "quiet" }, connect, " ", el("a", { class: "link", href: "#/links" }, text().links.tab))]));
    }
    setTimeout(() => { if (homework.isConnected) void watch(); }, 5_000);
  }

  function draw(enter) {
    const { stages, practice, lessons, total, done } = room, next = nextStep(stages), begun = total > 0, due = practice.due.length;
    if (!company) company = createCompany({ catalog, look: () => dressed(look(), room.outfit), phase, title: "" }); else company.act("idle");
    const says = !canTalk() ? words().nobody : !begun ? words().hello(name()) : due ? words().sayDue(due) : next ? words().sayNext(room.nextAction || stages[next[0]].steps[next[1]].text) : words().sayDone;
    const paperOf = ({ title, steps }, index) => el("li", { class: `sheet-paper${next?.[0] === index ? " now" : ""}${steps.every((step) => step.done) ? " complete" : ""}` }, el("h3", {}, title || words().roadmap), el("ul", {}, steps.map((step, at) => {
      const now = next?.[0] === index && next[1] === at;
      return el("li", { class: step.done ? "done" : now ? "next" : "", "aria-current": now ? "step" : false }, el("i", { "aria-hidden": "true" }), el("span", {}, el("span", { class: "visually-hidden" }, `${step.done ? text().room.done : text().room.open}: `), step.text));
    })));
    place.replaceChildren(el("section", { class: "mentor", "data-light": phase, style: { "--paper": picture(paper()), "--planks": picture(planks()) } },
      el("header", { class: "mentor-top" }, el("a", { class: "button square", href: "#/rooms", "aria-label": words().all, title: words().all }, el("span", {}, icon("left"))), el("h2", {}, room.title), begun ? el("p", {}, words().progress(done, total)) : null),
      el("div", { class: "mentor-self" }, el("div", { class: "mentor-says" }, speak(says, enter ? 700 : 0)), company.node,
        el("div", { class: "mentor-acts" }, !begun ? act("interview", true) : [due ? act("practice", true) : null, act("lesson", !due), room.kind === "software" ? act("homework") : null, act("exam"), due || !practice.later ? null : act("practice"), act("next")], el("a", { class: "link", href: canTalk() ? lessonLink(path) : "#/meet/chat" }, canTalk() ? words().talk : words().invite))),
      el("div", { class: "mentor-wall" },
        el("section", { class: "cork", "aria-label": words().roadmap }, el("h2", {}, words().roadmap), begun ? el("ol", { class: "papers" }, stages.map(paperOf)) : el("p", { class: "cork-empty" }, words().noRoadmap)),
        due || practice.later ? el("section", { class: "mentor-part" }, el("h3", {}, words().practice), due ? el("ul", { class: "topics" }, practice.due.map((topic) => el("li", {}, topic))) : null, practice.later ? el("p", { class: "quiet" }, words().later(practice.later)) : null) : null,
        room.kind === "software" ? homework : null,
        el("section", { class: "mentor-part" }, el("h3", {}, words().shelf), el("ul", { class: "list" }, [{ path, title: words().note, status: "" }, ...lessons].map((lesson, index) => el("li", {}, el("a", { href: noteLink(lesson.path) }, el("i", { "data-color": index ? "green" : "red", "aria-hidden": "true" }), el("span", {}, lesson.title, lesson.status === "active" && index ? el("small", {}, words().unfinished) : null)))))),
        el("section", { class: "mentor-part" }, el("h3", {}, words().settings), el("p", { class: "label" }, words().teaching), choices("teaching", TEACHING, words().teachings), el("p", { class: "label" }, words().outfit), choices("outfit", Object.keys(OUTFITS), words().outfits),
          el("p", { class: "label" }, words().status), choices("status", ["active", "paused", "done"], words().statuses), el("p", { class: "room-problem error", role: "alert" })))));
    if (enter) company.enter(true); else company.settle();
  }
  draw(true);
  if (room.kind === "software") void watch();
}
