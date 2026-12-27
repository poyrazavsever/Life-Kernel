import { normalizeLook } from "./companion.js";
import { bind, colorOf, follow, light, news, nextMeeting, shelve, sizeOf } from "./library.js";
import { showBackup } from "./backup.js";
import { createLinks } from "./links.js";
import { parseMarkdown, plain } from "./markdown.js";
import { button, call, calm, door as signInDoor, el, explain, language, play, text, toggleLanguage } from "./shared.js";
import { createTalk, TALKS } from "./talk.js";

/** How often the room looks for new books, and how many a shelf shows before it is opened up. */
const REFRESH_MS = 10_000;
const ON_SHELF = 24;
/** The server answers a search with at most this many books. */
const MOST_HITS = 40;
const app = document.getElementById("app");
const state = { catalog: null, vault: undefined, vaults: [], version: "", books: [], areas: {}, companion: null, now: "", rituals: [], open: new Set(), query: "", arrivals: [], fresh: new Set(), base: "#/", ready: false, agent: null, interview: false };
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
const volumeLink = (key) => `#/volume/${encodeURIComponent(key)}`;
const changesLink = (path) => path ? `#/changes/${encodeURIComponent(path)}` : "#/changes";
function address() {
  const [, view = "", rest = ""] = location.hash.split("/");
  try { return { view, key: decodeURIComponent(rest) }; } catch { return { view: "", key: "" }; }
}

// ---- books ----

function spine(item, extra = "") {
  const volume = item.kind === "volume", locked = item.book?.locked;
  const title = volume ? monthName(item.month) : titleOf(item.book);
  const kind = volume ? kindName(item.type) : kindName(item.type);
  return el("a", {
    class: `spine ${extra}${item.closed ? " closed" : ""}${locked ? " locked" : ""}${volume ? " volume" : ""}${state.fresh.has(item.key) ? " fresh" : ""}`, href: volume ? volumeLink(item.key) : noteLink(item.key),
    "data-color": colorOf(item.type), "data-size": sizeOf(item.key), "data-key": item.key,
    "aria-label": `${title}, ${kind}${locked ? `, ${words().lockedShort}` : ""}${state.fresh.has(item.key) ? `, ${words().arrivals}` : ""}`, title: `${title} (${kind})`
  }, el("span", {}, title));
}

function shelf({ area, items }) {
  const opened = state.open.has(area), shown = opened ? items : items.slice(0, ON_SHELF);
  // How tall the shelf will be, so the page keeps its length while shelves far below are not drawn yet.
  const rows = Math.ceil(shown.length / Math.max(1, Math.floor((Math.min(innerWidth, 1080) - 50) / 40)));
  return el("section", { class: "shelf", "aria-label": areaName(area), style: { "--tall": `${rows * 148 + 70 + (items.length > ON_SHELF ? 62 : 0)}px` } },
    el("h2", {}, areaName(area), " ", el("small", {}, words().results(items.length))),
    el("div", { class: "books" }, shown.map((item) => spine(item))),
    items.length > ON_SHELF ? button(opened ? words().showLess : words().showAll(items.length), () => {
      if (opened) state.open.delete(area); else state.open.add(area);
      drawShelves();
      document.querySelector(`[data-area="${CSS.escape(area)}"]`)?.focus({ preventScroll: !opened });
    }, { "data-area": area }) : null);
}

function drawShelves() {
  const place = document.querySelector(".shelves");
  if (!place) return;
  const shelves = shelve(bind(state.books));
  place.replaceChildren(...(shelves.length ? shelves.map(shelf) : [el("p", { class: "blank" }, words().empty)]));
}

// ---- the hall: window, latest books, meeting sign, and the companion ----

