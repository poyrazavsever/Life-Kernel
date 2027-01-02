// The library room: a world to walk in, with everything else opening as a window over it.
import { glyph } from "./glyph.js";
import { createDashboard } from "./dashboard.js";
import { weekButton, openWeek } from "./week.js";
import { compose, normalizeLook, paint } from "./companion.js";
import { bind, breakable, colorOf, follow, light, news, nextMeeting, shelve, sizeOf, spread } from "./library.js";
import { showBackup } from "./backup.js";
import { createBook } from "./book.js";
import { createCompany } from "./company.js";
import { createLinks } from "./links.js";
import { createMap } from "./map.js";
import { parseMarkdown, plain } from "./markdown.js";
import { showMeet } from "./meet.js";
import { COVERS, PATTERNS, spine as drawSpine, WINDOW, windowView } from "./scenery.js";
import { chatPage } from "./chat-page.js";
import { button, call, door as signInDoor, el, explain, icon, language, setLanguage, text } from "./shared.js";
import { colored, languageOf } from "./code.js";
import { lessonLink, roomLink, showHall, takeAct } from "./mentorship.js";
import { openQuiz } from "./quiz.js";
import { bookMoves, pageTurn, setSound, soundOn } from "./sound.js";
import { keep, openStudio } from "./studio.js";
import { actButtons, createSubject, deskLink, findRoom, roadLink, showDesk, showRoad } from "./subject.js";
import { createTalk, TALKS } from "./talk.js";
import { createWorld } from "./world.js";

/** How often the room looks for new books. */
const REFRESH_MS = 10_000;
/** The server answers a search with at most this many books. */
const MOST_HITS = 40;
const app = document.getElementById("app");
const state = { catalog: null, vault: undefined, vaults: [], version: "", books: [], areas: {}, companion: null, now: "", rituals: [], query: "", arrivals: [], fresh: new Set(), base: "#/", home: "#/", ready: false, agent: null, ears: false, interview: false };
/** The library, and the mentorship room that covers it while one stands in there. `state.home` is the address of the one in sight. */
let world = null, subject = null;
const queue = [];
const words = () => text().room;
const locale = () => language() === "tr" ? "tr-TR" : "en-GB";

// ---- names and dates ----

