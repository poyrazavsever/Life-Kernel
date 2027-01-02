// A mentorship as a place: its own room to walk in, with the roadmap on the wall, a corner to practise, a desk for homework, and its books.
import { learningPanel } from "./learning.js";
import { command, HOMEWORK } from "./links.js";
import { bind, shelve } from "./library.js";
import { ask, lessonLink, nextStep, roomState } from "./mentorship.js";
import { armchair, desk, WINDOW } from "./scenery.js";
import { button, call, el, explain, icon, text } from "./shared.js";
import { createWorld, standing } from "./world.js";

const words = () => text().rooms;
export const roadLink = (path) => `#/road/${encodeURIComponent(path)}`;
export const deskLink = (path) => `#/desk/${encodeURIComponent(path)}`;
/** How often the room looks whether a homework folder is open. */
const LOOK_MS = 8_000;

export async function findRoom(vault, path) {
  const room = (await call("POST", "mentorships", { vault })).find((candidate) => candidate.path === path);
  if (!room) throw Object.assign(new Error(), { code: "no_room" });
  return room;
}

/** What can be done in the room now, the most useful first. */
export function actsOf({ total, kind, managed, stages, practice: { due, later } }) {
  if (managed && !nextStep(stages)) return ["practice", "exam", "next"];
  if (!total) return ["interview"];
  return [...(due.length ? ["practice", "lesson"] : ["lesson"]), "drill", ...(kind === "software" ? ["homework"] : []), "exam", ...(!due.length && later ? ["practice"] : []), "next"];
}
export const actButtons = (room, canTalk) => actsOf(room).map((act, index) => button(words().acts[act][0], () => ask(room.path, act), { class: `button${index ? "" : " primary"}`, "data-act": act, disabled: !canTalk }));

/** One step; `whole` also shows what it covers and what is made in it. */
function stepItem(step, current, whole) {
  return el("li", { class: step.done ? "done" : current ? "next" : "", "aria-current": current ? "step" : false }, el("i", { "aria-hidden": "true" }),
    el("div", {}, el("span", { class: "visually-hidden" }, `${step.done ? text().room.done : text().room.open}: `), el("span", {}, step.omitted ? step.omitted + " · " + step.text : step.text), whole && step.details?.length ? el("ul", { class: "step-details" }, step.details.map((detail) => el("li", {}, detail))) : null));
}
const isNow = (next, stage, step) => next?.[0] === stage && next[1] === step;
const finished = ({ steps }) => steps.every(({ done }) => done);

/** The whole way, with everything that stands under its steps. */
export function showRoad(place, room, { canTalk, ...host }) {
  const next = nextStep(room.stages);
  const panel = learningPanel(room, { ...host, canTalk }, async () => {
    const fresh = await findRoom(host.vault, room.path);
    host.changed(fresh);
    if (place.isConnected) showRoad(place, fresh, { ...host, canTalk });
  });
  place.replaceChildren(el("section", { class: "road-page" },
    el("header", {}, el("h2", {}, room.title), host.resume && canTalk() ? el("a",{class:"lesson-return",href:lessonLink(room.path,host.resume)},text().talk.open) : null, el("p", {}, room.total ? words().progress(room.done, room.total) : words().noRoadmap)),
    panel, el("ol", { class: "road-stages" }, room.stages.map((stage, index) => el("li", { class: `road-stage${next?.[0] === index ? " now" : ""}${finished(stage) ? " complete" : ""}` },
      el("h3", {}, stage.title || words().roadmap), stage.about ? el("p", { class: "about" }, stage.about) : null, el("ul", { class: "steps" }, stage.steps.map((step, at) => stepItem(step, isNow(next, index, at), true)))))), roomState(room, host),
    room.total && (!room.managed || next) ? el("footer", {}, el("p", { class: "quiet" }, words().roadHelp), button(words().acts.lesson[0], () => ask(room.path, "lesson"), { class: "button primary", disabled: !canTalk() })) : null));
  if (!panel) place.querySelector(".road-stage.now")?.scrollIntoView({ block: "center" });
}