const SKY = {
  day: ["#CFE3FB", "#FFC73B", "#2E9E83"], dawn: ["#FFD3C2", "#FFC73B", "#207562"], dusk: ["#F2A07E", "#E8475B", "#207562"], night: ["#1D2440", "#F4E3C5", "#202F4D"]
};
/** The window, 40 by 34 pixels: the sun climbs and sinks through the day, and the moon does at night. */
function drawWindow() {
  const canvas = document.querySelector(".window");
  if (!canvas || !state.now) return;
  const hour = Number(state.now.slice(11, 13)) + Number(state.now.slice(14, 16)) / 60, phase = light(hour);
  document.querySelector(".hall").dataset.light = phase;
  const [sky, body, ground] = SKY[phase], context = canvas.getContext("2d");
  const box = (color, x, y, width, height) => { context.fillStyle = color; context.fillRect(x, y, width, height); };
  box(sky, 0, 0, 40, 34);
  if (phase === "night") for (const [x, y] of [[6, 7], [13, 12], [24, 6], [33, 11], [29, 18], [9, 19]]) box("#F7FAFF", x, y, 1, 1);
  const way = phase === "night" ? ((hour + 3) % 24) / 9 : (hour - 6) / 15;
  const x = Math.round(4 + way * 25), y = Math.round(18 - Math.sin(Math.max(0, Math.min(1, way)) * Math.PI) * 13);
  box(body, x + 1, y, 5, 7); box(body, x, y + 1, 7, 5);
  if (phase === "night") { box(sky, x + 3, y, 4, 4); box(sky, x + 4, y + 1, 3, 4); }
  box(ground, 0, 27, 40, 7); box(ground, 5, 25, 11, 2); box(ground, 25, 24, 12, 3); box(ground, 28, 23, 6, 1);
  for (const [color, inset, size] of [["#1D2440", 0, 1], ["#B9794A", 1, 2]]) {
    box(color, inset, inset, 40 - 2 * inset, size); box(color, inset, 34 - inset - size, 40 - 2 * inset, size);
    box(color, inset, inset, size, 34 - 2 * inset); box(color, 40 - inset - size, inset, size, 34 - 2 * inset);
  }
  box("#B9794A", 19, 1, 2, 32); box("#B9794A", 1, 16, 38, 2);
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

function showMeeting(meeting) {
  if (canTalk()) { location.hash = talkLink(meeting.id); return; }
  const [name, phrase] = meeting.id === "onboarding" ? [text().talk.onboarding, text().talk.onboardingPhrase] : words().meetings[meeting.id];
  const copy = navigator.clipboard ? button(words().copy, async (event) => {
    const label = event.currentTarget.firstChild;
    try { await navigator.clipboard.writeText(phrase); label.textContent = words().copied; } catch { /* the phrase can still be selected */ }
  }, { class: "button primary" }) : null;
  openDialog("note-card", name, [el("h2", {}, name), el("p", {}, words().meetingHelp), el("p", { class: "phrase" }, phrase), copy]);
}

// ---- the way into a conversation, and what waits for a yes ----

/** The companion lives in one vault, so it only talks there. */
const canTalk = () => Boolean(state.agent?.home);
const waitingCount = () => canTalk() ? state.agent.waiting : 0;
function drawInvite() {
  const place = document.querySelector(".invite");
  if (!place) return;
  const talk = text().talk, unnamed = state.companion && !state.companion.name, count = waitingCount();
  const key = JSON.stringify([language(), canTalk(), state.interview, unnamed, count]);
  const badge = document.querySelector(".tabs .badge");
  badge.hidden = count === 0;
  badge.textContent = String(count);
  badge.setAttribute("aria-label", talk.waiting(count));
  if (place.dataset.shown === key) return;
  place.dataset.shown = key;
  place.replaceChildren(...[
    state.interview ? el("p", {}, talk.unmet) : null,
    state.interview ? button(talk.meet, () => showMeeting({ id: "onboarding" }), { class: "button primary" }) : canTalk() ? button(talk.open, () => { location.hash = talkLink("chat"); }, { class: "button primary" }) : null,
    unnamed ? el("p", {}, words().dress, " ", el("a", { href: "../studio/" }, words().dressLink)) : null,
    count > 0 ? el("p", {}, el("a", { href: "#/changes" }, talk.waiting(count))) : null
  ].filter(Boolean));
}

function pendingItem(write, decide) {
  const talk = text().talk;
  // A new book is shown as a page; a change to an existing one as its lines.
  const page = write.kind === "create" ? write.diff.filter(({ kind }) => kind === "add").map((line) => line.text).join("\n").replace(/^---\n[\s\S]*?\n---\n+/, "") : "";
  const names = { add: words().added, remove: words().removed };
  const detail = el("div", { class: "detail", hidden: true },
    write.stale ? el("p", { class: "error" }, talk.stale) : page ? el("div", { class: "draft page" }, render(parseMarkdown(page))) : el("ol", { class: "diff" }, write.diff.map((line) => el("li", { class: line.kind }, names[line.kind] ? el("span", { class: "visually-hidden" }, `${names[line.kind]}: `) : null, line.text || " "))),
    el("div", { class: "row" }, write.stale ? null : button(talk.accept, () => decide([write.requestId], true), { class: "button primary" }), button(talk.decline, () => decide([write.requestId], false))));
  const toggle = el("button", { type: "button", class: "entry", "aria-expanded": "false", onclick: () => { detail.hidden = !detail.hidden; toggle.setAttribute("aria-expanded", String(!detail.hidden)); } },
    el("time", { datetime: write.at }, new Date(write.at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })),
    el("span", {}, el("strong", {}, titleOf(write), write.locked ? el("small", { class: "lock" }, words().lockedShort) : null), el("small", {}, `${words().kinds[write.kind]}, ${kindName(write.type)}, ${write.by}`)));
  return el("li", {}, toggle, detail);
}