const kindName = (type) => words().types[type] ?? (type ? type[0].toLocaleUpperCase(locale()) + type.slice(1).replaceAll("-", " ") : words().types.note);
const areaName = (area) => state.areas[area] ?? words().areas[area] ?? (area ? area[0].toLocaleUpperCase(locale()) + area.slice(1).replaceAll("-", " ") : words().unsorted);
const statusName = (status) => words().statuses[status] ?? status;
const titleOf = (book) => /^\d{4}-\d{2}-\d{2}$/.test(book.title) ? day(book.title) : book.title || words().untitled;
const local = (date) => new Date(`${date}T12:00:00`);
function day(date, options = { day: "numeric", month: "long", year: "numeric" }) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return date;
  return local(date.slice(0, 10)).toLocaleDateString(locale(), options);
}
const moment = (at) => new Date(at).toLocaleString(locale(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
function monthName(month) {
  const name = local(`${month}-01`).toLocaleDateString(locale(), { month: "long", year: "numeric" });
  return name[0].toLocaleUpperCase(locale()) + name.slice(1);
}
function writerName(by) {
  if (!by || by === "web-studio") return words().you;
  if (by === "static-token") return words().api;
  // A connected computer: "link:<computer>/<project>". Neither name can contain a slash.
  if (by.startsWith("link:")) return by.slice(5).split("/").reverse().join(", ");
  return by.replace(/^token:/, "");
}

// ---- addresses: the part after # stays in the browser, so no note name reaches a server log ----

const noteLink = (path) => `#/note/${encodeURIComponent(path)}`;
const talkLink = (kind) => `#/talk/${kind}`;
const meetLink = (kind) => `#/meet/${kind}`;
const mapLink = (key) => key ? `#/map/${encodeURIComponent(key)}` : "#/map";
const volumeLink = (key) => `#/volume/${encodeURIComponent(key)}`;
const changesLink = (path) => path ? `#/changes/${encodeURIComponent(path)}` : "#/changes";
function address() {
  const [, view = "", rest = "", which = ""] = location.hash.split("/");
  try { return { view, key: decodeURIComponent(rest), which }; } catch { return { view: "", key: "", which: "" }; }
}

// ---- books ----

/** The link of one book: its title is tooled into the leather, and the drawing goes behind it. */
function spine(item, { width, height }, extra = "") {
  const volume = item.kind === "volume", locked = item.book?.locked, color = colorOf(item.type), fresh = state.fresh.has(item.key);
  const title = volume ? monthName(item.month) : titleOf(item.book), kind = kindName(item.type);
  return el("a", {
    class: `spine ${extra}${item.closed ? " closed" : ""}${locked ? " locked" : ""}${volume ? " volume" : ""}${width >= 46 ? " thick" : ""}${fresh ? " fresh" : ""}`, href: volume ? volumeLink(item.key) : noteLink(item.key),
    "data-color": color, "data-key": item.key, "data-title": title, "data-kind": `${kind}, ${areaName(item.area)}${locked ? `, ${words().lockedShort}` : ""}`,
    style: { width: `${width}px`, height: `${height}px`, "--title": (COVERS[color] ?? COVERS.brown)[4] },
    "aria-label": `${title}, ${kind}${locked ? `, ${words().lockedShort}` : ""}${fresh ? `, ${words().arrivals}` : ""}`
  }, el("span", {}, language() === "tr" ? breakable(title) : title));
}

function drawShelves() { world?.fill(shelve(bind(state.books))); }

// ---- by the door: window, latest books, and the meeting sign ----

/** The window: the sun climbs and sinks through the day, and the moon does at night. */
function drawWindow() {
  const canvas = document.querySelector(".window");
  if (!canvas || !state.now) return;
  const hour = Number(state.now.slice(11, 13)) + Number(state.now.slice(14, 16)) / 60, phase = light(hour);
  world?.light(phase);
  const view = windowView(phase, phase === "night" ? ((hour + 3) % 24) / 9 : (hour - 6) / 15);
  paint(canvas, view);
  subject?.light(phase, (other) => paint(other, view));
}

function drawSign() {
  const place = document.querySelector(".sign-place");
  if (!place) return;
  const meeting = nextMeeting(state.rituals, state.now.slice(0, 10));
  const key = meeting ? `${meeting.id} ${meeting.state} ${meeting.dueAt} ${state.now.slice(0, 10)} ${language()}` : "";
  if (place.dataset.shown === key) return;
  place.dataset.shown = key;
  if (!meeting) return void place.replaceChildren();
  const waiting = meeting.state !== "upcoming", today = meeting.dueAt.slice(0, 10) === state.now.slice(0, 10);
  const when = waiting ? (meeting.state === "due" ? words().meetingNow : words().meetingWaiting) : `${today ? "" : `${day(meeting.dueAt, { weekday: "short" })} `}${meeting.dueAt.slice(11, 16)}`;
  const [name] = words().meetings[meeting.id];
  place.replaceChildren(el("button", { type: "button", class: `sign${waiting ? " waiting" : ""}`, onclick: () => showMeeting(meeting) }, el("strong", {}, when), el("span", {}, name)));
}

function showMeeting(meeting) { location.hash = (canTalk() ? talkLink : meetLink)(meeting.id); }

// ---- the way into a conversation ----

/** The companion lives in one vault, so it only talks there. */
const canTalk = () => Boolean(state.agent?.home);
const openTalk = () => showMeeting({ id: state.interview ? "onboarding" : "chat" });
/** The bar over the world: who lives here, and the meeting whose time it is. */
const calendarButton = path => weekButton(state, path, () => refresh(true));
function drawBar() {
  const place = document.querySelector(".invite");
  if (!place) return;
  const talk = text().talk, meeting = nextMeeting(state.rituals, state.now.slice(0, 10));
  const due = meeting && meeting.state !== "upcoming" && !state.interview ? meeting : null;
  document.querySelector('.hud [data-focus="links"] .badge').hidden = !state.backupStopped;
  const face = document.querySelector(".portrait canvas"), look = JSON.stringify(state.companion);
  if (face.dataset.shown !== look) {
    face.dataset.shown = look;
    paint(face, compose(state.catalog, normalizeLook(state.catalog, state.companion?.look)), { x: 8, y: 8, width: 32, height: 32 });
    document.querySelector(".portrait strong").textContent = state.companion?.name || words().studio;
  }
  const inside = subject?.room, key = JSON.stringify([language(), state.week, state.interview, due?.id, subject?.path, inside && [inside.total, inside.kind, inside.practice], canTalk()]);
  if (place.dataset.shown === key) return;
  place.dataset.shown = key;
  if (subject) {
    // In a mentorship room the bar holds what can be done there.
    const out = el("button", { type: "button", class: "button square", "aria-label": text().rooms.out, title: text().rooms.out, onclick: () => { location.hash = "#/"; } }, el("span", {}, icon("left")));
    return void place.replaceChildren(out, ...calendarButton(subject.path), el("a", { class: "button", href: roadLink(subject.path) }, el("span", {}, text().rooms.roadmap)), ...(inside ? actButtons(inside, canTalk()) : []), ...(inside?.total && canTalk() ? [el("a", { class: "button", href: lessonLink(inside.path) }, el("span", {}, talk.open))] : []), ...(inside && !canTalk() ? [el("a", { class: "button", href: meetLink("chat") }, el("span", {}, text().rooms.invite))] : []));
  }
  place.replaceChildren(el("a", { class: "button", href: "#/" }, el("span", {}, language() === "tr" ? "Bugün" : "Today")), el("button", { type: "button", class: "button primary", onclick: openTalk }, el("span", {}, state.interview ? talk.meet : talk.open)),
    ...calendarButton(), ...(due ? [el("button", { type: "button", class: "button due", onclick: () => showMeeting(due) }, el("span", {}, words().meetings[due.id][0]))] : []));
}

/** What the companion did in the background, and the way to have it tidy now. */
function showTidy(problem = "") {
  const place = document.querySelector(".tidying");
  if (!place) return;
  if (!canTalk()) return place.replaceChildren();
  const talk = text().talk, { tidy, tidying } = state.agent;
  place.replaceChildren(el("div", { class: "tidy" }, el("p", {}, tidying ? talk.tidying : tidy ? tidy.error ? talk.tidyFailed(moment(tidy.at)) : talk.tidied(moment(tidy.at), plain(tidy.text)) : talk.tidyHelp),
    tidying || state.interview ? null : button(talk.tidyNow, async () => {
      try { await call("POST", "tidy", { lang: language() }); state.agent.tidying = true; showTidy(); } catch (error) {
        if (error.code === "signed_out") return door(explain(error));
        showTidy(explain(error));
      }
    })), ...(problem ? [el("p", { class: "error", role: "alert" }, problem)] : []));
}

const phase = () => light(Number(state.now.slice(11, 13)));
/** The meetings that can be opened beside a conversation; the interview only until it is done. */
const meetings = () => [...(state.interview ? [["onboarding", text().talk.onboarding]] : []), ...TALKS.filter((kind) => words().meetings[kind]).map((kind) => [kind, words().meetings[kind][0]])];
const conversation = createTalk({
  vault: () => state.vault, overview: () => state.overview,
  pin: address => { globalThis.history.replaceState(null,"",address); state.base=address; },
  render: (blocks) => render(blocks), company: () => ({ catalog: state.catalog, look: () => state.companion?.look, phase: phase() }), phase, meetings, agent: () => state.agent, ears: () => state.ears, books: () => state.books.filter(({ locked }) => !locked).sort((a, b) => b.touched - a.touched).map((book) => ({ path: book.path, title: titleOf(book), kind: kindName(book.type) })), locale, leave: () => leave("sheet"), refresh: () => refresh(), name: () => state.companion?.name || words().studio,
  signedOut: (error) => door(explain(error))
});

const connections = createLinks({ vault: () => state.vault, moment, signedOut: (error) => door(explain(error)) });

const latest = () => bind(state.books).sort((a, b) => b.touched - a.touched || a.key.localeCompare(b.key)).slice(0, 7);
function drawArrivals() {
  document.querySelector(".arrivals .books")?.replaceChildren(...state.arrivals.map((item) => {
    const size = { width: item.kind === "volume" ? 40 : 34, height: 112 - 8 * (sizeOf(item.key) % 3) }, link = spine(item, size, "small"), back = el("canvas", { "aria-hidden": "true" });
    paint(back, drawSpine({ width: size.width / 2, height: size.height / 2, color: link.dataset.color, pattern: spread(item.key) % PATTERNS, volume: item.kind === "volume" }));
    link.prepend(back);
    return link;
  }));
}
/** The companion is in one place at a time: in the room, or facing you in a conversation. */
const seat = () => {
  const talking = /^#\/(talk|meet|lesson)/.test(state.base);
  world?.absent((talking || state.home !== "#/") && !world.actor.busy);
  subject?.absent(talking);
};
const night = () => light(Number(state.now.slice(11, 13))) === "night";

/** Carry what came to its shelf, one book at a time, or all together when there are many. */
async function deliver() {
  const here = world;
  // While you talk the conversation covers the room, so the books wait until you are back.
  if (!here || here.actor.busy || !queue.length || state.base !== "#/library") return;
  here.actor.busy = true;
  seat();
  while (queue.length && here === world) {
    const batch = queue.length > 3 ? queue.splice(0) : queue.splice(0, 1);
    const [{ item, isNew }] = batch;
    await here.carry(colorOf(item.type), item.area, () => {
      const items = new Map(bind(state.books).map((entry) => [entry.key, entry]));
      for (const { item: { key } } of batch) state.fresh.add(key);
      const placed = batch.flatMap(({ item: { key } }) => items.has(key) ? [items.get(key)] : []).reverse();
      state.arrivals = [...placed, ...state.arrivals.filter(({ key }) => !placed.some((entry) => entry.key === key))].slice(0, 7);
      drawArrivals();
      drawShelves();
      for (const { key } of placed) here.find(key)?.classList.add("landing");
    });
    if (here !== world) return;
    if (batch.length > 1) here.say(words().shelvedMany(batch.length));
    else {
      const title = item.kind === "volume" ? `${kindName(item.type)}, ${monthName(item.month)}` : titleOf(item.book);
      here.say(el("a", { href: item.kind === "volume" ? volumeLink(item.key) : noteLink(item.key) }, isNew ? words().shelved(title) : words().updated(title)));
    }
    here.act("talk");
    await here.wait(2200);
    here.act("idle");
    await here.wait(3000);
    here.say();
  }
  here.actor.busy = false;
  seat();
}

// ---- windows: a sheet over the world, and a book over everything ----

/** Put `children` in one of the two windows and open it. `.sheet` holds what the bar opens, `.volume-window` a book. */
function openWindow(layer, kind, label, children) {
  let dialog = app.querySelector(`dialog.${layer}`);
  if (!dialog) {
    dialog = el("dialog", {
      oncancel: (event) => { event.preventDefault(); leave(layer); }, onclick: (event) => { if (event.target === dialog) leave(layer); },
      // Some browsers close a window on a second Escape without asking.
      onclose: () => { if (dialog.dataset.open) leave(layer); }
    });
    app.append(dialog);
  }
  dialog.className = `${layer} ${kind}`;
  dialog.setAttribute("aria-label", label);
  dialog.replaceChildren(el("div", { class: "leaf" }, el("div", { class: "pages", tabindex: "-1" }, children), el("button", { type: "button", class: "button square shut", "aria-label": words().close, title: words().close, onclick: () => leave(layer) }, el("span", {}, kind === "chat-window" ? glyph("close") : icon("close")))));
  dialog.dataset.open = "yes";
  if (!dialog.open) dialog.showModal();
  dialog.querySelector(".pages").focus({ preventScroll: true });
  return dialog.querySelector(".pages");
}
function shut(layer) {
  const dialog = app.querySelector(`dialog.${layer}`);
  if (!dialog) return;
  delete dialog.dataset.open;
  dialog.close();
  dialog.remove();
}
/** Closing a window leads to the address of what is under it. */
function leave(layer) {
  if (layer === "volume-window") { bookMoves(); location.hash = state.base; if (!["note", "volume"].includes(address().view)) shut(layer); } else if (layer === "quiz-window") location.hash = state.base; else {
    if (state.base === "#/character") void keep();
    location.hash = state.home;
  }
}
let quieting;
function speakOnce(...parts) {
  if (!world || world.actor.busy || state.home !== "#/") return;
  world.say(...parts);
  world.act("talk");
  clearTimeout(quieting);
  const here = world;
  quieting = setTimeout(() => { if (here.actor.busy) return; here.say(); here.act("idle"); }, 6000);
}

const TAGS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "code", "table", "thead", "tbody", "tr", "th", "td", "hr", "strong", "em", "s", "mark"]);
/** Turn parsed Markdown into elements. Only the tags above, links to other books, and web and mail links exist. */
function render(nodes) {
  return nodes.map((node) => {
    if (typeof node === "string") return node;
    const children = render(node.children);
    if (node.tag === "book") {
      const book = follow(state.books, node.target);
      return book ? el("a", { href: noteLink(book.path) }, children) : el("span", { class: "missing" }, children);
    }
    if (node.tag === "a") return el("a", { href: node.href, target: "_blank", rel: "noopener noreferrer" }, children);
    if (node.tag === "pre" && node.language) return el("pre", {}, el("code", {}, colored(node.children[0].children[0], languageOf(node.language))));
    if (node.tag === "table") return el("div", { class: "wide", tabindex: "0" }, el("table", {}, children));
    if (node.tag === "li" && node.done !== undefined) return el("li", { class: `task${node.done ? " done" : ""}` }, el("span", { class: "visually-hidden" }, `${node.done ? words().done : words().open}: `), children);
    if (!TAGS.has(node.tag)) return el("span", {}, children);
    // The book's title is the only first-level heading on the page.
    return el(node.tag === "h1" ? "h2" : node.tag, node.start ? { start: node.start } : {}, children);
  });
}