/** Which folders are open on the owner's computers, and how to open one; looked up again while it is on the screen. */
export function showDesk(place, { vault, lost }) {
  const box = el("section", { class: "homework" });
  place.replaceChildren(box);
  async function watch() {
    let desks = [];
    try { desks = await call("POST", "desks", { vault, quiet: true }); } catch (error) { if (lost(error)) return; }
    if (!box.isConnected) return;
    const state = JSON.stringify(desks), { title, open, reads, runs, nothing, how, stop, connect } = words().homework;
    if (box.dataset.state !== state) {
      box.dataset.state = state;
      box.replaceChildren(el("h2", {}, title), ...(desks.length ? [el("ul", { class: "desks" }, desks.map(({ name, device, commands }) => el("li", {}, icon("folder"), el("span", {}, el("strong", {}, open(name, device)), el("small", {}, `${reads} ${commands.length ? runs(commands.join(", ")) : nothing}`))))), el("p", { class: "quiet" }, stop)]
        : [el("p", {}, how), command(HOMEWORK), el("p", { class: "quiet" }, connect, " ", el("a", { class: "link", href: "#/links" }, text().links.tab))]));
    }
    setTimeout(() => { if (box.isConnected) void watch(); }, 5_000);
  }
  void watch();
}

/**
 * The room of one mentorship. `spine` makes the link of a book, `books` gives all of the library's, `active` says whether
 * nothing covers the room, and `changed` is called with the room whenever it was read again.
 */