let pendingShown = -1;
async function showPending(message = "", given) {
  const place = document.querySelector(".pending");
  if (!place) return;
  pendingShown = waitingCount();
  if (!canTalk()) return place.replaceChildren();
  let list = given;
  const talk = text().talk, { tidy } = state.agent;
  try { list ??= await call("POST", "pending"); } catch (error) {
    if (error.code === "signed_out") return door(explain(error));
    return place.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)));
  }
  const decide = async (requestIds, approve) => {
    for (const node of place.querySelectorAll("button")) node.disabled = true;
    try {
      const { failed, waiting } = await call("POST", "pending/decide", { requestIds, approve });
      state.agent.waiting = waiting.length;
      await showPending(failed.length ? talk.someFailed(failed.length) : approve ? talk.accepted(requestIds.length) : talk.declined, waiting);
      drawInvite();
      void refresh();
      if (address().view === "changes") void showChanges(address().key);
    } catch (error) {
      if (error.code === "signed_out") return door(explain(error));
      await showPending(explain(error));
    }
  };
  const ready = list.filter(({ stale }) => !stale);
  place.replaceChildren(
    ...(list.length ? [el("h2", {}, talk.pendingTitle), el("p", { class: "lede" }, talk.pendingHelp),
      ready.length > 1 ? el("p", {}, button(talk.acceptAll(ready.length), () => decide(ready.map(({ requestId }) => requestId), true), { class: "button primary" })) : null,
      el("ol", { class: "entries" }, list.map((write) => pendingItem(write, decide)))] : []).filter(Boolean),
    ...(message ? [el("p", { role: "status", class: "decided" }, message)] : []),
    el("div", { class: "tidy" }, el("p", {}, state.agent.tidying ? talk.tidying : tidy ? tidy.error ? talk.tidyFailed(moment(tidy.at)) : talk.tidied(moment(tidy.at), plain(tidy.text)) : talk.tidyHelp),
      state.agent.tidying || state.interview ? null : button(talk.tidyNow, async () => {
        try { await call("POST", "tidy", { lang: language() }); state.agent.tidying = true; await showPending(); } catch (error) {
          if (error.code === "signed_out") return door(explain(error));
          await showPending(explain(error));
        }
      })));
}

const conversation = createTalk({
  render: (blocks) => render(blocks), act: (move) => { if (!actor.busy) act(move); }, refresh: () => refresh(), name: () => state.companion?.name || words().studio,
  waiting: waitingCount, signedOut: (error) => door(explain(error))
});

