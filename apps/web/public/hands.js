// Exercises that are done by hand: put lines in order, connect pairs with a cable, sort into boxes, and drag words into gaps. Each works by dragging, by tapping one thing and then another, and with the keyboard.
import { colored } from "./code.js";
import { calm, el, text } from "./shared.js";

const words = () => text().quiz.hands;
const SVG = "http://www.w3.org/2000/svg";
const svg = (tag, attributes) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); return node; };

/** Move one entry of a list to another place. */
export function moved(all, from, to) { const next = [...all]; next.splice(to, 0, ...next.splice(from, 1)); return next; }

/** A cable that hangs a little, drawn in steps of a few pixels like everything else in the room. */
export function cable([x1, y1], [x2, y2], step = 4) {
  const snap = (value) => Math.round(value / step) * step, sag = Math.min(34, Math.abs(x2 - x1) / 7), count = Math.max(6, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 7));
  let path = `M${snap(x1)} ${snap(y1)}`, last = [snap(x1), snap(y1)];
  for (let index = 1; index <= count; index += 1) {
    const t = index / count, ease = t * t * (3 - 2 * t), x = snap(x1 + (x2 - x1) * t), y = snap(y1 + (y2 - y1) * ease + Math.sin(Math.PI * t) * sag);
    if (x !== last[0]) path += `H${x}`;
    if (y !== last[1]) path += `V${y}`;
    last = [x, y];
  }
  return path;
}

/**
 * Follow a pointer that pressed on `node`. A press that hardly moves stays a click. `over` gets the point while it moves,
 * and `drop` where it was let go, or null when the gesture was broken off.
 */
function follow(node, { handle = () => true, begin, over, drop }) {
  node.addEventListener("pointerdown", (event) => {
    if (event.button || !event.isPrimary || !handle(event)) return;
    const from = [event.clientX, event.clientY];
    let going = false;
    const move = (now) => {
      if (now.pointerId !== event.pointerId) return;
      if (!going && Math.hypot(now.clientX - from[0], now.clientY - from[1]) < 6) return;
      if (!going) { going = true; node.setPointerCapture?.(event.pointerId); begin?.(from); }
      now.preventDefault();
      over?.([now.clientX, now.clientY], from);
    };
    const end = (now) => {
      if (now.pointerId !== event.pointerId) return;
      for (const [name, run] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) removeEventListener(name, run);
      if (!going) return;
      // The click that follows a drag is not one.
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, { capture: true }), 0);
      drop(now.type === "pointerup" ? [now.clientX, now.clientY] : null);
    };
    for (const [name, run] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) addEventListener(name, run);
  });
}
const swallow = (event) => { event.stopPropagation(); event.preventDefault(); };
/** What lies under a point, looking through the thing that is being dragged. */
const under = ([x, y], selector, dragged) => { const shown = dragged?.style.pointerEvents; if (dragged) dragged.style.pointerEvents = "none"; const found = document.elementFromPoint(x, y)?.closest(selector); if (dragged) dragged.style.pointerEvents = shown; return found ?? null; };
/** Let a thing hang on the pointer while it is dragged. */
function carried(node, options) {
  follow(node, {
    ...options,
    begin: () => { node.classList.add("held"); options.begin?.(); },
    over: (at, from) => { node.style.translate = `${at[0] - from[0]}px ${at[1] - from[1]}px`; options.over?.(at); },
    drop: (at) => { const place = at && under(at, options.place, node); node.classList.remove("held"); node.style.translate = ""; options.drop(place); }
  });
}
const teller = () => el("p", { class: "visually-hidden", role: "status" });