const bookList = (books) => el("ul", { class: "list" }, books.map((book) => el("li", {}, el("a", { href: noteLink(book.path) }, el("i", { "data-color": colorOf(book.type), "aria-hidden": "true" }), el("span", {}, titleOf(book), book.locked ? el("small", { class: "lock" }, words().lockedShort) : null)))));

let opening = 0;
async function showNote(path) {
  const turn = opening += 1;
  let note;
  try { note = await call("POST", "note", { vault: state.vault, path }); } catch (error) {
    if (turn !== opening) return;
    if (error.code === "signed_out") return door(explain(error));
    return void openWindow("volume-window", "note-card", words().title, [el("p", { role: "alert" }, explain(error))]);
  }
  if (turn !== opening) return;
  const blocks = parseMarkdown(note.body);
  if (blocks[0]?.tag === "h1") blocks.shift();
  const facts = words().facts;
  const fact = (name, value) => value ? [el("dt", {}, name), el("dd", {}, value)] : [];
  const folder = /^(.*)\/\d{4}-\d{2}-\d{2}\.md$/.exec(path)?.[1];
  const days = folder === undefined ? [] : state.books.filter((book) => book.path.startsWith(`${folder}/`) && /^\d{4}-\d{2}-\d{2}\.md$/.test(book.path.slice(folder.length + 1))).sort((a, b) => a.path.localeCompare(b.path));
  const at = days.findIndex((book) => book.path === path);
  const turnTo = (book, label) => book ? el("a", { class: "link", href: noteLink(book.path) }, label) : null;
  openBook(titleOf(note), [
    el("header", { class: "cover" }, el("h1", {}, titleOf(note)), el("p", { class: "quiet" }, `${kindName(note.type)}, ${areaName(note.area)}`), note.locked ? el("p", { class: "sealed" }, words().locked[note.locked]) : null),
    ...(note.type === "goal" && !note.locked ? calendarButton(path) : []),
    render(blocks),
    at >= 0 ? el("nav", { class: "turn" }, turnTo(days[at - 1], words().previous), turnTo(days[at + 1], words().next)) : null,
    el("aside", { class: "card" }, el("h2", {}, words().about),
      el("dl", {},
        fact(facts.type, kindName(note.type)), fact(facts.area, areaName(note.area)), fact(facts.status, note.status && statusName(note.status)),
        fact(facts.created, note.created && day(note.created)), fact(facts.updated, day(note.updated)),
        fact(facts.source, note.source && (note.sourceDate ? words().fromDay(note.source, day(note.sourceDate)) : note.source)),
        fact(facts.lastWrite, note.lastWrite ? `${writerName(note.lastWrite.by)}, ${moment(note.lastWrite.at)}` : words().noWriter),
        fact(facts.path, note.path)),
      note.lastWrite ? el("p", {}, el("a", { href: changesLink(path) }, words().history)) : null,
      el("p", {}, el("a", { href: mapLink(path) }, text().map.show)),
      note.links.length ? [el("h2", {}, words().linked), bookList(note.links)] : null)
  ]);
}