const connections = createLinks({ vault: () => state.vault, moment, signedOut: (error) => door(explain(error)) });

const latest = () => bind(state.books).sort((a, b) => b.touched - a.touched || a.key.localeCompare(b.key)).slice(0, 7);
function drawArrivals() { document.querySelector(".arrivals .books")?.replaceChildren(...state.arrivals.map((item) => spine(item, "small"))); }

const actor = { x: 0, busy: false, queue: [], timer: undefined };
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
function act(move) {
  const canvas = document.querySelector(".hall .figure canvas");
  if (canvas) play(canvas, state.catalog, normalizeLook(state.catalog, state.companion?.look), move);
}

/** Walk to a place in the hall, from 0 (left wall) to 1 (as far right as there is room). */
async function walk(to) {
  const hall = document.querySelector(".hall"), figure = hall?.querySelector(".figure");
  if (!figure) return;
  const room = hall.clientWidth - figure.offsetWidth - (hall.querySelector(".sign")?.offsetWidth ?? 0) - 24;
  const distance = Math.abs(to - actor.x) * room, seconds = calm.matches ? 0 : distance / 70;
  actor.x = to;
  figure.style.setProperty("--seconds", `${seconds}s`);
  figure.style.setProperty("--x", `${Math.round(8 + to * room)}px`);
  if (seconds > 0) { act("walk"); await pause(seconds * 1000); }
  act("idle");
}

function say(...parts) {
  const bubble = document.querySelector(".hall .words");
  if (!bubble) return;
  bubble.replaceChildren(...parts);
  bubble.hidden = parts.length === 0;
}

/** Left alone, the companion strolls and reads; at night it only reads. */
function live() {
  clearTimeout(actor.timer);
  if (!document.querySelector(".hall") || address().view === "talk") return;
  actor.timer = setTimeout(async () => {
    if (!actor.busy && !document.hidden && !calm.matches) {
      const night = light(Number(state.now.slice(11, 13))) === "night";
      if (!night && Math.random() < 0.6) await walk(Math.random());
      else act(Math.random() < 0.7 ? "read" : "idle");
    }
    live();
  }, 6000 + Math.random() * 8000);
}

/** Carry what came to the shelf of latest books, one book at a time, or all together when there are many. */
async function deliver() {
  if (actor.busy) return;
  actor.busy = true;
  while (actor.queue.length) {
    const batch = actor.queue.length > 3 ? actor.queue.splice(0) : actor.queue.splice(0, 1);
    const [{ item, isNew }] = batch;
    const figure = document.querySelector(".hall .figure");
    if (!figure) break;
    if (!calm.matches) {
      await walk(0);
      const carried = el("span", { class: "carried", "data-color": colorOf(item.type) });
      figure.append(carried);
      await walk(1);
      carried.remove();
    }
    const items = new Map(bind(state.books).map((entry) => [entry.key, entry]));
    for (const { item: { key } } of batch) state.fresh.add(key);
    const placed = batch.flatMap(({ item: { key } }) => items.has(key) ? [items.get(key)] : []).reverse();
    state.arrivals = [...placed, ...state.arrivals.filter(({ key }) => !state.fresh.has(key) || !placed.some((entry) => entry.key === key))].slice(0, 7);
    drawArrivals();
    drawShelves();
    if (placed.length > 0) document.querySelector(".arrivals .spine")?.classList.add("landing");
    if (batch.length > 1) say(words().shelvedMany(batch.length));
    else {
      const title = item.kind === "volume" ? `${kindName(item.type)}, ${monthName(item.month)}` : titleOf(item.book);
      say(el("a", { href: item.kind === "volume" ? volumeLink(item.key) : noteLink(item.key) }, isNew ? words().shelved(title) : words().updated(title)));
    }
    act("talk");
    await pause(2200);
    act("idle");
    await pause(3000);
    say();
  }
  actor.busy = false;
}