export function createSubject({ path, vault, catalog, look, name, canTalk, lost, spine, books, active, changed, missing }) {
  const node = el("div", { class: "subject" }, el("p", { class: "quiz-wait", role: "status" }, text().talk.opening));
  let world = null, room = null, desks = [], phase = "day", away = false, closed = false, quieting, looking, asked = 0;

  const standsAt = el("small", {});
  const plate = (title, tag = "h2") => el(tag, { class: "plate" }, title);
  function roadmap() {
    const next = nextStep(room.stages);
    const sheet = (stage, index) => el("li", { class: `sheet-paper${next?.[0] === index ? " now" : ""}${finished(stage) ? " complete" : ""}` }, el("a", { class: "scrolls", href: roadLink(path) },
      el("h3", {}, stage.title || words().roadmap), stage.about ? el("p", { class: "about" }, stage.about) : null, el("ul", { class: "steps" }, stage.steps.map((step, at) => stepItem(step, isNow(next, index, at), isNow(next, index, at))))));
    return el("section", { class: "wall-part road", "data-area": "road", "aria-label": words().roadmap }, el("div", { class: "cork" }, plate(words().roadmap),
      room.total ? el("ol", { class: "papers" }, room.stages.map(sheet)) : el("div", { class: "cork-empty" }, el("a", { class: "button", href: roadLink(path) }, el("span", {}, words().roadmap)), button(words().acts.interview[0], () => ask(path, "interview"), { class: "button primary", disabled: !canTalk() }))));
  }
  function practice({ stand }) {
    const { due, later } = room.practice;
    return el("section", { class: "wall-part corner", "data-area": "practice", "aria-label": words().practice },
      el("div", { class: "notice" }, plate(words().practice), el("div", { class: "scrolls" }, due.length ? el("ul", { class: "topics" }, due.map((topic) => el("li", {}, topic))) : null, el("p", {}, due.length ? words().due(due.length) : later ? words().later(later) : words().noPractice)),
        due.length ? button(words().acts.practice[0], () => ask(path, "practice"), { class: "button small", disabled: !canTalk() }) : null), standing(armchair(), stand, "seat"));
  }
  function homework({ stand }) {
    const open = desks[0], { title, open: says, closed: shut, show } = words().homework;
    return el("section", { class: "wall-part corner", "data-area": "desk", "aria-label": title },
      el("div", { class: "notice" }, plate(title), el("div", { class: "scrolls" }, el("p", { class: open ? "ready" : "" }, open ? says(open.name, open.device) : shut)), el("a", { class: "link", href: deskLink(path) }, show)), standing(desk(), stand, "desk"));
  }
  const shelves = () => {
    const own = new Set([path, ...room.lessons.map((lesson) => lesson.path)]);
    return shelve(bind(books().filter((book) => own.has(book.path)))).reduce(([shelf], { items }) => [{ area: "shelf", items: [...shelf.items, ...items] }], [{ area: "shelf", items: [] }]).filter(({ items }) => items.length);
  };
  const says = () => {
    const { stages, practice: { due }, total, nextAction } = room, next = nextStep(stages);
    return !canTalk() ? words().nobody : !total ? words().hello(name()) : due.length ? words().sayDue(due.length) : next ? words().sayNext(nextAction || stages[next[0]].steps[next[1]].text) : words().sayDone;
  };
  function speak() {
    if (away || !world) return;
    world.say(says());
    world.act("talk");
    clearTimeout(quieting);
    quieting = setTimeout(() => { if (closed) return; world.say(); world.act("idle"); }, 9000);
  }

  function build() {
    const view = el("canvas", { class: "window", width: WINDOW.width, height: WINDOW.height, "aria-hidden": "true" });
    world = createWorld({
      catalog, look, label: room.title, book: spine, active, crowded: () => innerWidth <= 1700,
      words: () => ({ ...text().room, entrance: words().door, empty: words().noBooks, map: words().parts }), areaName: () => words().shelf,
      entrance: el("div", { class: "by-the-door" }, el("div", { class: "nameplate" }, el("strong", {}, room.title), standsAt), view), out: { href: "#/", label: words().out },
      furnish: (size) => [roadmap(), practice(size), ...(room.kind === "software" ? [homework(size)] : [])],
      onCompanion: () => { location.hash = canTalk() ? lessonLink(path) : "#/meet/chat"; }
    });
    node.replaceChildren(world.node, world.tip, world.map);
    world.light(phase);
    world.actor.x = innerWidth <= 820 ? 150 : 330;
    world.act("idle");
    world.live(() => phase === "night");
    world.absent(away);
  }
  function fill() {
    standsAt.textContent = room.status !== "active" ? words().statuses[room.status] ?? room.status : room.total ? words().progress(room.done, room.total) : words().fresh;
    world.fill(shelves());
  }
  /** Read the room again, and draw it only when something in it is different. */
  let shown = "";
  async function load(greet = false) {
    const turn = asked += 1;
    let found;
    try { found = await findRoom(vault, path); } catch (error) {
      if (closed || turn !== asked || lost(error)) return;
      if (error.code === "no_room") return missing();
      if (!world) node.replaceChildren(el("p", { class: "quiz-wait error", role: "alert" }, explain(error)));
      return;
    }
    if (closed || turn !== asked) return;
    room = found;
    if (!world) { build(); void watch(); }
    const state = JSON.stringify([room, desks, canTalk(), shelves().flatMap(({ items }) => items.map(({ key }) => key))]);
    if (state !== shown) { shown = state; fill(); }
    changed(room);
    if (greet) speak();
  }
  async function watch() {
    clearTimeout(looking);
    if (closed || room.kind !== "software") return;
    if (active() && !document.hidden) {
      let found = desks;
      try { found = await call("POST", "desks", { vault, quiet: true }); } catch (error) { if (closed || lost(error)) return; }
      if (closed) return;
      if (JSON.stringify(found) !== JSON.stringify(desks)) { desks = found; fill(); }
    }
    looking = setTimeout(() => void watch(), LOOK_MS);
  }
  void load(true);

  return {
    node, path, load,
    get room() { return room; },
    set(next) { room = next; shown = ""; if (world) fill(); changed(room); },
    /** The window and the wall show the hour; `draw` paints the view on a canvas. */
    light(next, draw) { phase = next; world?.light(next); const view = node.querySelector(".window"); if (view) draw(view); },
    /** While the mentor faces you in a conversation, it is not in the room as well. */
    absent(next) { away = next; world?.absent(next); },
    dress() { if (world && !world.actor.busy) world.act("idle"); },
    close() { closed = true; clearTimeout(quieting); clearTimeout(looking); world?.close(); node.remove(); }
  };
}