/** Lines in an order. `picked` holds, for each place, the line that lies there. */
function order(question, { picked, locked, change }) {
  const told = teller(), list = el("ol", { class: "stack" });
  let now = [...picked];
  const put = (from, to) => { if (to < 0 || to >= now.length || from === to) return false; now = moved(now, from, to); change(now); return true; };
  function draw(focus) {
    list.replaceChildren(...now.map((option, at) => {
      const line = question.options[option], good = locked && line.trim() === question.options[question.correct[at]].trim();
      const item = el("li", { class: `strip${locked ? good ? " right" : " wrong" : ""}`, tabindex: locked ? false : "0", "data-at": String(at), "aria-label": `${words().place(at + 1, now.length)}: ${line}`, onkeydown: (event) => {
        const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        if (!by || locked) return;
        event.preventDefault();
        if (put(at, at + by)) { draw(at + by); told.textContent = words().movedTo(at + by + 1); }
      } }, el("span", { class: "grip", "aria-hidden": "true" }, el("i"), el("i"), el("i")), question.language ? el("code", {}, colored(line, question.language)) : el("span", { class: "line" }, line));
      if (!locked) follow(item, {
        // A finger on the text scrolls the page; the grip takes the line.
        handle: (event) => event.pointerType === "mouse" || event.target.closest(".grip"),
        begin: () => item.classList.add("held"),
        over: ([, y], [, start]) => {
          item.style.translate = `0 ${y - start}px`;
          const middle = item.getBoundingClientRect().top + item.offsetHeight / 2, others = [...list.children].filter((other) => other !== item);
          const to = others.filter((other) => { const box = other.getBoundingClientRect(); return box.top + box.height / 2 < middle; }).length;
          item.dataset.to = String(to);
          others.forEach((other, index) => { const own = Number(other.dataset.at); other.style.translate = index < to && own > at ? `0 ${-item.offsetHeight - 8}px` : index >= to && own < at ? `0 ${item.offsetHeight + 8}px` : ""; });
        },
        drop: (at2) => { const to = Number(item.dataset.to ?? at); if (at2) put(at, to); draw(at2 ? to : at); }
      });
      return item;
    }));
    if (focus !== undefined) list.children[focus]?.focus({ preventScroll: true });
  }
  draw();
  return [el("p", { class: "quiet" }, words().order), list, told];
}

/** Two sides and a cable from each thing on the left to its partner. `picked` holds the right side's number for each on the left. */
function match(question, { picked, locked, change }) {
  const now = [...picked], told = teller(), wires = svg("svg", { class: "wires", "aria-hidden": "true" });
  let chosen = null, live = null;
  const plug = (side, at, label) => el("button", { type: "button", class: `plug ${side}`, disabled: locked, "data-side": side, "data-at": String(at), onclick: () => tap(side, at) }, el("span", {}, label), el("i", { "aria-hidden": "true" }));
  const left = question.left.map((label, at) => plug("left", at, label)), right = question.options.map((label, at) => plug("right", at, label));
  const board = el("div", { class: "board" }, el("div", { class: "side" }, left), el("div", { class: "side" }, right), wires);
  const all = [...left, ...right];
  const socket = (node) => { const hole = node.querySelector("i").getBoundingClientRect(), base = board.getBoundingClientRect(); return [hole.left + hole.width / 2 - base.left, hole.top + hole.height / 2 - base.top]; };

  function connect(from, to) {
    const before = now.indexOf(to);
    if (before >= 0) now[before] = null;
    now[from] = to;
    told.textContent = words().joined(question.left[from], question.options[to]);
    change([...now]);
  }
  function tap(side, at) {
    if (!chosen || chosen.side === side) chosen = chosen?.side === side && chosen.at === at ? null : { side, at };
    else { connect(side === "left" ? at : chosen.at, side === "left" ? chosen.at : at); chosen = null; }
    draw();
  }
  function wire(from, to, name, color) {
    const path = cable(from, to);
    return [svg("path", { d: path, class: "jacket" }), svg("path", { d: path, class: `core ${name}`, "data-color": String(color % 6) })];
  }
  function draw() {
    for (const node of all) {
      const side = node.dataset.side, at = Number(node.dataset.at), joined = side === "left" ? now[at] : now.indexOf(at), has = joined !== null && joined >= 0, from = side === "left" ? at : joined;
      node.classList.toggle("joined", has);
      node.dataset.color = has ? String(from % 6) : "";
      node.setAttribute("aria-pressed", String(chosen?.side === side && chosen.at === at));
      node.setAttribute("aria-label", `${side === "left" ? question.left[at] : question.options[at]}${has ? `, ${words().with(side === "left" ? question.options[joined] : question.left[joined])}` : ""}`);
      if (locked && side === "left") node.classList.add(good(at) ? "right-one" : "wrong-one");
    }
    if (!board.isConnected) return;
    const { width, height } = board.getBoundingClientRect();
    wires.setAttribute("viewBox", `0 0 ${Math.round(width)} ${Math.round(height)}`);
    wires.replaceChildren(...now.flatMap((to, from) => to === null || (live && live.skip === from) ? [] : wire(socket(left[from]), socket(right[to]), locked ? good(from) ? "right" : "wrong" : "", from)), ...(live ? wire(live.from, live.to, "", live.color) : []));
  }
  const good = (at) => now[at] !== null && question.options[now[at]].trim() === question.options[question.correct[at]].trim();
  if (!locked) for (const node of all) {
    const side = node.dataset.side, at = Number(node.dataset.at);
    follow(node, {
      begin: () => { chosen = null; live = { from: socket(node), to: socket(node), color: side === "left" ? at : Math.max(0, now.indexOf(at)), skip: side === "left" ? at : now.indexOf(at) }; board.classList.add("wiring"); },
      over: ([x, y]) => { const base = board.getBoundingClientRect(), near = under([x, y], `.plug.${side === "left" ? "right" : "left"}`); for (const other of all) other.classList.toggle("near", other === near); live.to = near ? socket(near) : [x - base.left, y - base.top]; draw(); },
      drop: (point) => {
        const near = point && under(point, `.plug.${side === "left" ? "right" : "left"}`);
        live = null;
        board.classList.remove("wiring");
        for (const other of all) other.classList.remove("near");
        if (near) { const other = Number(near.dataset.at); connect(side === "left" ? at : other, side === "left" ? other : at); } else if (point) { const from = side === "left" ? at : now.indexOf(at); if (from >= 0 && now[from] !== null) { now[from] = null; change([...now]); } }
        draw();
      }
    });
  }
  new ResizeObserver(draw).observe(board);
  draw();
  return [el("p", { class: "quiet" }, words().match), board, told];
}

