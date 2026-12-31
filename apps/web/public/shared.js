// What the studio and the library room share: elements, requests, language, sign-in, and the moving companion.
import { ANIMATIONS, compose, paint } from "./companion.js";
import { ICONS } from "./pixels.js";
import { STRINGS } from "./strings.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

const stored = (() => { try { return localStorage.getItem("language"); } catch { return null; } })();
let current = stored === "tr" || stored === "en" ? stored : navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
export const language = () => current;
export const text = () => STRINGS[current];
export function setLanguage(next) {
  current = next;
  try { localStorage.setItem("language", current); } catch { /* private mode: the choice lasts until reload */ }
}

export const toggleLanguage = () => setLanguage(current === "tr" ? "en" : "tr");

/** Build an element: attributes, `on…` handlers, and children. Text is always set as text, never as HTML. */
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "style") for (const [name, setting] of Object.entries(value)) node.style.setProperty(name, setting);
    else if (value !== false && value !== null && value !== undefined) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined));
  return node;
}
export const button = (label, onclick, attributes = {}) => el("button", { type: "button", class: "button", onclick, ...attributes }, el("span", {}, label));
export function icon(name) {
  const canvas = el("canvas", { class: "icon", "aria-hidden": "true" });
  paint(canvas, ICONS[name]);
  canvas.style.width = `${canvas.width * 2}px`;
  return canvas;
}
/** The sign of the program that answers. */
export const brandMark = (id, size = 26) => id === "gemini" || id === "antigravity" ? el("strong", { "aria-hidden": "true" }, id === "gemini" ? "✦" : "△") : el("img", { src: id === "claude" ? "brand-claude.svg" : "brand-openai.svg", alt: "", width: size, height: size });
export const iconButton = (name, label, onclick, focus) => button(icon(name), onclick, { class: "button square", "aria-label": label, title: label, "data-focus": focus });

export async function call(method, path, body) {
  let response;
  try {
    response = await fetch(`/web/${path}`, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch { throw Object.assign(new Error("offline"), { code: "offline" }); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message ?? "failed"), { code: data.error ?? "failed" });
  return data;
}
export const explain = (error) => text().errors[error.code] ?? text().errors.failed;

const playing = new WeakMap();
/** Play a movement on a canvas until another one starts there or the canvas leaves the page. */
export function play(canvas, catalog, look, move) {
  clearTimeout(playing.get(canvas));
  const frames = ANIMATIONS[move];
  let index = 0;
  const step = () => {
    const frame = frames[index % frames.length];
    paint(canvas, compose(catalog, look, frame));
    index += 1;
    if (!calm.matches && canvas.isConnected) playing.set(canvas, setTimeout(step, frame.ms));
  };
  step();
}

/** The sign-in screen. `signedIn` runs after the owner secret was accepted and may throw to show an error. */
export function door({ app, catalog, look, message = "", signedIn }) {
  document.documentElement.lang = current;
  document.title = `${text().signInTitle} · Life Mentor Agent`;
  const error = el("p", { class: "error", role: "alert" }, message);
  const input = el("input", { type: "password", name: "secret", required: true, autocomplete: "current-password" });
  const submit = el("button", { type: "submit", class: "button primary" }, el("span", {}, text().signIn));
  const canvas = el("canvas", { width: 48, height: 72, "aria-hidden": "true" });
  app.replaceChildren(el("div", { class: "door" }, el("section", { class: "stage", "aria-hidden": "true" }, el("div", { class: "figure" }, canvas)), el("form", { onsubmit: async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      await call("POST", "login", { secret: input.value });
      await signedIn();
    } catch (failure) { error.textContent = explain(failure); submit.disabled = false; input.select(); }
  } },
    el("h1", {}, text().signInTitle), el("p", {}, text().signInHelp),
    el("label", { class: "field" }, text().secret, input), error,
    el("div", { class: "row" }, submit, button(text().language, () => { toggleLanguage(); door({ app, catalog, look, signedIn }); })))));
  input.focus();
  play(canvas, catalog, look, "idle");
}
