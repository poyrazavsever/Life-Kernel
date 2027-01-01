// The library as a place: one long room that goes on to the right, a camera that follows, and the companion walking in it.
import { normalizeLook, paint } from "./companion.js";
import { sizeOf, spread, stock, thickness } from "./library.js";
import { cloud, TAIL } from "./pixels.js";
import { armchair, board, door, lamp, ORNAMENTS, palm, paper, PATTERNS, PICTURES, planks, post, rug, shadows, spine } from "./scenery.js";
import { calm, el, iconButton, play } from "./shared.js";

const PIXEL = 2, BOARD = 14, CROWN = 46, PLINTH = 16, GAP = 2, POST = 20, BASE = 26;
/** Walking speeds in pixels a second: strolling, on the arrow keys, and the most when it is in a hurry. */
const STROLL = 110, KEYS = 420, HURRY = 2600, STEP = 40;

export const drawn = (rows, scale = PIXEL, attributes = {}) => {
  const canvas = el("canvas", { "aria-hidden": "true", ...attributes });
  paint(canvas, rows);
  canvas.style.width = `${canvas.width * scale}px`;
  return canvas;
};
/** Something that stands on the floor, with a shadow as wide as its foot. */
export const standing = (rows, zoom, name = "") => {
  const foot = rows.at(-3), from = foot.findIndex(Boolean), to = foot.findLastIndex(Boolean) + 1;
  return el("div", { class: `standing ${name}`, style: { "--foot": `${from * zoom}px`, "--foot-wide": `${(to - from) * zoom}px` } }, drawn(rows, zoom));
};
export const picture = (rows) => { const canvas = el("canvas"); paint(canvas, rows); return `url("${canvas.toDataURL()}")`; };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * `book(item, size)` makes the link of one book; `words` gives the texts; `catalog` and `look` dress the companion;
 * `entrance` holds what the room puts near the door; `onCompanion` runs when the companion is clicked.
 * A room inside the library gives more: `out` is where its door leads, `furnish(size)` makes what stands between the door
 * and the books, `crowded` says that the bar takes two lines, and `active` is false while another room covers this one.
 */