// ---- the dialog: a book, a volume, or a card ----

function openDialog(kind, label, children) {
  let dialog = document.querySelector("dialog");
  if (!dialog) {
    dialog = el("dialog", { oncancel: (event) => { event.preventDefault(); closeDialog(); }, onclick: (event) => { if (event.target === dialog) closeDialog(); } });
    app.append(dialog);
  }
  dialog.className = kind;
  dialog.setAttribute("aria-label", label);
  dialog.replaceChildren(el("div", { class: "leaf" }, button(words().close, closeDialog, { class: "button close" }), el("div", { class: "pages", tabindex: "-1" }, children)));
  if (!dialog.open) dialog.showModal();
  dialog.querySelector(".pages").focus();
}
function closeDialog() {
  document.querySelector("dialog")?.close();
  if (["note", "volume"].includes(address().view)) location.hash = state.base;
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
    return openDialog("note-card", words().title, [el("p", { role: "alert" }, explain(error))]);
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
  openDialog("book", titleOf(note), [
    el("article", { class: "page" },
      el("h1", {}, titleOf(note)),
      note.locked ? el("p", { class: "sealed" }, words().locked[note.locked]) : null,
      render(blocks),
      at >= 0 ? el("nav", { class: "turn" }, turnTo(days[at - 1], words().previous), turnTo(days[at + 1], words().next)) : null),
    el("aside", { class: "page card" },
      el("dl", {},
        fact(facts.type, kindName(note.type)), fact(facts.area, areaName(note.area)), fact(facts.status, note.status && statusName(note.status)),
        fact(facts.created, note.created && day(note.created)), fact(facts.updated, day(note.updated)),
        fact(facts.source, note.source && (note.sourceDate ? words().fromDay(note.source, day(note.sourceDate)) : note.source)),
        fact(facts.lastWrite, note.lastWrite ? `${writerName(note.lastWrite.by)}, ${moment(note.lastWrite.at)}` : words().noWriter),
        fact(facts.path, note.path)),
      note.lastWrite ? el("p", {}, el("a", { href: changesLink(path) }, words().history)) : null,
      note.links.length ? [el("h2", {}, words().linked), bookList(note.links)] : null)
  ]);
}

function showVolume(key) {
  const volume = bind(state.books).find((item) => item.key === key);
  if (!volume?.days) return openDialog("note-card", words().title, [el("p", { role: "alert" }, text().errors.not_found)]);
  openDialog("book", monthName(volume.month), [el("article", { class: "page" }, el("h1", {}, `${kindName(volume.type)}, ${monthName(volume.month)}`), el("p", {}, words().days(volume.days.length)),
    el("ul", { class: "list" }, volume.days.map((book) => el("li", {}, el("a", { href: noteLink(book.path) }, el("span", {}, day(book.path.slice(-13, -3), { day: "numeric", month: "long", weekday: "long" }), book.locked ? el("small", { class: "lock" }, words().lockedShort) : null))))))]);
}

// ---- search ----

