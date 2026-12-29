// An open book: the text flows over pages that are turned, never scrolled.
import { calm, el, iconButton } from "./shared.js";
import { pageTurn } from "./sound.js";

const TURN_MS = 620;

/** Lay `content` out on pages. `words` gives the texts. The parts of `content` may ask for a new page in the styles. */
export function createBook(content, words) {
  const flow = el("div", { class: "flow page" }, content);
  const glass = el("div", { class: "glass" }, flow);
  const spreadNode = el("div", { class: "spread" }, glass);
  const table = el("div", { class: "table", tabindex: "-1" }, spreadNode);
  const back = iconButton("left", words().pageBack, () => turn(-1)), on = iconButton("right", words().pageOn, () => turn(1));
  // A number under each page, as in a printed book; the sentence is for screen readers.
  const near = el("span", { class: "folio", "aria-hidden": "true" }), far = el("span", { class: "folio", "aria-hidden": "true" }), number = el("p", { class: "unseen", role: "status" });
  const node = el("div", { class: "paged" }, table, el("div", { class: "pager" }, back, near, far, on, number));
  let at = 0, sides = 1, count = 1, step = 0, turning = false;

  const single = () => node.clientWidth <= 760;
  const last = () => Math.max(0, Math.ceil(count / sides) - 1);
  const show = () => { flow.style.setProperty("transform", `translateX(${-at * step}px)`); };

  /** Work out the pages again: at the start, when the window changes, and when the letters have loaded. */
  function measure() {
    if (!node.isConnected || !glass.clientWidth) return;
    const kept = at * sides;
    sides = single() ? 1 : 2;
    node.classList.toggle("single", sides === 1);
    const width = glass.clientWidth, gap = sides === 2 ? parseFloat(getComputedStyle(node).getPropertyValue("--fold")) : 40;
    const column = Math.floor((width - gap * (sides - 1)) / sides);
    flow.style.setProperty("column-width", `${column}px`);
    flow.style.setProperty("column-gap", `${gap}px`);
    flow.style.setProperty("width", `${column * sides + gap * (sides - 1)}px`);
    count = Math.max(1, Math.round((flow.scrollWidth + gap) / (column + gap)));
    step = sides * (column + gap);
    at = Math.min(last(), Math.floor(kept / sides));
    show();
    foot();
  }
  function foot() {
    const first = at * sides + 1, end = Math.min(count, first + sides - 1);
    number.textContent = words().pages(first === end ? `${first}` : `${first}-${end}`, count);
    near.textContent = sides === 1 ? `${first} / ${count}` : `${first}`;
    far.textContent = sides === 2 && first < count ? `${first + 1}` : "";
    back.disabled = at === 0;
    on.disabled = at === last();
    node.classList.toggle("whole", last() === 0);
  }

  /** One side of what is open now, as a picture of itself for the leaf that turns. */
  function side(which) {
    const copy = spreadNode.cloneNode(true);
    copy.inert = true;
    for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");
    return el("div", { class: `face ${which}`, "aria-hidden": "true" }, copy);
  }
  async function turn(way) { await open(at + way); }
  async function open(wanted) {
    const next = Math.max(0, Math.min(last(), wanted)), way = Math.sign(next - at);
    if (!way || turning) return;
    pageTurn();
    if (calm.matches) { at = next; show(); foot(); return; }
    turning = true;
    const timing = { duration: TURN_MS, easing: "cubic-bezier(.45,.05,.4,1)", fill: "forwards" };
    try {
      if (sides === 1) {
        const leaf = el("div", { class: "leaf-turn whole-side" }, side("all"));
        if (way > 0) { at = next; show(); table.append(leaf); await leaf.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(-105deg)" }], timing).finished; } else {
          // Turning back, the earlier page swings in over the present one.
          at = next; show();
          const arriving = side("all"), under = leaf;
          leaf.classList.add("still");
          const over = el("div", { class: "leaf-turn whole-side" }, arriving);
          table.append(under, over);
          await over.animate([{ transform: "rotateY(-105deg)" }, { transform: "rotateY(0deg)" }], timing).finished;
        }
      } else {
        // The new pages lie underneath. The old half on the far side stays until the leaf lands on it.
        const oldNear = side(way > 0 ? "right" : "left"), oldFar = side(way > 0 ? "left" : "right");
        at = next; show();
        const newFar = side(way > 0 ? "left" : "right");
        oldFar.classList.add("resting", way > 0 ? "at-left" : "at-right");
        newFar.classList.add("reverse");
        const leaf = el("div", { class: `leaf-turn ${way > 0 ? "from-right" : "from-left"}` }, oldNear, newFar);
        table.append(oldFar, leaf);
        await leaf.animate([{ transform: "rotateY(0deg)" }, { transform: `rotateY(${-180 * way}deg)` }], timing).finished;
      }
    } catch { /* the book was closed while a page was in the air */ }
    for (const extra of table.querySelectorAll(".leaf-turn, .resting")) extra.remove();
    turning = false;
    foot();
  }

  // Reaching a link with the Tab key opens the page it is on; the browser's own scrolling is undone.
  glass.addEventListener("scroll", () => { glass.scrollLeft = 0; glass.scrollTop = 0; });
  flow.addEventListener("focusin", (event) => {
    glass.scrollLeft = 0;
    const column = Math.floor((event.target.getBoundingClientRect().left - flow.getBoundingClientRect().left + 2) / step);
    if (column !== at && column >= 0 && !turning) { at = Math.min(last(), column); show(); foot(); }
  });
  node.addEventListener("keydown", (event) => {
    const way = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
    if (way) { event.preventDefault(); void turn(way); }
    if (event.key === "Home" || event.key === "End") { event.preventDefault(); void open(event.key === "Home" ? 0 : last()); }
  });
  let wheeled = 0;
  node.addEventListener("wheel", (event) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    // One turn for one push of the wheel, however many events it sends.
    if (event.timeStamp - wheeled < 500 || Math.abs(event.deltaY) + Math.abs(event.deltaX) < 12) return;
    wheeled = event.timeStamp;
    void turn(Math.sign(Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX));
  }, { passive: false });
  let touch = null;
  table.addEventListener("touchstart", ({ touches }) => { touch = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null; }, { passive: true });
  table.addEventListener("touchend", ({ changedTouches: [end] }) => {
    if (!touch || !end) return;
    const across = end.clientX - touch.x;
    if (Math.abs(across) > 44 && Math.abs(across) > Math.abs(end.clientY - touch.y) * 1.4) void turn(across < 0 ? 1 : -1);
    touch = null;
  }, { passive: true });

  const watcher = new ResizeObserver(() => { if (node.isConnected) measure(); else watcher.disconnect(); });
  watcher.observe(table);
  void document.fonts?.ready.then(measure);
  return { node, focus: () => table.focus({ preventScroll: true }) };
}
