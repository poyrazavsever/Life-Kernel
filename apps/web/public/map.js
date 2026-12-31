// The note map: books as they are linked, to wander through. The list beside it holds everything the drawing shows.
import { float, graph } from "./graph.js";
import { colorOf, fold } from "./library.js";
import { COVERS } from "./scenery.js";
import { button, el, icon, text } from "./shared.js";

const INK = "#1D2440", PAGE = 60, FAR = 0.15, NEAR = 4;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * `books` and `links` as the server gives them; `name` and `kind` say what a book is called, `open` is its address,
 * and `chosen` hears which book is in the middle, so the address can follow.
 */
export function createMap({ books, links, name, kind, open, chosen, start }) {
  const words = text().map, web = graph(books, links), places = float(web), { nodes, edges } = web;
  const titles = nodes.map(({ item }) => name(item)), plain = titles.map(fold);
  const order = nodes.map((_, index) => index).sort((a, b) => nodes[b].near.length - nodes[a].near.length || titles[a].localeCompare(titles[b]));
  const canvas = el("canvas", { "aria-hidden": "true" }), sky = el("div", { class: "sky" }, canvas), side = el("div", { class: "map-list" });
  const filter = el("input", { type: "search", placeholder: words.filter, "aria-label": words.filter, autocomplete: "off", oninput: () => { shown = PAGE; list(); dirty = true; } });
  const view = { x: 0, y: 0, zoom: 1 };
  let width = 0, height = 0, picked = start === undefined ? undefined : web.find(start), hovered, trail = picked === undefined ? [] : [picked], shown = PAGE, mine = false, dirty = true, goal = null, drawing = false;

  // ---- the list ----

  const matching = () => { const query = fold(filter.value).trim(); return query ? new Set(order.filter((index) => plain[index].includes(query))) : null; };
  const entry = (index) => el("li", {}, el("button", { type: "button", onclick: () => pick(index), onpointerenter: () => { hovered = index; wake(); }, onpointerleave: () => { hovered = undefined; wake(); } },
    el("i", { "data-color": colorOf(nodes[index].item.type), "aria-hidden": "true" }), el("span", {}, el("strong", {}, titles[index]), el("small", {}, `${kind(nodes[index].item)}, ${words.links(nodes[index].near.length)}`))));

  function list(focus = false) {
    if (picked !== undefined && !filter.value.trim()) {
      const near = [...nodes[picked].near].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      side.replaceChildren(...[
        trail.length > 1 ? el("nav", { class: "trail", "aria-label": words.trail }, trail.slice(-6, -1).map((index, at) => el("button", { type: "button", onclick: () => { trail = trail.slice(0, Math.max(0, trail.length - 6) + at); pick(index); } }, titles[index]))) : null,
        el("h2", { tabindex: "-1" }, titles[picked]), el("p", { class: "quiet" }, kind(nodes[picked].item)),
        el("div", { class: "row" }, el("a", { class: "button primary small", href: open(nodes[picked].item) }, el("span", {}, words.open)), button(words.all, () => pick(undefined), { class: "button small" })),
        el("h3", {}, words.near), near.length ? el("ul", {}, near.map(entry)) : el("p", {}, words.alone)
      ].filter(Boolean));
      if (focus) side.querySelector("h2").focus({ preventScroll: true });
      return;
    }
    const wanted = matching(), found = wanted ? order.filter((index) => wanted.has(index)) : order;
    side.replaceChildren(...[
      el("p", { class: "quiet", role: "status" }, wanted ? words.found(found.length) : words.count(nodes.length, edges.length)),
      el("ul", {}, found.slice(0, shown).map(entry)),
      found.length > shown ? button(words.more, () => { shown += PAGE; list(); side.querySelectorAll("li button")[shown - PAGE]?.focus(); }, { class: "button small" }) : null
    ].filter(Boolean));
  }

  function pick(index) {
    picked = index;
    filter.value = "";
    shown = PAGE;
    if (index === undefined) { trail = []; mine = false; fit(); } else {
      if (trail.at(-1) !== index) trail = [...trail, index];
      goTo(places.x[index], places.y[index], Math.max(view.zoom, 1));
    }
    side.scrollTop = 0;
    list(true);
    chosen(index === undefined ? "" : nodes[index].key);
    wake();
  }

  // ---- the drawing ----

  function goTo(x, y, zoom) {
    mine = true;
    if (calm()) Object.assign(view, { x, y, zoom }); else goal = { x, y, zoom };
    wake();
  }
  function fit() {
    if (!nodes.length || !width) return;
    const reach = (from) => { let low = Infinity, high = -Infinity; for (const value of from) { low = Math.min(low, value); high = Math.max(high, value); } return [low, high]; };
    const [left, right] = reach(places.x), [top, bottom] = reach(places.y);
    const all = { x: (left + right) / 2, y: (top + bottom) / 2, zoom: Math.max(FAR, Math.min(2, (width - 90) / (right - left + 1), (height - 90) / (bottom - top + 1))) };
    if (places.settled() && !calm()) goal = all; else Object.assign(view, all);
    wake();
  }
  const sizeOf = (index) => 9 + 3 * Math.min(5, Math.round(Math.sqrt(nodes[index].near.length)));
  const toScreen = (index) => [(places.x[index] - view.x) * view.zoom + width / 2, (places.y[index] - view.y) * view.zoom + height / 2];
  const scale = () => Math.max(0.55, Math.min(1.7, view.zoom));

  function paintMap() {
    const pen = canvas.getContext("2d"), ratio = canvas.width / width, middle = hovered ?? picked, wanted = matching();
    const lit = middle === undefined ? wanted : new Set([middle, ...nodes[middle].near]);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    const spots = nodes.map((_, index) => toScreen(index)), seen = ([x, y]) => x > -80 && y > -40 && x < width + 80 && y < height + 40;
    for (const strong of [false, true]) {
      pen.beginPath();
      for (const [a, b] of edges) {
        if (strong !== (middle !== undefined && (a === middle || b === middle)) || (!seen(spots[a]) && !seen(spots[b]))) continue;
        pen.moveTo(...spots[a]);
        pen.lineTo(...spots[b]);
      }
      pen.strokeStyle = strong ? "#E8475B" : lit ? "rgb(82 91 140 / .16)" : "rgb(82 91 140 / .42)";
      pen.lineWidth = strong ? 3 : 2;
      pen.stroke();
    }
    const big = scale();
    for (let index = 0; index < nodes.length; index += 1) {
      if (!seen(spots[index])) continue;
      const [main, light] = COVERS[colorOf(nodes[index].item.type)] ?? COVERS.brown, tall = Math.round(sizeOf(index) * big * 1.25), wide = Math.round(sizeOf(index) * big), x = Math.round(spots[index][0] - wide / 2), y = Math.round(spots[index][1] - tall / 2);
      pen.globalAlpha = lit && !lit.has(index) ? 0.22 : 1;
      pen.fillStyle = index === picked ? "#FFC73B" : INK;
      const edge = index === picked ? 4 : 2;
      pen.fillRect(x - edge, y - edge, wide + 2 * edge, tall + 2 * edge);
      pen.fillStyle = main;
      pen.fillRect(x, y, wide, tall);
      pen.fillStyle = light;
      pen.fillRect(x, y, Math.max(2, Math.round(wide / 5)), tall);
      const back = Math.max(2, Math.round(wide / 5)), pages = Math.max(2, Math.round(tall / 6));
      pen.fillStyle = "#F4E3C0";
      pen.fillRect(x + back, y + tall - pages, wide - back, pages);
    }
    pen.globalAlpha = 1;
    // Names: first the book in the middle, then its neighbours, then the best connected ones, as long as there is room.
    pen.font = "15px Figtree, system-ui, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "top";
    pen.lineJoin = "round";
    const taken = [], first = middle === undefined ? [] : [middle, ...nodes[middle].near];
    const rest = lit && middle !== undefined ? [] : order.filter((index) => !wanted || wanted.has(index)).slice(0, view.zoom > 1.1 ? 400 : view.zoom > 0.6 ? 60 : 14);
    for (const index of [...first, ...rest]) {
      const [x, y] = spots[index];
      if (!seen(spots[index])) continue;
      const label = titles[index].length > 28 ? `${titles[index].slice(0, 27).trimEnd()}…` : titles[index], half = pen.measureText(label).width / 2 + 4, top = y + sizeOf(index) * big * 0.625 + 6;
      if (index !== middle && taken.some(([left, right, high]) => x - half < right && x + half > left && Math.abs(top - high) < 19)) continue;
      taken.push([x - half, x + half, top]);
      pen.strokeStyle = "#F7FAFF";
      pen.lineWidth = 5;
      pen.strokeText(label, x, top);
      pen.fillStyle = INK;
      pen.fillText(label, x, top);
    }
  }

  function frame() {
    drawing = false;
    if (!canvas.isConnected) return;
    if (!places.settled()) {
      places.run(calm() ? Infinity : 9);
      if (!mine) fit();
      if (picked !== undefined && !held.size) { if (!goal) Object.assign(view, { x: places.x[picked], y: places.y[picked] }); else Object.assign(goal, { x: places.x[picked], y: places.y[picked] }); }
      dirty = true;
    }
    if (goal) {
      for (const part of ["x", "y", "zoom"]) view[part] += (goal[part] - view[part]) * 0.22;
      if (Math.abs(goal.zoom - view.zoom) < 0.004 && Math.hypot(goal.x - view.x, goal.y - view.y) * view.zoom < 0.6) { Object.assign(view, goal); goal = null; }
      dirty = true;
    }
    if (dirty && width) { dirty = false; paintMap(); }
    if (goal || !places.settled()) wake();
  }
  function wake() { dirty = true; if (drawing) return; drawing = true; requestAnimationFrame(frame); }

  // ---- hands: drag to move, wheel or two fingers to come closer ----

  const held = new Map();
  let moved = 0;
  const spot = (event) => { const box = canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  function under([x, y], slack = 6) {
    let best, close = Infinity;
    for (let index = 0; index < nodes.length; index += 1) {
      const [left, top] = toScreen(index), far = Math.hypot(left - x, top - y);
      if (far < sizeOf(index) * scale() * 0.7 + slack && far < close) { close = far; best = index; }
    }
    return best;
  }
  function zoom(by, [x, y] = [width / 2, height / 2]) {
    const from = goal && by !== 1 ? goal.zoom : view.zoom, next = Math.max(FAR, Math.min(NEAR, from * by));
    goal = null;
    mine = true;
    view.x += (x - width / 2) * (1 / view.zoom - 1 / next);
    view.y += (y - height / 2) * (1 / view.zoom - 1 / next);
    view.zoom = next;
    wake();
  }
  canvas.addEventListener("pointerdown", (event) => { canvas.setPointerCapture(event.pointerId); held.set(event.pointerId, spot(event)); if (held.size === 1) moved = 0; });
  canvas.addEventListener("pointermove", (event) => {
    const now = spot(event), before = held.get(event.pointerId);
    if (!before) {
      const found = under(now);
      if (found !== hovered) { hovered = found; canvas.classList.toggle("on-book", found !== undefined); wake(); }
      return;
    }
    const other = [...held].find(([id]) => id !== event.pointerId)?.[1];
    moved += Math.hypot(now[0] - before[0], now[1] - before[1]);
    if (moved > 5 || other) {
      goal = null;
      mine = true;
      if (other) zoom(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(before[0] - other[0], before[1] - other[1])), [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2]);
      const share = other ? 2 : 1;
      view.x -= (now[0] - before[0]) / view.zoom / share;
      view.y -= (now[1] - before[1]) / view.zoom / share;
      wake();
    }
    held.set(event.pointerId, now);
  });
  canvas.addEventListener("pointerup", (event) => {
    const single = held.size === 1;
    held.delete(event.pointerId);
    if (!single || moved > 5) return;
    const found = under(spot(event), event.pointerType === "touch" ? 16 : 6);
    if (found !== undefined && found !== picked) pick(found); else if (found === undefined && picked !== undefined) pick(undefined);
  });
  canvas.addEventListener("pointercancel", (event) => held.delete(event.pointerId));
  canvas.addEventListener("pointerleave", () => { if (hovered !== undefined) { hovered = undefined; wake(); } });
  canvas.addEventListener("wheel", (event) => { event.preventDefault(); zoom(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0016)), spot(event)); }, { passive: false });
  new ResizeObserver(([{ contentRect }]) => {
    width = contentRect.width; height = contentRect.height;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (!mine) fit();
    wake();
  }).observe(sky);

  const tool = (label, name, act) => el("button", { type: "button", class: "button square", "aria-label": label, title: label, onclick: act }, el("span", {}, icon(name)));
  sky.append(el("div", { class: "map-tools" }, tool(words.closer, "attach", () => zoom(1.4)), tool(words.farther, "minus", () => zoom(1 / 1.4)), tool(words.whole, "whole", () => { mine = false; fit(); })));
  if (!nodes.length || !edges.length) sky.append(el("p", { class: "map-empty" }, words.empty));
  if (picked !== undefined) { mine = true; view.zoom = 1.2; }
  list();
  void document.fonts?.ready.then(wake);
  return { node: el("div", { class: "note-map" }, sky, el("aside", { class: "map-side", "aria-label": words.tab }, el("div", { class: "map-find" }, icon("search"), filter), side)), focus: () => filter.focus({ preventScroll: true }) };
}
