import { CATEGORIES, COLORED, COLORS, compose, DEFAULT_LOOK, HAIR_COLORS, normalizeLook, paint, SKINS } from "./companion.js";
import { button, call, door as signInDoor, el, explain, language, play, text, toggleLanguage } from "./shared.js";
import { sampleSpeech } from "./strings.js";

const SLIDERS = ["warmth", "directness", "humor", "talkativeness", "accountability", "outlook"];
const PURPOSES = ["life", "goals", "career", "learning"];
/** The part of the drawing a thumbnail shows for each category. */
const CROPS = { hair: [0, 7, 48, 36], headwear: [0, 7, 48, 36], face: [4, 18, 40, 26], top: [4, 36, 40, 26], bottom: [4, 50, 40, 22], accessory: [0, 34, 48, 34] };
const app = document.getElementById("app");

const state = {
  catalog: null, server: null, name: "", look: { ...DEFAULT_LOOK }, settings: {}, purposes: [], tab: "look", category: "hair", move: "idle", dirty: false, saving: false, status: "", failed: false, requestId: null
};
// ---- the moving companion ----

function animate() {
  const canvas = document.querySelector(".figure canvas");
  if (canvas && state.catalog) play(canvas, state.catalog, state.look, state.move);
}

/** Talk for a moment, then go back to what the companion was doing. */
let quiet;
function speak() {
  const bubble = document.querySelector(".bubble");
  if (bubble) bubble.textContent = sampleSpeech(language(), state.settings);
  clearTimeout(quiet);
  if (state.move !== "talk") { state.move = "talk"; animate(); }
  quiet = setTimeout(() => { state.move = "idle"; animate(); }, 1800);
}

function stage() {
  const talking = state.tab === "personality";
  return el("section", { class: `stage${talking ? " speaking" : ""}`, "aria-label": state.name || text().title },
    talking ? el("p", { class: "bubble", "aria-live": "polite" }, sampleSpeech(language(), state.settings)) : null,
    el("div", { class: "figure" }, el("canvas", { width: 48, height: 72, "aria-hidden": "true" })),
    el("div", { class: "moves" }, Object.entries(text().moves).map(([id, label]) => el("button", {
      type: "button", class: "move", "aria-pressed": String(state.move === id),
      onclick: (event) => { state.move = id; for (const other of event.target.parentNode.children) other.setAttribute("aria-pressed", String(other === event.target)); animate(); }
    }, label))));
}

// ---- changing things ----

function changed(render = true) {
  state.dirty = true;
  state.status = "";
  state.requestId = null;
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

async function save() {
  state.saving = true;
  state.requestId ??= crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  drawFoot();
  try {
    adopt(await call("PUT", "companion", {
      requestId: state.requestId, companionSha256: state.server.companionSha256, methodSha256: state.server.methodSha256,
      name: state.name.trim(), settings: state.settings, look: state.look, purposes: state.purposes
    }));
    state.status = text().saved;
    state.failed = false;
  } catch (error) {
    if (error.code === "signed_out") { state.saving = false; return door(explain(error)); }
    state.status = explain(error);
    state.failed = true;
  }
  state.saving = false;
  drawFoot();
}

function adopt(server) {
  Object.assign(state, { server, name: server.name, settings: { ...server.settings }, look: normalizeLook(state.catalog, server.look), purposes: [...server.purposes], dirty: false, requestId: null });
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
    category === "hair" || (category === "face" && state.look.face === "beard") ? swatches(text().color, "hair_color", HAIR_COLORS) : chosen?.color ? swatches(text().color, `${category}_color`, COLORS) : null,
    el("div", { class: "tools" },
      el("button", { type: "button", class: "link", "data-focus": "shuffle", onclick: shuffle }, text().shuffle),
      el("button", { type: "button", class: "link", "data-focus": "reset", onclick: () => { state.look = { ...DEFAULT_LOOK }; changed(); } }, text().reset))
  ];
}

function personalityPanel() {
  return [el("p", { class: "lede" }, text().personalityHelp), ...SLIDERS.map((id) => {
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
  return [el("p", { class: "lede" }, text().purposeHelp), el("div", { class: "purposes" }, PURPOSES.map((id) => {
    const [name, detail] = text().purposes[id];
    return el("button", { type: "button", role: "checkbox", class: "purpose", "data-focus": id, "aria-checked": String(state.purposes.includes(id)), onclick: () => {
      state.purposes = state.purposes.includes(id) ? state.purposes.filter((other) => other !== id) : [...state.purposes, id];
      changed();
    } }, el("strong", {}, name), el("span", {}, detail));
  }))];
}

function drawFoot() {
  const foot = document.querySelector(".foot");
  if (!foot) return;
  const status = state.saving ? text().saving : state.status || (state.dirty ? text().unsaved : "");
  foot.replaceChildren(
    el("span", { class: `status${state.status && state.failed ? " error" : ""}`, role: "status" }, status),
    // Once saved, the way on is the library, so the button leads there.
    state.status && !state.failed && !state.dirty && !state.saving ? el("a", { class: "button primary", href: "../room/", "data-focus": "save" }, el("span", {}, text().goOn))
      : button(text().save, save, { class: "button primary", "data-focus": "save", disabled: state.saving || !state.dirty }));
}

function draw() {
  document.documentElement.lang = language();
  document.title = `${text().title} · Life Mentor Agent`;
  const focus = document.activeElement?.dataset?.focus, scroll = document.querySelector(".body")?.scrollTop ?? 0;
  const panels = { look: lookPanel, personality: personalityPanel, purpose: purposePanel };
  app.replaceChildren(el("div", { class: "studio" }, stage(), el("section", { class: "panel" },
    el("header", { class: "bar" },
      el("h1", {}, text().title),
      el("a", { class: "link", href: "../room/" }, text().toRoom),
      el("button", { type: "button", class: "link", "data-focus": "language", onclick: () => { toggleLanguage(); state.status = ""; draw(); } }, text().language),
      el("button", { type: "button", class: "link", onclick: async () => { await call("POST", "logout").catch(() => {}); state.server = null; state.dirty = false; door(); } }, text().signOut)),
    el("div", { class: "tabs", role: "tablist" }, Object.entries(text().steps).map(([id, label]) => el("button", { type: "button", role: "tab", class: "tab", "data-focus": `tab-${id}`, "aria-selected": String(state.tab === id), onclick: () => { clearTimeout(quiet); state.tab = id; state.move = "idle"; draw(); document.querySelector(".body").scrollTop = 0; } }, label))),
    el("div", { class: "body" }, panels[state.tab]()),
    el("footer", { class: "foot" }))));
  drawFoot();
  document.querySelector(".body").scrollTop = scroll;
  if (focus) document.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
  animate();
}

function door(message = "") {
  state.move = "idle";
  signInDoor({ app, catalog: state.catalog, look: state.look, message, signedIn: async () => {
    const server = await call("GET", "companion");
    // Signing back in after a timeout keeps what was being edited.
    if (state.dirty && state.server) state.status = ""; else adopt(server);
    draw();
  } });
}

addEventListener("beforeunload", (event) => { if (state.dirty) event.preventDefault(); });
state.catalog = await (await fetch("parts.json")).json();
try { adopt(await call("GET", "companion")); draw(); } catch (error) { door(error.code === "signed_out" ? "" : explain(error)); }