let asked = 0, typing;
function search(query) {
  state.query = query;
  clearTimeout(typing);
  const results = document.querySelector(".results"), shelves = document.querySelector(".shelves"), turn = asked += 1;
  const active = query.trim().length > 1;
  results.hidden = !active;
  shelves.hidden = active;
  if (!active) return results.replaceChildren();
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
      undo.replaceChildren(el("p", {}, el("strong", {}, words().confirmUndo), " ", words().confirmHelp), el("div", { class: "row" },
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
    else if (full.kind === "create") undo.replaceChildren(el("p", {}, words().noUndoCreate));
    const names = { add: words().added, remove: words().removed };
    detail.replaceChildren(
      full.diff ? el("ol", { class: "diff" }, full.diff.map((line) => el("li", { class: line.kind }, names[line.kind] ? el("span", { class: "visually-hidden" }, `${names[line.kind]}: `) : null, line.text || " "))) : el("p", {}, words().noDiff),
      el("p", {}, el("a", { href: noteLink(change.path) }, words().openBook)), undo);
  }
  return el("li", { class: change.undone ? "undone" : "" }, toggle, detail);
}

async function showChanges(path) {
  const place = document.querySelector(".history");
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

// ---- the page ----

function route() {
  if (!state.ready) return;
  const { view, key } = address();
  if (view !== "note" && view !== "volume") state.base = view === "changes" ? changesLink(key) : view === "links" ? "#/links" : view === "talk" && TALKS.includes(key || "chat") && canTalk() ? talkLink(key || "chat") : "#/";
  const changes = state.base.startsWith("#/changes"), talking = state.base.startsWith("#/talk"), linking = state.base === "#/links";
  document.querySelector(".room").toggleAttribute("data-talking", talking);
  document.querySelector(".library").hidden = changes || linking;
  document.querySelector(".links").hidden = !linking;
  document.querySelector(".changes").hidden = !changes;
  for (const link of document.querySelectorAll(".tabs a")) link.toggleAttribute("aria-current", link.getAttribute("href") === (changes ? "#/changes" : linking ? "#/links" : "#/"));
  if (view === "note") return void showNote(key);
  if (view === "volume") return showVolume(key);
  opening += 1;
  document.querySelector("dialog")?.close();
  if (view === "talk" && !talking) { location.replace("#/"); return; }
  if (!talking) conversation.close();
  if (changes) { void showPending(); void showChanges(key); } else if (linking) { const place = document.querySelector(".links"), other = el("div", {}), safe = el("div", { class: "backup" }); place.replaceChildren(other, safe); void connections.open(other); void showBackup(safe, { vault: () => state.vault, moment, signedOut: (error) => door(explain(error)), changed: (stopped) => { state.backupStopped = stopped; mark(); } }); } else if (talking) { clearTimeout(actor.timer); void conversation.open(document.querySelector(".talk"), key || "chat"); } else { live(); drawWindow(); }
}

function draw() {
  document.documentElement.lang = language();
  document.title = `${words().title} · Life Mentor Agent`;
  conversation.close();
  app.replaceChildren(el("div", { class: "room" },
    el("header", { class: "top" }, el("nav", { class: "tabs" }, el("a", { class: "tab", href: "#/" }, words().title), el("a", { class: "tab", href: "#/changes" }, words().changes, el("span", { class: "badge", hidden: true })), el("a", { class: "tab", href: "#/links" }, text().links.tab, el("span", { class: "badge", hidden: true }, "!")), el("a", { class: "tab", href: "../studio/" }, words().studio))),
    el("div", { class: "library" },
      el("section", { class: "hall", "aria-label": state.companion?.name || words().title },
        el("canvas", { class: "window", width: 40, height: 34, "aria-hidden": "true" }),
        el("div", { class: "arrivals" }, el("h2", {}, words().arrivals), el("div", { class: "books" })),
        el("div", { class: "sign-place" }),
        el("p", { class: "words", role: "status", hidden: true }),
        el("div", { class: "figure" }, el("canvas", { width: 48, height: 72, "aria-hidden": "true" }))),
      el("section", { class: "talk", "aria-label": text().talk.chat }),
      el("div", { class: "invite" }),
      el("form", { class: "find", role: "search", onsubmit: (event) => event.preventDefault() },
        el("input", { type: "search", value: state.query, placeholder: words().search, "aria-label": words().search, autocomplete: "off", oninput: (event) => search(event.target.value) }),
        state.vaults.length > 1 ? el("select", { "aria-label": words().vault, onchange: (event) => { Object.assign(state, { vault: event.target.value, version: "", books: [], arrivals: [], query: "" }); state.fresh.clear(); state.open.clear(); location.hash = "#/"; void enter(); } }, state.vaults.map((id) => el("option", { value: id, selected: id === state.vault }, id))) : null),
      el("section", { class: "results", hidden: true, "aria-label": words().search }),
      el("div", { class: "shelves" })),
    el("section", { class: "changes", hidden: true }, el("div", { class: "pending" }), el("div", { class: "history" })),
    el("section", { class: "changes links", hidden: true }),
    el("footer", { class: "low" }, el("span", { class: "status", role: "status" }),
      el("button", { type: "button", class: "link", onclick: () => { toggleLanguage(); draw(); } }, text().language),
      el("button", { type: "button", class: "link", onclick: async () => { await call("POST", "logout").catch(() => {}); location.hash = "#/"; door(); } }, text().signOut))));
  drawWindow();
  drawSign();
  drawInvite();
  drawArrivals();
  drawShelves();
  if (state.query) search(state.query);
  document.querySelector(".hall .figure").style.setProperty("--x", "8px");
  actor.x = 0;
  act("idle");
  mark();
  state.ready = true;
  route();
}

/** Point to Connections when the backup needs the owner. */
function mark() { document.querySelector('.tabs a[href="#/links"] .badge')?.toggleAttribute("hidden", !state.backupStopped); }

function adopt(answer) {
  const { books, areas, vault, vaults, version, now, rituals, companion, agent = null, interview, backupStopped } = answer;
  Object.assign(state, { vault, vaults, version, now, rituals, companion, agent, interview, backupStopped });
  if (!books) return [];
  const before = state.books;
  Object.assign(state, { books, areas });
  return news(before, books);
}

/** First look at the room, or at another vault: everything is already on its shelf. */
async function enter() {
  adopt(await call("POST", "library", state.vault ? { vault: state.vault } : {}));
  state.arrivals = latest();
  actor.queue.length = 0;
  draw();
  watch();
}

let refreshing = false;
async function refresh() {
  if (refreshing || !document.querySelector(".room")) return;
  refreshing = true;
  const vault = state.vault, look = JSON.stringify(state.companion), tidying = state.agent?.tidying;
  try {
    // `quiet` keeps a forgotten tab from holding the session open.
    const answer = await call("POST", "library", { vault, version: state.version, quiet: true });
    if (vault !== state.vault) return;
    const changed = answer.books !== undefined, came = adopt(answer);
    mark();
    document.querySelector(".low .status").textContent = "";
    drawWindow();
    drawSign();
    drawInvite();
    conversation.waiting();
    if (address().view === "changes" && (pendingShown !== waitingCount() || (tidying && !state.agent?.tidying))) void showPending();
    if (JSON.stringify(state.companion) !== look && !actor.busy) act("idle");
    if (!changed) return;
    // A book that left goes from the shelves at once; one that came waits for the companion to carry it.
    const here = new Map(bind(state.books).map((item) => [item.key, item]));
    state.arrivals = state.arrivals.flatMap(({ key }) => here.has(key) ? [here.get(key)] : []);
    drawArrivals();
    drawShelves();
    if (came.length === 0) return;
    const queued = new Map(actor.queue.map((entry) => [entry.item.key, entry]));
    for (const item of bind(state.books)) {
      const mine = came.filter(({ book }) => item.days ? item.days.includes(book) : item.book === book);
      if (mine.length) queued.set(item.key, { item, isNew: mine.some(({ isNew }) => isNew) });
    }
    actor.queue = [...queued.values()];
    void deliver();
  } catch (error) {
    if (error.code === "signed_out") return door(explain(error));
    const status = document.querySelector(".low .status");
    if (status) status.textContent = words().offline;
  } finally { refreshing = false; }
}

let watching;
function watch() {
  clearTimeout(watching);
  watching = setTimeout(async () => { if (!document.hidden) await refresh(); if (document.querySelector(".room")) watch(); }, REFRESH_MS);
}

function door(message = "") {
  clearTimeout(watching);
  clearTimeout(actor.timer);
  conversation.close();
  state.ready = false;
  signInDoor({ app, catalog: state.catalog, look: normalizeLook(state.catalog, state.companion?.look), message, signedIn: enter });
}

addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => { if (!document.hidden) void refresh(); });
state.catalog = await (await fetch("parts.json")).json();
try { await enter(); } catch (error) { door(error.code === "signed_out" ? "" : explain(error)); }