/** Chips that can be dragged or tapped into places. Shared by the boxes and the gaps. */
function chips(question, { locked, where, put, place, color = () => "" }) {
  let chosen = null;
  const pick = (option) => { chosen = chosen === option ? null : option; for (const chip of made) chip?.setAttribute("aria-pressed", String(Number(chip.dataset.option) === chosen)); };
  const made = question.options.map((label, option) => {
    const chip = el("button", { type: "button", class: "chip", "data-option": String(option), "aria-pressed": "false", disabled: locked, onclick: (event) => { event.stopPropagation(); if (place.tap?.(option, chosen)) { chosen = null; return; } pick(option); } }, question.language ? el("code", {}, label) : label);
    if (!locked) carried(chip, { place: place.selector, begin: () => { pick(null); chosen = null; }, drop: (target) => { if (target) put(option, where(target)); } });
    return chip;
  });
  return { made, paint() { made.forEach((chip, option) => { chip.className = `chip${color(option)}`; }); }, chosen: () => chosen, done() { chosen = null; for (const chip of made) chip.setAttribute("aria-pressed", "false"); } };
}

/** Things to put into named boxes. `picked` holds the box of each thing. */
function sort(question, { picked, locked, change }) {
  const now = [...picked], told = teller();
  const put = (option, box) => { now[option] = box; told.textContent = box === null ? "" : words().put(question.options[option], question.boxes[box]); change([...now]); hand.done(); draw(option); };
  const tray = el("div", { class: "tray", "data-box": "", onclick: () => { if (hand.chosen() !== null) put(hand.chosen(), null); } });
  const holds = question.boxes.map(() => el("div", { class: "holds" }));
  const boxes = question.boxes.map((name, box) => el("div", { class: "crate", role: "group", "aria-label": name, "data-box": String(box), onclick: () => { if (hand.chosen() !== null) put(hand.chosen(), box); } },
    locked ? el("strong", {}, name) : el("button", { type: "button", class: "crate-name", "aria-label": words().into(name) }, name), holds[box]));
  const hand = chips(question, { locked, put, where: ({ dataset }) => dataset.box === "" ? null : Number(dataset.box), place: { selector: "[data-box]" }, color: (option) => locked ? now[option] === question.correct[option] ? " right" : " wrong" : "" });
  function draw(focus) {
    tray.replaceChildren(...hand.made.filter((_, option) => now[option] === null));
    holds.forEach((hold, box) => hold.replaceChildren(...hand.made.filter((_, option) => now[option] === box)));
    hand.paint();
    if (focus !== undefined) hand.made[focus].focus({ preventScroll: true });
  }
  draw();
  return [el("p", { class: "quiet" }, words().sort), locked && !tray.childElementCount ? null : tray, el("div", { class: "crates" }, boxes), told].filter(Boolean);
}