/** Open a book on its first page. One that is already open is laid aside for it. */
function openBook(label, content) {
  if (!app.querySelector("dialog.volume-window")) bookMoves();
  const book = createBook(content.flat(3).filter(Boolean), words);
  openWindow("volume-window", "open-book", label, [book.node]);
  book.focus();
}

function showVolume(key) {
  const volume = bind(state.books).find((item) => item.key === key);
  if (!volume?.days) return void openWindow("volume-window", "note-card", words().title, [el("p", { role: "alert" }, text().errors.not_found)]);
  openBook(monthName(volume.month), [el("header", { class: "cover" }, el("h1", {}, `${kindName(volume.type)}, ${monthName(volume.month)}`), el("p", { class: "quiet" }, words().days(volume.days.length))),
    el("ul", { class: "list" }, volume.days.map((book) => el("li", {}, el("a", { href: noteLink(book.path) }, el("span", {}, day(book.path.slice(-13, -3), { day: "numeric", month: "long", weekday: "long" }), book.locked ? el("small", { class: "lock" }, words().lockedShort) : null)))))]);
}

// ---- search ----

let asked = 0, typing;
function search(query) {
  state.query = query;
  clearTimeout(typing);
  const results = document.querySelector(".results"), turn = asked += 1;
  if (query.trim().length < 2) return results.replaceChildren();
  typing = setTimeout(async () => {
    if (!results.childElementCount) results.replaceChildren(el("p", { role: "status" }, words().searching));
    let hits;
    try { hits = await call("POST", "search", { vault: state.vault, query }); } catch (error) {
      if (turn !== asked) return;
      if (error.code === "signed_out") return door(explain(error));
      return results.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)));
    }
    if (turn !== asked) return;
    results.replaceChildren(el("p", { role: "status" }, hits.length ? (hits.length < MOST_HITS ? words().results(hits.length) : words().top(hits.length)) : words().nothing), el("ul", { class: "hits" }, hits.map((hit) => el("li", {}, el("a", { href: noteLink(hit.path) },
      el("i", { "data-color": colorOf(hit.type), "aria-hidden": "true" }),
      el("span", {}, el("strong", {}, titleOf(hit), hit.locked ? el("small", { class: "lock" }, words().lockedShort) : null), el("small", {}, `${kindName(hit.type)}, ${areaName(hit.area)}, ${day(hit.updated)}`), hit.excerpt ? el("span", {}, plain(hit.excerpt)) : null))))));
  }, 250);
}

