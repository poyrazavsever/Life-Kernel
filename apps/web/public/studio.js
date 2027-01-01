// The studio, where the companion is dressed, named, and given its character. It opens as a window in the library.
import { CATEGORIES, COLORED, COLORS, compose, DEFAULT_LOOK, HAIR_COLORS, normalizeLook, paint, SKINS } from "./companion.js";
import { button, call, el, explain, icon, iconButton, language, play, text } from "./shared.js";
import { cloud, TAIL } from "./pixels.js";
import { sampleSpeech } from "./strings.js";

/** The part of the drawing a thumbnail shows for each category. */
const CROPS = { hair: [0, 7, 48, 36], headwear: [0, 7, 48, 36], face: [4, 18, 40, 26], top: [4, 36, 40, 26], bottom: [4, 50, 40, 22], accessory: [0, 34, 48, 34] };
/** On a narrow screen the companion stands beside its speech cloud instead of under it. */
const narrow = matchMedia("(max-width: 820px)");
/** Where the studio is drawn, and what the library lends it. */
let root = document.createElement("div"), host = {};

const state = {
  catalog: null, server: null, name: "", look: { ...DEFAULT_LOOK }, settings: {}, purposes: [], tab: "look", category: "hair", move: "idle", dirty: false, saving: false, status: "", failed: false
};
// ---- the moving companion ----

function animate() {
  const canvas = root.querySelector(".figure canvas");
  if (!canvas || !state.catalog) return;
  // How many rows are empty above the head, so the speech cloud can sit right on top of it, hat or no hat.
  root.querySelector(".stage").style.setProperty("--headroom", compose(state.catalog, state.look).findIndex((row) => row.some(Boolean)));
  play(canvas, state.catalog, state.look, state.move);
}

/** Talk for a moment, then go back to what the companion was doing. */
let quiet;
function speak() {
  const bubble = root.querySelector(".bubble span");
  if (bubble) bubble.textContent = sampleSpeech(language(), state.settings);
  clearTimeout(quiet);
  if (state.move !== "talk") { state.move = "talk"; animate(); }
  quiet = setTimeout(() => { state.move = "idle"; animate(); }, 1800);
}

const CLOUD_PIXEL = 4;
/** Draw the cloud again whenever its text makes it another size. */
const clouds = new ResizeObserver((entries) => { for (const { target } of entries) drawCloud(target); });
function drawCloud(bubble) {
  const canvas = bubble.querySelector("canvas"), tail = narrow.matches ? "left" : "down";
  const width = Math.round(bubble.offsetWidth / CLOUD_PIXEL), height = Math.round(bubble.offsetHeight / CLOUD_PIXEL);
  if (!width || !height) return;
  paint(canvas, cloud(width, height, tail));
  Object.assign(canvas.style, { width: `${canvas.width * CLOUD_PIXEL}px`, left: tail === "left" ? `${-TAIL * CLOUD_PIXEL}px` : "0" });
}
narrow.addEventListener("change", () => { const bubble = root.querySelector(".bubble"); if (bubble) drawCloud(bubble); });
function speech() {
  const bubble = el("p", { class: "bubble" }, el("canvas", { "aria-hidden": "true" }), el("span", { "aria-live": "polite" }, sampleSpeech(language(), state.settings)));
  clouds.disconnect();
  clouds.observe(bubble);
  return bubble;
}

function stage() {
  const talking = state.tab === "personality";
  return el("section", { class: `stage${talking ? " speaking" : ""}`, "aria-label": state.name || text().title },
    talking ? speech() : null,
    el("div", { class: "figure" }, el("canvas", { width: 48, height: 72, "aria-hidden": "true" })));
}

// ---- changing things ----

/** Every choice is kept by itself, a moment after the last one. */
const SETTLE = 700;
let settling;
function changed(render = true) {
  state.dirty = true;
  state.status = "";
  clearTimeout(settling);
  settling = setTimeout(save, SETTLE);
  host.shown?.({ name: state.name.trim(), look: state.look });
  if (render) draw(); else drawFoot();
}
const setLook = (key, value) => { state.look = { ...state.look, [key]: value }; changed(); };

function shuffle() {
  const pick = (values) => values[Math.floor(Math.random() * values.length)];
  const look = { skin: pick(Object.keys(SKINS)), hair_color: pick(Object.keys(HAIR_COLORS)) };
  for (const category of CATEGORIES) {
    const { optional, parts } = state.catalog.categories[category];
    look[category] = optional && category !== "hair" && Math.random() < 0.45 ? "none" : pick(Object.keys(parts));
    if (COLORED.includes(category)) look[`${category}_color`] = pick(Object.keys(COLORS));
  }
  state.look = look;
  changed();
}