export const GAP = "___";
/** The text of a question with gaps: its code, or else the question itself. */
export const gapText = (question) => question.code?.includes(GAP) ? question.code : question.prompt;
/** Words to drag into gaps. `picked` holds the word of each gap. */
function blanks(question, { picked, locked, change }) {
  const now = [...picked], told = teller(), inCode = Boolean(question.code?.includes(GAP)), slots = [];
  const put = (option, gap) => {
    const from = now.indexOf(option), there = gap === null ? null : now[gap];
    if (from >= 0) now[from] = gap === null ? null : there;
    if (gap !== null) now[gap] = option;
    told.textContent = gap === null ? "" : words().filled(question.options[option], gap + 1);
    change([...now]);
    hand.done();
    draw();
    hand.made[option].focus({ preventScroll: true });
  };
  const tray = el("div", { class: "tray", "data-gap": "" });
  const hand = chips(question, { locked, put, where: ({ dataset }) => dataset.gap === "" ? null : Number(dataset.gap), color: (option) => { const gap = now.indexOf(option); return !locked || gap < 0 ? "" : question.options[option].trim() === question.options[question.correct[gap]].trim() ? " right" : " wrong"; },
    // A tap sends a word into the first empty gap, and one that lies in a gap back.
    place: { selector: "[data-gap]", tap(option) { const at = now.indexOf(option), free = now.indexOf(null); if (at < 0 && free < 0) return false; put(option, at >= 0 ? null : free); return true; } } });
  const slot = () => { const node = el("span", { class: "gap", "data-gap": String(slots.length) }); slots.push(node); return node; };
  const split = (source) => source.split(GAP).flatMap((part, index) => index ? [slot(), part] : [part]);
  const body = inCode ? el("pre", { class: "quiz-code gaps" }, el("code", {}, colored(question.code, question.language).flatMap((part) => {
    const source = typeof part === "string" ? part : part.textContent;
    return !source.includes(GAP) ? [part] : split(source).map((one) => typeof one === "string" && typeof part !== "string" && part.className !== "" ? el("span", { class: part.className }, one) : one);
  }))) : el("p", { class: "gaps" }, split(question.prompt));
  function draw() {
    tray.replaceChildren(...hand.made.filter((_, option) => !now.includes(option)));
    slots.forEach((node, gap) => { node.replaceChildren(...(now[gap] === null ? [el("span", { class: "visually-hidden" }, words().gap(gap + 1))] : [hand.made[now[gap]]])); node.classList.toggle("full", now[gap] !== null); });
    hand.paint();
  }
  draw();
  return [el("p", { class: "quiet" }, words().blanks), body, locked && !tray.childElementCount ? null : tray, told].filter(Boolean);
}

const MAKERS = { order, match, sort, blanks };
export const byHand = (type) => type in MAKERS;
/** What lies there before anything was done. */
export const untouched = (question) => question.type === "order" ? question.options.map((_, at) => at) : Array((question.type === "match" ? question.left : question.type === "sort" ? question.options : gapText(question).split(GAP).slice(1)).length).fill(null);
/** `change` hears the whole answer after every move. */
export const handField = (question, options) => el("div", { class: `hands ${question.type}${calm.matches ? " calm" : ""}` }, MAKERS[question.type](question, options));

/** The right answer, to read after a wrong one. */
export function solution(question) {
  const { type, options, correct = [], left, boxes } = question;
  if (type === "order") return question.language ? el("pre", { class: "quiz-code" }, el("code", {}, colored(correct.map((at) => options[at]).join("\n"), question.language))) : el("ol", {}, correct.map((at) => el("li", {}, options[at])));
  if (type === "match") return el("ul", {}, correct.map((to, at) => el("li", {}, el("strong", {}, left[at]), ` → ${options[to]}`)));
  if (type === "sort") return el("ul", {}, boxes.map((name, box) => el("li", {}, el("strong", {}, `${name}: `), options.filter((_, at) => correct[at] === box).join(", "))));
  const filled = gapText(question).split(GAP).reduce((text, part, at) => `${text}${options[correct[at - 1]]}${part}`);
  return question.code?.includes(GAP) ? el("pre", { class: "quiz-code" }, el("code", {}, colored(filled, question.language))) : el("p", {}, filled);
}