export function createWorld({ catalog, look, book, words, areaName, entrance, onCompanion, label, out = null, furnish = null, crowded = () => false, active = () => true }) {
  const figure = el("div", { class: "figure" }, el("canvas", { width: 48, height: 72, "aria-hidden": "true" }));
  const words_ = el("p", { class: "words", hidden: true }, el("canvas", { "aria-hidden": "true" }), el("span", { role: "status" }));
  const cases = el("div", { class: "cases" });
  const scene = el("div", { class: "scene" }, cases, figure, words_);
  const node = el("div", { class: "world", tabindex: "0", role: "region", "aria-label": label }, scene);
  const map = el("nav", { class: "map", "aria-label": words().map });
  const tip = el("div", { class: "tip", hidden: true, "aria-hidden": "true" });
  let size = {}, shelves = [], bays = new Map(), gone = false;

  scene.style.setProperty("--post", picture(post(POST / PIXEL)));
  scene.style.setProperty("--board", picture(board()));
  scene.style.setProperty("--planks", picture(planks()));
  scene.style.setProperty("--paper", picture(paper()));

  // ---- the bookcases ----

  /** How many boards fit, and how high each one is, so a bookcase always reaches from the floor to under the top bar. */
  function measure() {
    const height = node.clientHeight, narrow = node.clientWidth <= 820, low = height < 560;
    const floor = low ? 104 : narrow ? 138 : 168, top = (narrow ? 66 : 78) + (crowded() && !low ? 62 : 0), zoom = low || narrow ? 2 : 3;
    const free = Math.max(120, height - floor + BASE - top - CROWN - PLINTH), rows = Math.max(1, Math.floor(free / 138));
    return { height, floor, zoom, stand: low ? 1.5 : zoom, rows, row: Math.min(178, Math.floor(free / rows)), inner: narrow ? Math.min(286, node.clientWidth - 84) : 336, narrow };
  }

  function boardOf(items, seed) {
    const inner = size.inner, space = size.row - BOARD, row = el("div", { class: "board" });
    let used = 0;
    for (const item of items) {
      const width = thickness(item), height = 2 * Math.floor((space - [6, 12, 22, 8][sizeOf(item.key)]) / 2);
      const link = book(item, { width, height });
      link.prepend(drawn(spine({ width: width / PIXEL, height: height / PIXEL, color: link.dataset.color, pattern: spread(item.key) % PATTERNS, volume: item.kind === "volume" })));
      row.append(link);
      used += width + GAP;
    }
    const dim = (wide) => { if (wide >= 16) row.append(drawn(shadows(Math.floor(wide / PIXEL), Math.floor((space - 16) / PIXEL), seed))); };
    let left = inner - used;
    const thing = drawn(ORNAMENTS[seed % ORNAMENTS.length](), PIXEL, { class: "ornament" }), wide = thing.width * PIXEL + 16;
    if (left >= wide && thing.height * PIXEL <= space - 4) {
      const before = seed % 3 === 0 ? 0 : Math.floor(((left - wide) * (seed % 5)) / 5);
      dim(before);
      row.append(thing);
      left -= wide + before;
    }
    dim(left);
    return row;
  }

  /** A bay gets its books when it comes near the screen, so a library of thousands opens at once. */
  const near = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting && bays.has(target)) build(target);
  }, { root: node, rootMargin: "0px 900px" });
  function build(bay) {
    const { boards, seed } = bays.get(bay);
    bays.delete(bay);
    near.unobserve(bay);
    bay.replaceChildren(...boards.map((items, row) => boardOf(items, seed + row * 7)));
  }

  function bookcase({ area, items }) {
    const stocked = stock(items, { rows: size.rows, width: size.inner, gap: GAP });
    const holders = stocked.map((boards, at) => {
      const bay = el("div", { class: "bay" });
      bays.set(bay, { boards, seed: spread(`${area}${at}`) });
      return bay;
    });
    return el("section", { class: "case", "data-area": area, "aria-label": areaName(area) },
      el("div", { class: "crown" }, el("h2", {}, areaName(area), " ", el("small", {}, words().results(items.length)))), el("div", { class: "bays" }, holders));
  }

  /** The wall between two bookcases: a plant or a lamp on the floor, and a picture above it when there is room for both. */
  function between(at) {
    const thing = at % 2 ? lamp() : palm(), art = PICTURES[at % PICTURES.length](), room = size.rows * size.row + CROWN + PLINTH;
    return el("div", { class: "between", "aria-hidden": "true" },
      (art.length + thing.length + 8) * size.stand <= room ? drawn(art, size.stand, { class: "hung" }) : null, standing(thing, size.stand, at % 2 ? "lamp" : ""));
  }

  function fill(next = shelves) {
    shelves = next;
    size = measure();
    for (const [name, value] of Object.entries({ "--floor": size.floor, "--row": size.row, "--inner": size.inner, "--case": size.rows * size.row + CROWN + PLINTH, "--board-high": BOARD })) scene.style.setProperty(name, `${value}px`);
    scene.style.setProperty("--zoom", size.zoom);
    scene.style.setProperty("--stand", size.stand);
    scene.style.setProperty("--base", `${BASE}px`);
    near.disconnect();
    bays = new Map();
    const way = drawn(door(), size.stand, { class: "door-way" }), parts = furnish?.(size) ?? [];
    cases.replaceChildren(
      el("section", { class: `entrance${out ? " inner" : ""}`, "data-area": "door", "aria-label": words().entrance }, out ? el("a", { class: "way-out", href: out.href }, way, el("span", { class: "plate" }, out.label)) : way, entrance, ...(out ? [] : [drawn(rug(), size.stand, { class: "rug" }), standing(armchair(), size.stand, "chair")])),
      ...parts.flatMap((part, at) => at ? [between(at), part] : [part]),
      ...(shelves.length ? shelves.flatMap((shelf, at) => [between(at), bookcase(shelf)]) : [el("section", { class: "case empty" }, el("p", { class: "blank" }, words().empty))]),
      between(shelves.length), el("div", { class: "between" }));
    // What is on the screen now is there at once; the rest as it comes near.
    const view = node.getBoundingClientRect();
    for (const bay of [...bays.keys()]) if (bay.getBoundingClientRect().left < view.right + 900) build(bay); else near.observe(bay);
    drawMap();
    actor.x = Math.min(actor.x, end());
    place();
  }

  // ---- the map: every bookcase by name, and one step to either side ----

  const spots = () => [...cases.querySelectorAll("section[data-area]")];
  function drawMap() {
    const stops = spots().map((spot) => el("button", { type: "button", class: "stop", "data-stop": spot.dataset.area, onclick: () => goTo(spot) }, spot.getAttribute("aria-label")));
    map.replaceChildren(iconButton("left", words().goLeft, () => stride(-1)), el("div", { class: "stops" }, stops), iconButton("right", words().goRight, () => stride(1)));
    here();
  }
  let shown;
  function here() {
    const middle = node.scrollLeft + node.clientWidth / 2;
    const spot = spots().filter(({ offsetLeft }) => offsetLeft <= middle).at(-1);
    const [back, , on] = map.children;
    if (!back) return;
    back.disabled = node.scrollLeft < 2;
    on.disabled = node.scrollLeft > node.scrollWidth - node.clientWidth - 2;
    for (const stop of map.querySelectorAll(".stop")) {
      const current = stop.dataset.stop === spot?.dataset.area;
      stop.toggleAttribute("aria-current", current);
      if (current && shown !== stop) { shown = stop; stop.parentElement.scrollTo({ left: stop.offsetLeft - (stop.parentElement.clientWidth - stop.offsetWidth) / 2, behavior: calm.matches ? "auto" : "smooth" }); }
    }
  }
  const goTo = (spot) => walk(spot.offsetLeft + Math.min(spot.offsetWidth, node.clientWidth) / 2 - wide() / 2, { follow: true });
  const stride = (way) => walk(node.scrollLeft + node.clientWidth * (0.5 + 0.8 * way) - wide() / 2, { follow: true });

  // ---- walking, and the camera ----

  const actor = { x: 60, goal: null, speed: STROLL, follow: false, held: 0, moving: false, done: null, busy: false };
  let camera = 0, frame, last, move = "", idle, free;
  const wide = () => 48 * (size.zoom ?? 3);
  const end = () => Math.max(60, scene.offsetWidth - wide() - 30);
  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

  function act(next, again = true) {
    if (!again && move === next) return;
    move = next;
    play(figure.querySelector("canvas"), catalog, normalizeLook(catalog, look()), next);
  }
  function place() {
    figure.style.setProperty("transform", `translateX(${Math.round(actor.x)}px)`);
    if (!words_.hidden) placeWords();
  }
  function placeWords() {
    const middle = actor.x + wide() / 2, width = words_.offsetWidth;
    // The words belong to whoever says them, so they leave the page together.
    words_.classList.toggle("away", middle < node.scrollLeft - 10 || middle > node.scrollLeft + node.clientWidth + 10);
    const left = clamp(middle - width / 2, node.scrollLeft + 8, Math.max(node.scrollLeft + 8, node.scrollLeft + node.clientWidth - width - 8));
    words_.style.setProperty("transform", `translateX(${Math.round(left)}px)`);
    const canvas = words_.querySelector("canvas"), across = Math.round(width / 4), high = Math.round(words_.offsetHeight / 4), at = Math.round(clamp((middle - left) / 4, 12, across - 12));
    const key = `${across} ${high} ${at}`;
    if (!across || canvas.dataset.shown === key) return;
    canvas.dataset.shown = key;
    paint(canvas, cloud(across, high, "down", at));
    canvas.style.width = `${across * 4}px`;
    canvas.style.height = `${(high + TAIL) * 4}px`;
  }

  /** Walk to a place. `within` bounds the time in milliseconds; `follow` takes the camera along. Resolves on arrival. */
  function walk(x, { within = 0, follow = false } = {}) {
    const goal = clamp(x, 10, end()), distance = Math.abs(goal - actor.x);
    actor.done?.();
    actor.held = 0;
    if (follow) { actor.follow = true; camera = node.scrollLeft; }
    if (calm.matches || gone) {
      actor.x = goal; actor.goal = null; actor.done = null;
      place();
      if (follow) { node.scrollLeft = goal + wide() / 2 - node.clientWidth / 2; actor.follow = false; }
      return Promise.resolve();
    }
    // Far places are reached in about a second and a half, near ones at a walk.
    actor.speed = within ? Math.max(KEYS, distance / (within / 1000)) : follow ? clamp(distance / 1.4, 300, HURRY) : actor.busy ? clamp(distance / 2.5, 260, HURRY) : STROLL;
    actor.goal = goal;
    return new Promise((resolve) => { actor.done = () => { actor.done = null; resolve(); }; start(); });
  }
  function start() { if (frame === undefined) { last = undefined; frame = requestAnimationFrame(step); } }
  function step(now) {
    frame = undefined;
    if (gone) return;
    const time = Math.min(0.25, last === undefined ? 0.016 : (now - last) / 1000);
    last = now;
    let moving = false;
    if (actor.held) {
      const x = clamp(actor.x + actor.held * KEYS * time, 10, end());
      moving = true;
      actor.x = x;
    } else if (actor.goal !== null) {
      const left = actor.goal - actor.x, by = actor.speed * time;
      if (Math.abs(left) <= by) { actor.x = actor.goal; actor.goal = null; } else { actor.x += Math.sign(left) * by; moving = true; }
    }
    if (moving !== actor.moving) { actor.moving = moving; act(moving ? "walk" : "idle"); }
    let settling = false;
    if (actor.follow) {
      const goal = clamp(actor.x + wide() / 2 - node.clientWidth / 2, 0, node.scrollWidth - node.clientWidth), by = (goal - camera) * Math.min(1, time * 7);
      settling = Math.abs(goal - camera) > 1;
      camera = settling ? camera + by : goal;
      node.scrollLeft = camera;
      if (!settling && !moving) actor.follow = false;
    }
    place();
    if (!moving && actor.goal === null) actor.done?.();
    if (moving || settling) start(); else last = undefined;
  }

  /** When the reader looks somewhere else, the companion comes along after a moment. */
  function comeAlong() {
    if (actor.busy || actor.held || actor.goal !== null || gone || !active()) return;
    const left = node.scrollLeft, right = left + node.clientWidth;
    if (actor.x >= left && actor.x + wide() <= right) return;
    const fromLeft = actor.x < left;
    // From far away it does not cross the whole room; it steps in at the edge.
    actor.x = fromLeft ? Math.max(actor.x, left - wide() - 40) : Math.min(actor.x, right + 40);
    actor.speed = 0;
    void walk(fromLeft ? left + node.clientWidth * 0.18 : right - node.clientWidth * 0.18 - wide(), { within: 900 });
  }
  let ticking = false;
  node.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; here(); if (!words_.hidden) placeWords(); }); }
    tip.hidden = true;
    if (actor.follow) return;
    clearTimeout(free);
    free = setTimeout(comeAlong, 450);
  }, { passive: true });
  const letGo = () => { actor.follow = false; };
  node.addEventListener("wheel", (event) => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return void letGo();
    // A long paper on the wall scrolls by itself until its end is reached.
    const long = event.target.closest?.(".scrolls");
    if (long && (event.deltaY > 0 ? long.scrollTop + long.clientHeight < long.scrollHeight - 1 : long.scrollTop > 0)) return;
    event.preventDefault();
    letGo();
    node.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 32 : 1);
  }, { passive: false });
  node.addEventListener("touchstart", letGo, { passive: true });

  // Drag the room with the mouse, as one would drag a map. A drag does not open the book it started on.
  let grab = null, dragged = false;
  node.addEventListener("pointerdown", (event) => { dragged = false; if (event.pointerType === "mouse" && event.button === 0) grab = { x: event.clientX, left: node.scrollLeft }; });
  const drag = (event) => {
    if (!grab) return;
    if (!event.buttons) { grab = null; node.classList.remove("dragging"); return; }
    if (Math.abs(event.clientX - grab.x) > 6) { dragged = true; letGo(); node.classList.add("dragging"); }
    if (dragged) node.scrollLeft = grab.left - (event.clientX - grab.x);
  };
  const drop = () => { grab = null; node.classList.remove("dragging"); };
  node.addEventListener("dragstart", (event) => event.preventDefault());
  node.addEventListener("click", (event) => {
    if (dragged) { event.preventDefault(); event.stopPropagation(); dragged = false; return; }
    const x = event.clientX - node.getBoundingClientRect().left + node.scrollLeft, link = event.target.closest("a.spine");
    if (link) {
      // The companion goes to the book first, unless a key opened it or a new tab was asked for.
      if (event.detail === 0 || event.ctrlKey || event.metaKey || event.shiftKey || actor.busy || calm.matches) return;
      event.preventDefault();
      void walk(x - wide() / 2, { within: 420 }).then(() => { if (!gone) location.hash = link.getAttribute("href"); });
      return;
    }
    if (event.target.closest("a, button")) return;
    const box = figure.getBoundingClientRect();
    if (event.clientX > box.left + box.width * 0.2 && event.clientX < box.right - box.width * 0.2 && event.clientY > box.top + box.height * 0.1 && event.clientY < box.bottom) return void onCompanion();
    if (!actor.busy) void walk(x - wide() / 2, { within: 900 });
  }, true);

  let heldFrom = 0;
  /** Arrow keys walk while no window is open and nothing is being typed. */
  const keys = (event) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!way || event.ctrlKey || event.metaKey || event.altKey || (!active() && event.type === "keydown")) return;
    if (event.type === "keyup") {
      if (actor.held !== way) return;
      actor.held = 0;
      // A short tap is a step, however few pictures a second the screen draws.
      if (Math.abs(actor.x - heldFrom) < STEP) void walk(heldFrom + way * STEP, { within: 1, follow: true }); else start();
      return;
    }
    if (document.querySelector("dialog[open]") || event.target.closest?.("input, textarea, select") || actor.busy) return;
    event.preventDefault();
    if (calm.matches) return void walk(actor.x + way * 160, { follow: true });
    actor.done?.();
    if (!actor.follow) { actor.follow = true; camera = node.scrollLeft; }
    actor.goal = null;
    if (actor.held !== way) heldFrom = actor.x;
    actor.held = way;
    start();
  };
  const still = () => { actor.held = 0; };

  // ---- a sign with the full title over the book under the pointer ----

  const showTip = (event) => {
    const link = event.target.closest?.("a.spine");
    if (!link) { tip.hidden = true; return; }
    tip.replaceChildren(el("strong", {}, link.dataset.title), el("span", {}, link.dataset.kind));
    tip.hidden = false;
    const at = link.getBoundingClientRect(), around = node.getBoundingClientRect();
    tip.style.setProperty("left", `${clamp(at.left - around.left + at.width / 2 - tip.offsetWidth / 2, 8, around.width - tip.offsetWidth - 8)}px`);
    tip.style.setProperty("top", `${Math.max(8, at.top - around.top - tip.offsetHeight - 10)}px`);
  };
  node.addEventListener("pointerover", (event) => { if (event.pointerType === "mouse") showTip(event); });
  node.addEventListener("focusin", (event) => { if (event.target.matches?.("a.spine:focus-visible")) showTip(event); });
  for (const type of ["pointerleave", "focusout"]) node.addEventListener(type, () => { tip.hidden = true; });

  for (const [type, listener] of [["pointermove", drag], ["pointerup", drop], ["keydown", keys], ["keyup", keys], ["blur", still]]) addEventListener(type, listener);
  let known = "";
  const resized = new ResizeObserver(() => {
    const now = `${node.clientWidth} ${node.clientHeight}`;
    if (!node.isConnected || now === known) return;
    const first = known === "", old = JSON.stringify(size);
    known = now;
    if (first || JSON.stringify(measure()) !== old) fill(); else here();
  });
  resized.observe(node);

  /** Left alone, the companion strolls about the part of the room in view, and reads; at night it mostly reads. */
  function live(night = () => false) {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (gone) return;
      if (!actor.busy && active() && !document.hidden && !calm.matches && !actor.moving && !document.querySelector("dialog[open]")) {
        if (!night() && Math.random() < 0.6) void walk(node.scrollLeft + 20 + Math.random() * Math.max(0, node.clientWidth - wide() - 40));
        else act(Math.random() < 0.75 ? "read" : "idle");
      }
      live(night);
    }, 5000 + Math.random() * 7000);
  }

  function say(...parts) {
    words_.querySelector("span").replaceChildren(...parts);
    words_.hidden = parts.length === 0;
    if (parts.length) placeWords();
  }
  const find = (key) => cases.querySelector(`.case a[data-key="${CSS.escape(key)}"]`);

  /** Take a book to its shelf. `shelved` puts it there and is called when the companion stands in front of the place. */
  async function carry(color, area, shelved) {
    const spot = spots().find((candidate) => candidate.dataset.area === area);
    if (!calm.matches && spot) {
      const carried = drawn(spine({ width: 15, height: 20, color, pattern: 1 }), PIXEL, { class: "carried" });
      figure.append(carried);
      // It stays in sight: when the shelf is far away, the companion walks towards it and is back when it is done.
      await walk(clamp(spot.offsetLeft + 60, node.scrollLeft + 20, Math.max(node.scrollLeft + 20, node.scrollLeft + node.clientWidth - wide() - 20)));
      carried.remove();
    }
    shelved();
  }

  return {
    node, map, tip, actor, fill, walk, act, say, live, find, carry, wait,
    light(phase) { scene.dataset.light = phase; },
    /** While the companion is in a conversation window, it is not in the room as well. */
    absent(away) { figure.hidden = away; if (away) say(); },
    close() {
      gone = true;
      clearTimeout(idle); clearTimeout(free);
      resized.disconnect(); near.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      actor.done?.();
      for (const [type, listener] of [["pointermove", drag], ["pointerup", drop], ["keydown", keys], ["keyup", keys], ["blur", still]]) removeEventListener(type, listener);
    }
  };
}