// ---- what changed ----

function changeItem(change) {
  const detail = el("div", { class: "detail", hidden: true });
  const title = el("strong", {}, titleOf(change), change.locked ? el("small", { class: "lock" }, words().lockedShort) : null);
  const toggle = el("button", { type: "button", class: "entry", "aria-expanded": "false", onclick: async () => {
    const show = detail.hidden;
    detail.hidden = !show;
    toggle.setAttribute("aria-expanded", String(show));
    if (!show || detail.childElementCount) return;
    try { fill(await call("POST", "change", { vault: state.vault, requestId: change.requestId, undo: change.kind === "undo" })); } catch (error) {
      if (error.code === "signed_out") return door(explain(error));
      detail.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)));
    }
  } }, el("time", { datetime: change.at }, new Date(change.at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })),
  el("span", {}, title, el("small", {}, `${words().kinds[change.kind] ?? change.kind}, ${writerName(change.by)}${change.undone ? ` (${words().undone})` : ""}`)));

  function fill(full, message) {
    const undo = el("div", { class: "undo" });
    const offer = () => undo.replaceChildren(button(words().undo, () => {
      undo.replaceChildren(el("p", {}, el("strong", {}, words().confirmUndo), " ", change.kind === "create" ? words().confirmCreate : words().confirmHelp), el("div", { class: "row" },
        button(words().undo, async () => {
          undo.replaceChildren(el("p", { role: "status" }, words().undoing));
          try { fill(await call("POST", "undo", { vault: state.vault, requestId: change.requestId }), words().didUndo); refresh(); } catch (error) {
            if (error.code === "signed_out") return door(explain(error));
            undo.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)));
          }
        }, { class: "button primary" }), button(words().cancel, offer)));
      undo.querySelector("button").focus();
    }));
    if (full.undoable) offer();
    else if (message) undo.replaceChildren(el("p", { role: "status" }, message));
    const names = { add: words().added, remove: words().removed };
    detail.replaceChildren(
      full.diff ? el("ol", { class: "diff" }, full.diff.map((line) => el("li", { class: line.kind }, names[line.kind] ? el("span", { class: "visually-hidden" }, `${names[line.kind]}: `) : null, line.text || " "))) : el("p", {}, words().noDiff),
      el("p", {}, el("a", { href: noteLink(change.path) }, words().openBook)), undo);
  }
  return el("li", { class: change.undone ? "undone" : "" }, toggle, detail);
}

async function showChanges(path) {
  const place = document.querySelector(".history");
  if (!place) return;
  const list = el("div", {}), more = el("div", {});
  const book = path && state.books.find((candidate) => candidate.path === path);
  place.replaceChildren(el("h2", {}, path ? words().changesOf(book ? titleOf(book) : path) : words().changesTitle),
    el("p", { class: "lede" }, path ? el("a", { href: changesLink() }, words().allChanges) : words().changesHelp), list, more);
  let last = "";
  const load = async (before) => {
    more.replaceChildren();
    let page;
    try { page = await call("POST", "changes", { vault: state.vault, ...(path ? { path } : {}), ...(before === undefined ? {} : { before }) }); } catch (error) {
      if (error.code === "signed_out") return door(explain(error));
      return more.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)));
    }
    if (before === undefined && !page.history) list.append(el("p", { class: "sealed" }, words().noHistory));
    if (before === undefined && !page.changes.length) list.append(el("p", {}, words().noChanges));
    for (const change of page.changes) {
      const date = new Date(change.at).toLocaleDateString("en-CA");
      if (date !== last) {
        const ago = Math.round((local(new Date().toLocaleDateString("en-CA")) - local(date)) / 86_400_000);
        list.append(el("h3", {}, ago === 0 ? words().today : ago === 1 ? words().yesterday : day(date)), el("ol", { class: "entries" }));
        last = date;
      }
      list.lastElementChild.append(changeItem(change));
    }
    if (page.next !== undefined) more.replaceChildren(button(words().more, () => load(page.next)));
  };
  await load();
}

// ---- the windows of the bar ----

const mentoring = () => ({
  vault: state.vault, canTalk, catalog: state.catalog, look: () => state.companion?.look, phase: phase(), noteLink, name: () => state.companion?.name || words().studio,
  lost: (error) => { if (error.code !== "signed_out") return false; door(explain(error)); return true; }
});
function showQuiz(id) {
  const place = openWindow("quiz-window", "asking", text().quiz.progress, []);
  void openQuiz(place, id, { render, lost: mentoring().lost, close: () => leave("quiz-window"), done: () => { void refresh(); void conversation.reload(); } });
}