const wanted = () => ({ name: state.name.trim(), settings: { ...state.settings }, look: state.look, purposes: state.purposes });
const put = (body) => call("PUT", "companion", { requestId: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join(""), companionSha256: state.server.companionSha256, methodSha256: state.server.methodSha256, ...body });
async function save() {
  clearTimeout(settling);
  // What changes while this is under way is saved right after it.
  if (state.saving || !state.dirty) return;
  state.saving = true;
  state.dirty = false;
  drawFoot();
  const body = wanted();
  try {
    try { state.server = await put(body); } catch (error) {
      if (error.code !== "changed") throw error;
      // The note was written meanwhile, for example by the companion. What you chose here still counts.
      state.server = await call("GET", "companion");
      state.server = await put(body);
    }
    state.status = text().saved;
    state.failed = false;
    host.saved({ name: state.server.name, look: state.server.look });
  } catch (error) {
    state.saving = false;
    state.dirty = true;
    if (error.code === "signed_out") return host.signedOut(error);
    state.status = explain(error);
    state.failed = true;
    return drawFoot();
  }
  state.saving = false;
  if (state.dirty) void save(); else drawFoot();
}

function adopt(server) {
  Object.assign(state, { server, name: server.name, settings: { ...server.settings }, look: normalizeLook(state.catalog, server.look), purposes: [...server.purposes], dirty: false });
}

// ---- screens ----

/** A set of choices of which one is picked; arrow keys move between them, as in any radio group. */
function radios(label, className, options) {
  const group = el("div", { class: className, role: "radiogroup", "aria-label": label }, options);
  const picked = options.find((option) => option.getAttribute("aria-checked") === "true") ?? options[0];
  for (const option of options) option.tabIndex = option === picked ? 0 : -1;
  group.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    options[(options.indexOf(document.activeElement) + step + options.length) % options.length].click();
  });
  return group;
}

function swatches(label, key, palette) {
  return el("fieldset", {}, el("legend", {}, label), radios(label, "swatches", Object.entries(palette).map(([id, [main]]) => el("button", {
    type: "button", role: "radio", class: "swatch", "data-focus": `${key}-${id}`, "aria-checked": String(state.look[key] === id), "aria-label": text().colors[id], title: text().colors[id], style: { "--color": main }, onclick: () => setLook(key, id)
  }))));
}

function lookPanel() {
  const { categories } = state.catalog;
  const category = state.category, { optional, parts } = categories[category], [x, y, width, height] = CROPS[category];
  const choice = (id, name) => {
    const canvas = el("canvas", { "aria-hidden": "true" });
    // Show a part on its own companion, with a hat or long hair out of the way of what is being chosen.
    const plain = category === "hair" || category === "face" ? { headwear: "none", accessory: "none" } : category === "top" || category === "bottom" ? { accessory: "none" } : {};
    paint(canvas, compose(state.catalog, { ...state.look, ...plain, [category]: id }), { x, y, width, height });
    return el("button", { type: "button", role: "radio", class: "part", "data-focus": `${category}-${id}`, "aria-checked": String(state.look[category] === id), onclick: () => {
      const color = parts[id]?.color;
      // The first time a part is put on, it comes in its own colour.
      if (color && state.look[category] === "none") state.look = { ...state.look, [`${category}_color`]: color };
      setLook(category, id);
    } }, canvas, name);
  };
  const chosen = parts[state.look[category]];
  return [
    el("div", { class: "pair" },
      el("label", { class: "field" }, text().name, el("input", { value: state.name, maxlength: 40, placeholder: text().namePlaceholder, autocomplete: "off", oninput: (event) => { state.name = event.target.value; changed(false); } })),
      swatches(text().skin, "skin", SKINS)),
    el("div", { class: "kinds", role: "tablist" }, CATEGORIES.map((id) => el("button", { type: "button", role: "tab", class: "kind", "data-focus": `kind-${id}`, "aria-selected": String(id === category), onclick: () => { state.category = id; draw(); } }, text().categories[id]))),
    radios(text().categories[category], "parts", [...(optional ? [choice("none", text().none)] : []), ...Object.entries(parts).map(([id, part]) => choice(id, part.name[language()]))]),
    category === "hair" || (category === "face" && state.look.face === "beard") ? swatches(text().color, "hair_color", HAIR_COLORS) : chosen?.color ? swatches(text().color, `${category}_color`, COLORS) : null
  ];
}

