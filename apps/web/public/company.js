// The companion facing you at the top of a conversation: it walks in, waves, thinks with three dots over its head, and talks.
import { ANIMATIONS, normalizeLook, paint } from "./companion.js";
import { cloud } from "./pixels.js";
import { ORNAMENTS, paper, planks, WINDOW, windowView } from "./scenery.js";
import { calm, el, play } from "./shared.js";
import { drawn, picture } from "./world.js";

const WALK_IN = 1000, TWICE = 2 * ANIMATIONS.wave.reduce((sum, { ms }) => sum + ms, 0);
/** Three dots that hop one after the other. */
export const dots = () => el("span", { class: "dots", "aria-hidden": "true" }, el("i"), el("i"), el("i"));

/** `look` is what the companion wears, `phase` the light outside, and `title` stands on a sign over the wall. */
export function createCompany({ catalog, look, phase, title }) {
  const canvas = el("canvas", { width: catalog.width, height: catalog.height, "aria-hidden": "true" }), figure = el("div", { class: "guest" }, canvas);
  const puff = el("canvas"), thought = el("div", { class: "thought", "aria-hidden": "true" }, puff, dots());
  paint(puff, cloud(48, 24, "down", 14));
  const view = el("canvas", { class: "view", width: WINDOW.width, height: WINDOW.height });
  paint(view, windowView(phase, 0.35));
  const sign = el("h2", {}, title);
  const node = el("header", { class: "company", "data-light": phase, style: { "--paper": picture(paper()), "--planks": picture(planks()) } },
    el("div", { class: "decor", "aria-hidden": "true" }, view, el("div", { class: "ledge" }, drawn(ORNAMENTS[4]()), drawn(ORNAMENTS[5]()))), figure, thought, sign);
  let wanted = "idle", shown = "", settled = false, timer;

  function show(move) {
    if (move === shown) return;
    shown = move;
    play(canvas, catalog, normalizeLook(catalog, look()), move);
  }
  function settle() {
    settled = true;
    thought.classList.toggle("shown", wanted === "think");
    show(wanted);
  }
  const after = (ms, next) => { clearTimeout(timer); timer = setTimeout(next, calm.matches ? 0 : ms); };

  return {
    node,
    /** idle, think, read, or talk. While it is still walking in, it does this once it has arrived. */
    act(move) { wanted = move; if (settled) settle(); },
    /** Stand here already, without walking in. */
    settle() { node.classList.add("here"); shown = ""; settle(); },
    rename(next) { sign.textContent = next; },
    /** Come in from the room; with `wave`, say hello first. */
    enter(wave = false) {
      settled = false;
      thought.classList.remove("shown");
      show("walk");
      requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add("here")));
      after(WALK_IN, () => { if (!wave || wanted !== "idle") return settle(); show("wave"); after(TWICE, settle); });
    },
    leave() {
      settled = false;
      thought.classList.remove("shown");
      show("walk");
      node.classList.remove("here");
      after(WALK_IN, () => {});
    }
  };
}

/** A sentence whose words appear one after the other. All of it takes its place at once, so nothing moves, and it is read out whole. */
export function speak(sentence, delay = 0) {
  const words = sentence.match(/\S+\s*/g) ?? [];
  return el("p", { class: "spoken" }, words.map((word, index) => el("span", { style: { "--at": `${delay + index * 60}ms` } }, word)));
}