const sheets = {
  rooms() { void showHall(openWindow("sheet", "hall-window", text().rooms.title, []), mentoring()); },
  async road(key) {
    const place = openWindow("sheet", "hall-window", text().rooms.roadmap, [el("p", { class: "quiz-wait", role: "status" }, text().talk.opening)]);
    try { const room = await findRoom(state.vault, key); if (place.isConnected) showRoad(place, room, { ...mentoring(), resume: location.hash.split("/")[4], changed: (next) => { if (subject?.path === next.path) subject.set(next); void refresh(true); } }); } catch (error) {
      if (!mentoring().lost(error) && place.isConnected) place.replaceChildren(el("p", { class: "quiz-wait error", role: "alert" }, explain(error)));
    }
  },
  desk() { showDesk(openWindow("sheet", "card-window", text().rooms.homework.title, []), mentoring()); },
  async lesson(key, which) {
    const act = takeAct(), place = el("div", { class: "chat-place" });
    openWindow("sheet", "chat-window", text().rooms.title, [place]);
    let mentorship;
    try { mentorship = (await call("POST", "mentorships", { vault: state.vault })).find(({ path }) => path === key); } catch (error) {
      if (error.code === "signed_out") return door(explain(error));
      return place.replaceChildren(el("p", { class: "quiz-wait error", role: "alert" }, explain(error)));
    }
    if (!place.isConnected) return;
    if (!mentorship) { location.replace("#/rooms"); return; }
    void conversation.open(place, "chat", which, mentorship, act, voiceRequested === location.hash);
    voiceRequested = false;
  },
  changes(key) {
    openWindow("sheet", "side", words().changes, [el("section", { class: "changes" }, el("div", { class: "history" }), el("div", { class: "tidying" }))]);
    showTidy();
    void showChanges(key);
  },
  links() {
    const other = el("div", {}), safe = el("div", { class: "backup" });
    openWindow("sheet", "side", text().links.tab, [el("section", { class: "changes links" }, other, safe)]);
    void connections.open(other);
    void showBackup(safe, { vault: () => state.vault, moment, signedOut: (error) => door(explain(error)), changed: (stopped) => { state.backupStopped = stopped; drawBar(); } });
  },
  search() {
    const input = el("input", { type: "search", value: state.query, placeholder: words().search, "aria-label": words().search, autocomplete: "off", oninput: (event) => search(event.target.value) });
    openWindow("sheet", "finder", words().search, [el("form", { class: "find", role: "search", onsubmit: (event) => { event.preventDefault(); const [only, more] = document.querySelectorAll(".hits a"); if (only && !more) only.click(); } }, icon("search"), input), el("section", { class: "results", "aria-label": words().search })]);
    input.focus();
    input.select();
    if (state.query) search(state.query);
  },
  async map(key) {
    const place = openWindow("sheet", "map-window", text().map.tab, [el("p", { class: "map-empty", role: "status" }, words().searching)]);
    let links;
    try { ({ links } = await call("POST", "map", { vault: state.vault })); } catch (error) {
      if (error.code === "signed_out") return door(explain(error));
      return place.replaceChildren(el("p", { class: "map-empty", role: "alert" }, explain(error)));
    }
    if (!place.isConnected) return;
    const map = createMap({
      books: state.books, links, start: key || undefined, kind: (item) => `${kindName(item.type)}, ${areaName(item.area)}`,
      name: (item) => item.kind === "volume" ? `${kindName(item.type)}, ${monthName(item.month)}` : titleOf(item.book), open: (item) => item.kind === "volume" ? volumeLink(item.key) : noteLink(item.key),
      // The address follows the book in the middle without opening the window again.
      chosen: (at) => { state.base = mapLink(at); history.replaceState(null, "", state.base); }
    });
    place.replaceChildren(map.node);
    map.focus();
  },
  settings() {
    const choices = (label, options) => el("div", { class: "choices", role: "group", "aria-label": label }, options.map(([name, on, pick]) => el("button", { type: "button", class: "choice", "aria-pressed": String(on), onclick: pick }, name)));
    const again = () => sheets.settings();
    openWindow("sheet", "card-window", words().settings, [el("section", { class: "settings" }, el("h2", {}, words().settings),
      el("h3", {}, words().languageName), choices(words().languageName, [["tr", "Türkçe"], ["en", "English"]].map(([id, name]) => [name, language() === id, () => { if (language() !== id) { setLanguage(id); draw(); } }])),
      el("h3", {}, words().sound), el("p", { class: "quiet" }, words().soundHelp), choices(words().sound, [[words().soundOn, soundOn(), () => { setSound(true); pageTurn(); again(); }], [words().soundOff, !soundOn(), () => { setSound(false); again(); }]]),
      state.vaults.length > 1 ? [el("h3", {}, words().vault), choices(words().vault, state.vaults.map((id) => [id, id === state.vault, () => {
        if (id === state.vault) return;
        Object.assign(state, { vault: id, version: "", books: [], arrivals: [], query: "" });
        state.fresh.clear();
        location.hash = "#/";
        enter().catch((error) => door(explain(error)));
      }]))] : null,
      el("h3", {}, words().session), button(text().signOut, async () => { await call("POST", "logout").catch(() => {}); location.hash = "#/"; door(); }))]);
  },
  character() {
    const place = openWindow("sheet", "studio-window", text().title, []);
    void openStudio(place, {
      catalog: state.catalog, signedOut: (error) => door(explain(error)), close: () => leave("sheet"), inside: Boolean(subject),
      shown: (companion) => { state.companion = companion; drawBar(); world?.act("idle"); subject?.dress(); }, saved: (companion) => { state.companion = companion; drawBar(); }
    });
  },
  talk(kind, which) {
    const place = el("div", { class: "chat-place" });
    openWindow("sheet", "chat-window", text().talk.chat, [place]);
    void conversation.open(place, kind, which, null, "", voiceRequested === location.hash && kind === "chat");
    voiceRequested = false;
  },
  meet(kind) {
    const talk = text().talk, first = kind === "onboarding", name = first ? talk.onboarding : kind === "chat" ? talk.chat : words().meetings[kind][0];
    const place = el("div", {});
    const company = createCompany({ catalog: state.catalog, look: () => state.companion?.look, phase: phase(), title: name });
    const page = chatPage({ meetings: meetings(), link: meetLink, kind, leave: () => leave("sheet") });
    page.title.textContent = name;
    page.scroll.append(el("div", { class: "column meet" }, company.node, el("section", { class: "settings" }, place)));
    openWindow("sheet", "chat-window", name, [page.node]);
    company.enter(true);
    void showMeet(place, {
      intro: first ? talk.onboardingHelp : kind === "chat" ? talk.chatHelp : talk.meetingHelp, prompt: first ? talk.onboardingPhrase : kind === "chat" ? talk.chatPhrase : words().meetings[kind][1],
      begin: async () => { await refresh(true); location.hash = talkLink(kind); }, signedOut: (error) => door(explain(error))
    });
  }
};