function personalityPanel() {
  return [host.room?.() ?? null, el("p", { class: "lede" }, text().personalityHelp), ...Object.keys(text().sliders).map((id) => {
    const [name, low, high] = text().sliders[id];
    const fill = (value) => `${(value - 1) * 25}%`;
    const spoken = (value) => value <= 2 ? low : value >= 4 ? high : `${low} / ${high}`;
    return el("div", { class: "slider" },
      el("label", { for: id }, name),
      el("input", { id, type: "range", min: 1, max: 5, step: 1, value: state.settings[id], "aria-valuetext": spoken(state.settings[id]), style: { "--fill": fill(state.settings[id]) }, oninput: (event) => {
        state.settings[id] = Number(event.target.value);
        event.target.style.setProperty("--fill", fill(state.settings[id]));
        event.target.setAttribute("aria-valuetext", spoken(state.settings[id]));
        changed(false);
        speak();
      } }),
      el("div", { class: "ends", "aria-hidden": "true" }, el("span", {}, low), el("span", {}, high)));
  })];
}

function purposePanel() {
  return [el("p", { class: "lede" }, text().purposeHelp), el("div", { class: "purposes" }, Object.keys(text().purposes).map((id) => {
    const [name, detail] = text().purposes[id];
    return el("button", { type: "button", role: "checkbox", class: "purpose", "data-focus": id, "aria-checked": String(state.purposes.includes(id)), onclick: () => {
      state.purposes = state.purposes.includes(id) ? state.purposes.filter((other) => other !== id) : [...state.purposes, id];
      changed();
    } }, el("strong", {}, name), el("span", {}, detail));
  }))];
}

function drawFoot() {
  const foot = root.querySelector(".foot");
  if (!foot) return;
  const failed = Boolean(state.status) && state.failed && !state.saving;
  const status = failed || (!state.dirty && !state.saving) ? state.status : text().saving;
  foot.replaceChildren(
    el("div", { class: `status${failed ? " waiting" : ""}`, role: "status" }, failed ? icon("alert") : null, el("span", {}, status)),
    ...(state.tab === "look" ? [
      iconButton("back", text().reset, () => { state.look = { ...DEFAULT_LOOK }; changed(); }, "reset"),
      iconButton("surprise", text().shuffle, shuffle, "shuffle")
    ] : []),
    failed ? button(text().retry, save, { class: "button primary" }) : button(host.inside ? text().rooms.shelfBack : text().goOn, () => host.close(), { class: "button", "data-focus": "go-on" }));
}

function draw() {
  const focus = document.activeElement?.dataset?.focus, scroll = root.querySelector(".body")?.scrollTop ?? 0;
  const panels = { look: lookPanel, personality: personalityPanel, purpose: purposePanel };
  root.replaceChildren(el("div", { class: "studio" }, stage(), el("section", { class: "panel" },
    el("header", { class: "bar" },
      el("h2", {}, text().title)),
    el("div", { class: "tabs", role: "tablist" }, Object.entries(text().steps).map(([id, label]) => el("button", { type: "button", role: "tab", class: "tab", "data-focus": `tab-${id}`, "aria-selected": String(state.tab === id), onclick: () => { clearTimeout(quiet); state.tab = id; state.move = "idle"; draw(); root.querySelector(".body").scrollTop = 0; } }, label))),
    el("div", { class: "body" }, panels[state.tab]()),
    el("footer", { class: "foot" }))));
  drawFoot();
  root.querySelector(".body").scrollTop = scroll;
  if (focus) root.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
  animate();
}

addEventListener("beforeunload", (event) => { if (state.dirty) event.preventDefault(); });

/** Save at once what the last moment changed; called when the window closes. */
export const keep = () => save();

/**
 * Show the studio in `place`. `shown` hears the new name and look at once and `saved`
 * once they are kept, `signedOut` that the session ended, and `close`
 * leads back to the library. `room` makes the settings of the mentorship room one stands in. What was being edited before is still there.
 */
export async function openStudio(place, { catalog, shown, saved, signedOut, close, room }) {
  root = place;
  host = { shown, saved, signedOut, close, room, inside: Boolean(room?.()) };
  state.catalog = catalog;
  state.move = "idle";
  if (!state.dirty) {
    state.status = "";
    try { adopt(await call("GET", "companion")); } catch (error) {
      if (error.code === "signed_out") return signedOut(error);
      return place.replaceChildren(el("p", { class: "blank error", role: "alert" }, explain(error)));
    }
  }
  if (root === place) draw();
}
