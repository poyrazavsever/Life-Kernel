// Talking with the companion in the library room: messages, the answer as it is written, and starting a meeting.
import { createCompany, dots, speak } from "./company.js";
import { countWords, doing, events, firstWords } from "./library.js";
import { parseMarkdown } from "./markdown.js";
import { button, call, calm, el, explain, icon, language, text } from "./shared.js";
import { canListen, canSpeak, createVoice, knowsVoice, learnVoice } from "./voice.js";

const words = () => text().talk;
export const TALKS = ["chat", "onboarding", "morning-plan", "daily-circle", "weekly-review", "monthly-review", "quarterly-review"];
const WRITES = new Set(["write_apply"]);
/** One more word every so many milliseconds; when much is waiting, more than one at a time. */
const PACE = 55, BEHIND = 40, HURRY = 18;

/**
 * The talk view. `room` lends what the room already has: rendering of notes, the companion's look, a refresh of the
 * shelves, and what to do when the session ended.
 */
export function createTalk(room) {
  let place, kind = "", talk = null, answer = null, following = 0, company, body, writing, written = 0, finished;
  const drafts = new Map();
  // ---- talking aloud ----
  const strip = el("div", { class: "voice-strip", role: "status", hidden: true });
  const voice = createVoice({
    language,
    write(heard) { const input = place?.querySelector("textarea"); if (!input) return; input.value = [typed, heard].filter(Boolean).join(" "); input.dispatchEvent(new Event("input")); },
    send() { const body = place?.querySelector("textarea")?.value.trim(); if (body && !answer) void say({ text: body }); },
    changed(now, problem, before) {
      if (now === "listening") typed = place?.querySelector("textarea")?.value.trim() ?? "";
      showVoice(problem);
      if (!answer) { company?.act(now === "speaking" ? "talk" : "idle"); if (before === "speaking") room.rested(); }
    }
  });
  let typed = "";
  const hasVoice = () => canListen() || canSpeak();
  const voiceName = () => canListen() ? words().voice.talk : words().voice.read;
  function showVoice(problem = "") {
    const spoken = words().voice, now = voice.state(), toggle = place?.querySelector(".mic");
    toggle?.setAttribute("aria-pressed", String(voice.on()));
    toggle?.setAttribute("aria-label", voice.on() ? spoken.off : voiceName());
    toggle?.setAttribute("title", voice.on() ? spoken.off : voiceName());
    strip.dataset.state = now;
    strip.hidden = !voice.on() && !problem;
    strip.replaceChildren(...(problem ? [el("p", {}, spoken.problems[problem])] : voice.on() ? [
      el("p", {}, spoken[now], now === "ready" ? null : dots(), voice.readable() ? null : el("span", { class: "quiet" }, ` ${spoken.noVoice}`)),
      now === "speaking" ? button(spoken.skip, () => voice.hush()) : null
    ].filter(Boolean) : []));
  }
  /** Before the first time, say who hears you. `go` runs from the press itself, or browsers refuse the microphone. */
  function askVoice(go) {
    if (knowsVoice() || !canListen()) return go();
    strip.hidden = false;
    strip.dataset.state = "ask";
    strip.replaceChildren(el("p", {}, words().voice.known), button(words().voice.begin, () => { learnVoice(); go(); }, { class: "button primary" }), button(words().voice.notNow, () => showVoice()));
    strip.scrollIntoView({ block: "nearest" });
  }
  const switchVoice = () => { if (voice.on()) voice.stop(); else askVoice(() => voice.start(!answer)); };
  const mic = () => hasVoice() ? el("button", { type: "button", class: "button square mic", onclick: switchVoice }, el("span", {}, icon(canListen() ? "mic" : "speaker"))) : null;

  const title = () => kind === "chat" ? words().chat : kind === "onboarding" ? words().onboarding : text().room.meetings[kind][0];
  const lost = (error) => { if (error.code === "signed_out") { room.signedOut(error); return true; } return false; };
  const paper = () => place.closest(".pages");
  const atEnd = () => { const { scrollTop, clientHeight, scrollHeight } = paper(); return scrollTop + clientHeight >= scrollHeight - 120; };
  const toEnd = () => { paper().scrollTop = paper().scrollHeight; };

  const bubble = (from, children, extra = {}) => el("li", { class: from, ...extra }, el("span", { class: "visually-hidden" }, from === "owner" ? `${text().room.you}: ` : `${room.name()}: `), el("div", { class: "speech" }, children));
  const message = ({ from, text: body }) => bubble(from, from === "owner" ? el("p", {}, body) : room.render(parseMarkdown(body)));

  /** Where the next word will come: the end of the last paragraph or list item. */
  function pen(speech) {
    let end = speech.lastElementChild;
    while (end && /^(UL|OL|LI|BLOCKQUOTE)$/.test(end.tagName) && end.lastElementChild) end = end.lastElementChild;
    if (end && /^(P|LI|H\d)$/.test(end.tagName)) end.append(el("span", { class: "pen", "aria-hidden": "true" }));
  }
  function paint() {
    const last = place?.querySelector(".answer");
    if (!last || !answer) return;
    const stay = atEnd();
    const speech = last.querySelector(".speech"), all = written >= countWords(answer.text);
    speech.replaceChildren(...room.render(parseMarkdown(firstWords(answer.text, written))));
    if (written && !(all && answer.tool)) pen(speech);
    if (all && (answer.tool || !answer.text)) speech.append(el("p", { class: "doing" }, words()[doing(answer.tool)], dots()));
    company?.act(!all ? "talk" : !answer.text && !answer.tool ? "think" : answer.tool ? "read" : "talk");
    if (stay) toEnd();
  }
  /** Write the next word. The answer may come in lumps; it is written evenly all the same. */
  function write() {
    writing = undefined;
    if (!answer) return finished?.();
    const all = countWords(answer.text);
    written = calm.matches || document.hidden ? all : Math.min(all, written + Math.max(1, Math.ceil((all - written) / (answer.ended ? HURRY : BEHIND))));
    paint();
    if (written < all) writing = setTimeout(write, PACE); else finished?.();
  }
  const repaint = () => { writing ??= setTimeout(write, PACE); };
  /** The answer is complete; wait until its last word stands on the page. */
  const writtenOut = () => new Promise((resolve) => { answer.ended = true; finished = () => { finished = undefined; resolve(); }; repaint(); });

  function draw(problem = "") {
    if (!place || !talk) return;
    const { messages } = talk, busy = Boolean(answer), empty = messages.length === 0;
    const list = el("ol", { class: "messages" }, messages.map(message));
    if (busy) { if (messages.at(-1)?.from === "owner") list.lastElementChild.classList.add("new"); list.append(bubble("companion", [], { class: "companion answer new" })); }
    const failed = !busy && talk.error && talk.error !== "agent_stopped" ? talk.error : "";
    const input = el("textarea", { rows: "1", "aria-label": words().write, placeholder: words().write, maxlength: "8000", disabled: busy, oninput: (event) => { drafts.set(kind, input.value); grow(); if (event.isTrusted) voice.typing(); }, onkeydown: (event) => {
      // Enter sends with a real keyboard; on a phone it starts a new line, and the button sends.
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(hover: hover)").matches) { event.preventDefault(); form.requestSubmit(); }
    } });
    input.value = drafts.get(kind) ?? "";
    const grow = () => { input.style.setProperty("height", "auto"); input.style.setProperty("height", `${Math.min(input.scrollHeight + 6, 180)}px`); };
    const form = el("form", { class: "say", onsubmit: (event) => { event.preventDefault(); const body = input.value.trim(); if (body && !answer) void say({ text: body }); } },
      mic(), input, busy ? button(words().stop, () => { voice.hush(); void call("POST", "talk/stop").catch(lost); }) : el("button", { type: "submit", class: "button primary" }, el("span", {}, words().send)));
    body.replaceChildren(...[
      kind === "chat" && !empty && !busy ? el("div", { class: "talk-top" }, el("button", { type: "button", class: "link", onclick: () => { talk = { kind, messages: [] }; fresh = true; draw(); place.querySelector("textarea").focus(); } }, words().fresh)) : null,
      empty && !busy ? el("div", { class: "start" }, el("div", { class: "speech" }, speak(kind === "chat" ? words().chatHelp : kind === "onboarding" ? words().onboardingHelp : words().meetingHelp, 900)), kind === "chat" ? null : button(kind === "onboarding" ? words().meet : words().begin, () => say({}), { class: "button primary" }), kind === "chat" || !hasVoice() ? null : button(canListen() ? words().voice.start : words().voice.startRead, () => askVoice(() => { voice.start(false); void say({}); }))) : list,
      problem || failed ? el("p", { class: "error", role: "alert" }, problem || (text().errors[failed] ?? text().errors.agent_failed)) : null,
      !busy && !empty && (talk.unanswered || failed) ? button(words().again, () => say({})) : null,
      el("div", { class: "waiting-place" }),
      strip,
      kind !== "chat" && empty && !busy ? null : form,
      el("p", { class: "visually-hidden", role: "status" }, busy ? words().thinking : "")
    ].filter(Boolean));
    grow();
    waiting();
    if (voice.on() || strip.dataset.state !== "ask") showVoice(); else strip.hidden = true;
    if (busy) paint();
  }
  let fresh = false;

  function waiting() {
    const strip = place?.querySelector(".waiting-place"), count = room.waiting();
    strip?.replaceChildren(...(count > 0 ? [el("p", { class: "waiting-strip" }, el("span", {}, words().waiting(count)), " ", el("a", { href: "#/changes" }, words().look))] : []));
  }

  async function say({ text: said }) {
    const asked = kind, before = talk;
    if (said) { talk = { ...talk, messages: [...talk.messages, { from: "owner", text: said }] }; drafts.delete(kind); }
    delete talk.error;
    voice.sent();
    answer = { text: "", tool: "" };
    written = 0;
    draw();
    toEnd();
    try { await call("POST", "talk/say", { kind, lang: language(), requestId: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, ...(said ? { text: said } : {}), ...(fresh ? { fresh: true } : {}), ...(voice.on() ? { spoken: true } : {}) }); } catch (error) {
      answer = null;
      voice.stop();
      company?.act("idle");
      if (said) drafts.set(asked, said);
      if (lost(error) || kind !== asked) return;
      talk = before;
      return draw(explain(error));
    }
    fresh = false;
    if (kind === asked) void follow();
  }

  /** Read the answer while it is written. A dropped connection is picked up again; the server keeps writing meanwhile. */
  async function follow() {
    const turn = following += 1, here = () => turn === following;
    const abort = new AbortController();
    stopFollowing = () => { following += 1; abort.abort(); };
    for (let wait = 1000; here(); wait = Math.min(wait * 2, 10_000)) {
      try {
        const response = await fetch("/web/talk/follow", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind }), signal: abort.signal });
        if (!response.ok) throw Object.assign(new Error(), { code: (await response.json().catch(() => ({}))).error ?? "failed" });
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done || !here()) break;
          const read = events(buffer + value);
          buffer = read.rest;
          for (const event of read.events) {
            if (event.type === "state") { talk = event.talk; answer = event.talk.answering ?? answer ?? { text: "", tool: "" }; paint(); wait = 1000; }
            if (event.type === "text") { answer.text = event.replace ? event.text : answer.text + event.text; answer.tool = ""; repaint(); voice.hear(answer.text); }
            if (event.type === "tool") { if (WRITES.has(answer.tool)) void room.refresh(); answer.tool = event.tool; repaint(); }
            if (event.type === "end") return void await finish();
          }
        }
      } catch (error) { if (!here() || lost(error)) return; }
      if (here()) await new Promise((resolve) => { setTimeout(resolve, wait); });
    }
  }
  let stopFollowing = () => {};

  async function finish() {
    const asked = kind;
    if (answer) voice.hear(answer.text, true);
    if (answer) await writtenOut();
    if (kind !== asked || !place) return;
    const stay = atEnd();
    try { const done = await call("POST", "talk", { kind }); if (kind !== asked) return; talk = done; } catch (error) { if (lost(error)) return; }
    answer = null;
    company?.act(voice.speaking() ? "talk" : "idle");
    await room.refresh();
    if (kind !== asked) return;
    draw();
    voice.yourTurn();
    room.rested();
    if (stay) toEnd();
    if (matchMedia("(hover: hover)").matches) place.querySelector("textarea")?.focus({ preventScroll: true });
  }

  function leave() {
    voice.stop();
    strip.hidden = true;
    stopFollowing();
    clearTimeout(writing);
    writing = undefined;
    finished?.();
  }

  return {
    /** Show a kind of talk in a place on the page. */
    async open(target, wanted) {
      if (kind === wanted && place === target && talk) return waiting();
      leave();
      Object.assign(target.dataset, { kind: wanted });
      place = target; kind = wanted; talk = null; answer = null; fresh = false;
      company = createCompany({ ...room.company(), title: title() });
      body = el("div", { class: "talk-body" });
      place.replaceChildren(company.node, body);
      body.replaceChildren(el("p", { role: "status" }, words().opening));
      let found;
      try { found = await call("POST", "talk", { kind }); } catch (error) {
        if (kind === wanted && !lost(error)) body.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)));
        return;
      }
      if (kind !== wanted) return;
      talk = found;
      answer = found.answering ?? null;
      // What was written before this window opened stands there already.
      written = answer ? countWords(answer.text) : 0;
      company.enter(talk.messages.length === 0);
      draw();
      if (talk.messages.length) toEnd();
      if (answer) void follow();
    },
    /** Whether an answer is being written; the companion does not leave then. */
    busy: () => Boolean(answer) || voice.speaking(),
    /** The companion goes into the room to put a book away, and comes back. */
    away(gone) { if (gone) company?.leave(); else company?.enter(); },
    close() { leave(); company = undefined; place = undefined; kind = ""; talk = null; answer = null; },
    waiting
  };
}