// ---- the mentorship room one stands in ----

/** Go into the room of this address, or back to the library. */
function visit() {
  const path = state.home === "#/" ? "" : decodeURIComponent(state.home.slice("#/in/".length));
  if (path === (subject?.path ?? "")) return;
  subject?.close();
  subject = null;
  const around = document.querySelector(".room");
  around.classList.toggle("inside", Boolean(path));
  for (const part of [world.node, world.map]) part.inert = Boolean(path);
  world.tip.hidden = true;
  if (path) {
    subject = createSubject({
      path, vault: state.vault, catalog: state.catalog, look: () => state.companion?.look, name: () => state.companion?.name ?? "", canTalk, lost: mentoring().lost,
      spine: (item, size) => spine(item, size), books: () => state.books, active: () => state.base === state.home && !document.querySelector("dialog[open]"),
      changed: () => { drawBar(); drawWindow(); }, missing: () => { location.replace("#/rooms"); state.home = "#/"; visit(); }
    });
    world.node.after(subject.node);
  }
  drawBar();
  void deliver();
}

// ---- the page ----

function route() {
  if (!state.ready) return;
  if (voiceRequested !== location.hash) voiceRequested = false;
  const { view, key, which } = address(), over = ["note", "volume", "quiz"].includes(view);
  if (!over) {
    const kind = key || "chat", talks = (view === "talk" || view === "meet") && TALKS.includes(kind);
    // A conversation needs somebody to have it with; without one, the same address offers to find one.
    if (talks && (view === "talk") !== canTalk()) { location.replace((canTalk() ? talkLink : meetLink)(kind)); return; }
    if (view === "lesson" && !canTalk()) { location.replace(roomLink(key)); return; }
    const inside = ["in", "road", "desk", "lesson"].includes(view) && key;
    if (inside) state.home = roomLink(key); else if (talks || !Object.hasOwn(sheets, view)) state.home = "#/";
    const base = view === "library" ? "#/library" : inside ? { in: roomLink, road: roadLink, desk: deskLink, lesson: (path) => lessonLink(path, which) }[view](key) : talks ? `#/${view}/${kind}${view === "talk" && which ? `/${which}` : ""}` : view === "changes" ? changesLink(key) : view === "map" ? mapLink(key) : Object.hasOwn(sheets, view) && !["talk", "meet", "road", "desk", "lesson"].includes(view) ? `#/${view}` : "#/";
    const classic = state.home !== "#/" || base === "#/library";
    dashboard.node.hidden = classic;
    if (classic && !world) mountWorld();
    const scene = app.querySelector(".room");
    if (scene) {
      scene.inert = !classic;
      scene.classList.toggle("parked", !classic);
    }
    visit();
    const open = app.querySelector("dialog.sheet");
    if (base !== state.base || (base !== state.home && base !== "#/library") !== Boolean(open)) {
      const back = subject && base === state.home && state.base !== base;
      state.base = base;
      if (!/^#\/(talk|lesson)/.test(base)) conversation.close();
      seat();
      if (base === state.home || base === "#/library") shut("sheet"); else sheets[base.split("/")[1]](talks ? kind : key, which);
      // Something may have been learned or written since one left the room.
      if (back) void subject.load(true);
      void deliver();
    }
  }
  for (const control of document.querySelectorAll(".hud button[data-focus]")) control.toggleAttribute("aria-current", state.base.startsWith(`#/${control.dataset.focus}`) || (control.dataset.focus === "rooms" && Boolean(subject) && state.base === state.home));
  if (view === "quiz") { shut("volume-window"); return showQuiz(key); }
  shut("quiz-window");
  if (view === "note") return void showNote(key);
  if (view === "volume") return showVolume(key);
  opening += 1;
  shut("volume-window");
}

let dashboard, voiceRequested = false;
function draw() {
  document.documentElement.lang = language();
  document.title = `${words().title} · Mentor Agent`;
  conversation.close();
  world?.close();
  subject?.close();
  world = subject = null;
  state.home = "#/";
  const week = () => openWeek(state, undefined, () => refresh(true));
  dashboard = createDashboard(state, {
    week, reload: () => refresh(true),
    start: () => !canTalk() && state.week ? week() : showMeeting({ id: "onboarding" }),
    voice: path => { voiceRequested = path ? lessonLink(path) : "#/talk/chat"; location.hash = voiceRequested; }
  });
  app.replaceChildren(dashboard.node);
  state.ready = true;
  state.base = "#/";
  route();
}

function mountWorld() {
  const tool = (name, label) => {
    const link = el("button", { type: "button", class: "button tool", "aria-label": label, title: label, "data-focus": name, onclick: () => { location.hash = `#/${name}`; } }, el("span", {}, icon(name), el("span", { class: "tool-name" }, label)));
    return el("span", { class: "tool-place", "data-focus": name }, link, name === "links" ? el("span", { class: "badge", hidden: true }, "!") : null);
  };
  world = createWorld({
    catalog: state.catalog, look: () => state.companion?.look, words, areaName, label: words().title, book: (item, size) => spine(item, size), onCompanion: openTalk, active: () => state.home === "#/" && state.base === "#/library",
    entrance: el("div", { class: "by-the-door" }, el("canvas", { class: "window", width: WINDOW.width, height: WINDOW.height, "aria-hidden": "true" }),
      el("div", { class: "arrivals" }, el("h2", {}, words().arrivals), el("div", { class: "books" })), el("div", { class: "sign-place" }))
  });
  app.prepend(el("div", { class: "room" }, world.node, world.tip,
    el("header", { class: "hud" },
      el("button", { type: "button", class: "portrait", "data-focus": "character", "aria-label": text().title, title: text().title, onclick: () => { location.hash = "#/character"; } }, el("canvas", { "aria-hidden": "true" }), el("strong", {})),
      el("div", { class: "invite" }), el("p", { class: "offline", role: "status" }),
      el("nav", { class: "tools", "aria-label": words().title }, tool("rooms", text().rooms.tab), tool("search", words().find), tool("map", text().map.tab), tool("changes", words().changes), tool("links", text().links.tab), tool("settings", words().settings))),
    world.map));
  drawShelves();
  drawArrivals();
  drawWindow();
  drawSign();
  drawBar();
  world.act("idle");
  world.live(night);
}

function adopt(answer) {
  const { books, areas, vault, vaults, version, now, rituals, companion, agent = null, ears = false, interview, backupStopped } = answer;
  Object.assign(state, { week: answer.week, vault, vaults, version, now, rituals, companion, agent, ears, interview, backupStopped });
  if ("overview" in answer) state.overview = answer.overview;
  if (!books) return [];
  const before = state.books;
  Object.assign(state, { books, areas });
  return news(before, books);
}

/** First look at the room, or at another vault: everything is already on its shelf. */
async function enter() {
  adopt(await call("POST", "library", state.vault ? { vault: state.vault } : {}));
  state.arrivals = latest();
  queue.length = 0;
  draw();
  watch();
  if (state.base === "#/" && !["note", "volume", "quiz"].includes(address().view)) {
    if (state.companion && !state.companion.name) speakOnce(words().dress, " ", el("a", { href: "#/character" }, words().dressLink)); else speakOnce(words().hello);
  }
}

let refreshing = false;
async function refresh(sure = false) {
  // `sure` waits for its turn instead of leaving the news to the look that is already under way.
  while (sure && refreshing) await new Promise((resolve) => { setTimeout(resolve, 50); });
  if (refreshing || !state.ready) return;
  refreshing = true;
  const vault = state.vault, look = JSON.stringify(state.companion), tidying = state.agent?.tidying;
  try {
    // `quiet` keeps a forgotten tab from holding the session open.
    const answer = await call("POST", "library", { vault, version: state.version, day: state.overview?.date, quiet: true });
    if (vault !== state.vault || !state.ready) return;
    const changed = answer.books !== undefined, came = adopt(answer);
    dashboard.update();
    dashboard.status.textContent = "";
    if (state.base.startsWith("#/changes") && tidying && !state.agent?.tidying) { showTidy(); void showChanges(address().view === "changes" ? address().key : ""); }
    if (!world) { if (changed) state.arrivals = latest(); return; }
    document.querySelector(".offline").textContent = "";
    drawWindow();
    drawSign();
    drawBar();
    if (JSON.stringify(state.companion) !== look && !world.actor.busy) world.act("idle");
    if (JSON.stringify(state.companion) !== look) subject?.dress();
    if (!changed) return;
    void subject?.load();
    // A book that left goes from the shelves at once; one that came waits for the companion to carry it.
    const here = new Map(bind(state.books).map((item) => [item.key, item]));
    state.arrivals = state.arrivals.flatMap(({ key }) => here.has(key) ? [here.get(key)] : []);
    drawArrivals();
    drawShelves();
    if (came.length === 0) return;
    const queued = new Map(queue.map((entry) => [entry.item.key, entry]));
    for (const item of bind(state.books)) {
      const mine = came.filter(({ book }) => item.days ? item.days.includes(book) : item.book === book);
      if (mine.length) queued.set(item.key, { item, isNew: mine.some(({ isNew }) => isNew) });
    }
    queue.splice(0, queue.length, ...queued.values());
    void deliver();
  } catch (error) {
    if (error.code === "signed_out") return door(explain(error));
    const status = document.querySelector(".offline");
    if (status) status.textContent = words().offline;
    if (dashboard) dashboard.status.textContent = words().offline;
  } finally { refreshing = false; }
}

let watching;
function watch() {
  clearTimeout(watching);
  watching = setTimeout(async () => { if (!document.hidden) await refresh(); if (state.ready) watch(); }, REFRESH_MS);
}

function door(message = "") {
  clearTimeout(watching);
  clearTimeout(quieting);
  conversation.close();
  world?.close();
  subject?.close();
  conversation.clearDrafts();
  world = subject = null;
  dashboard = null;
  document.querySelector(".dash-picker")?.remove();
  state.ready = false;
  signInDoor({ app, catalog: state.catalog, look: normalizeLook(state.catalog, state.companion?.look), message, signedIn: enter });
}

addEventListener("hashchange", route);
addEventListener("keydown", (event) => {
  if (event.key !== "/" || !state.ready || event.ctrlKey || event.metaKey || event.target.closest?.("input, textarea") || document.querySelector("dialog[open]")) return;
  event.preventDefault();
  location.hash = "#/search";
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) void refresh(); });
state.catalog = await (await fetch("parts.json")).json();
try { await enter(); } catch (error) { door(error.code === "signed_out" ? "" : explain(error)); }
