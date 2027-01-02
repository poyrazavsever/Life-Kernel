import { glyph as icon } from "./glyph.js";
import { continuation, lessonContext } from "./continuation.js";
import { tabDrafts } from "./handoff.js";
// Talking with the companion, on a page of its own: messages, the answer as it is written, earlier conversations, and starting a meeting.
import { chatPage, talkIcon } from "./chat-page.js";
import { createCompany, speak } from "./company.js";
import { createComposer, fileCard, noteCard } from "./composer.js";
import { countWords, doing, events, firstWords } from "./library.js";
import { parseMarkdown } from "./markdown.js";
import { lessonLink, roomLink } from "./mentorship.js";
import { planButton } from "./plan.js";
import { quizCard } from "./quiz.js";
import { button, call, calm, el, explain, language, text } from "./shared.js";

const words = () => text().talk;
export const TALKS = ["chat", "onboarding", "morning-plan", "daily-circle", "weekly-review", "monthly-review", "quarterly-review"];
const WRITES = new Set(["write_apply", "plan_apply", "week_save", "learning_save"]);
/** One more word every so many milliseconds; when much is waiting, more than one at a time. */
const PACE = 55, BEHIND = 40, HURRY = 18;

/**
 * The talk view. `room` lends what the room already has: rendering of notes, the companion's look, a refresh of the
 * shelves, and what to do when the session ended.
 */
export function createTalk(room) {
  let place, kind = "", mentorship = null, talk = null, answer = null, following = 0, company, page, composer, body, writing, written = 0, finished, turn = 0, fresh = false, stick = false;
  const drafts = tabDrafts();
  let handoff, context;
  function attach() {
    handoff?.close();
    handoff = continuation({scope:asked(),vault:room.vault(),composer,store:drafts,shared:room.agent()?.drafts,lost});
    page.under.prepend(handoff.bar);
  }
  function contextLinks() {
    context?.remove();
    if (!mentorship) return;
    context=lessonContext(mentorship.path,room.overview(),talk?.id ?? (fresh ? "new" : ""));
    page.scroll.before(context);
  }

  const title = () => mentorship ? mentorship.title : kind === "chat" ? words().chat : kind === "onboarding" ? words().onboarding : text().room.meetings[kind][0];
  const lost = (error) => { if (error.code === "signed_out") { room.signedOut(error); return true; } return false; };
  const atEnd = () => { const { scrollTop, clientHeight, scrollHeight } = page.scroll; return scrollTop + clientHeight >= scrollHeight - 120; };
  const toEnd = () => { stick = true; page.scroll.scrollTop = page.scroll.scrollHeight; };
  const real = () => matchMedia("(hover: hover)").matches;

  const bubble = (from, children, extra = {}) => el("li", { class: from, ...extra }, el("span", { class: "visually-hidden" }, from === "owner" ? `${text().room.you}: ` : `${room.name()}: `), el("div", { class: "speech" }, children));
  const message = ({ from, text: said, files = [], notes = [], quiz }) => bubble(from, from === "owner" ? [files.length || notes.length ? el("ul", { class: "files" }, notes.map((note) => noteCard(note)), files.map((file) => fileCard(file))) : null, said ? el("p", {}, said) : null, said ? planButton(said, from, room) : null] : [...room.render(parseMarkdown(said)), quiz ? quizCard(quiz) : null, said ? planButton(said, from, room) : null, said && navigator.clipboard ? copy(said) : null].filter(Boolean));
  const copy = (said) => { const node = el("button", { type: "button", class: "copy", "aria-label": words().copy, title: words().copy, onclick: async () => { try { await navigator.clipboard.writeText(said); node.title = words().copied; node.replaceChildren(icon("check")); setTimeout(() => { node.title = words().copy; node.replaceChildren(icon("copy")); }, 1500); } catch { /* the text can still be selected */ } } }, icon("copy")); return node; };

  /** Where the next word will come: the end of the last paragraph or list item. */
  function pen(speech) {
    let end = speech.lastElementChild;
    while (end && /^(UL|OL|LI|BLOCKQUOTE)$/.test(end.tagName) && end.lastElementChild) end = end.lastElementChild;
    if (end && /^(P|LI|H\d)$/.test(end.tagName)) end.append(el("span", { class: "pen", "aria-hidden": "true" }));
  }
  function paint() {
    const last = body?.querySelector(".answer");
    if (!last || !answer) return;
    const stay = atEnd();
    const speech = last.querySelector(".speech"), all = written >= countWords(answer.text);
    speech.replaceChildren(...room.render(parseMarkdown(firstWords(answer.text, written))));
    if (written && !(all && answer.tool)) pen(speech);
    // Its figure shows that it is thinking or reading; here only screen readers are told, and the bubble waits for words.
    last.classList.toggle("waiting", !written);
    const now = all && (answer.tool || !answer.text) ? words()[doing(answer.tool)] : "", told = last.querySelector(".doing");
    if (told && told.textContent !== now) told.textContent = now;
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

  /** What a slash offers here. */
  function commands() {
    const names = words().commands, go = (icon, [name, label, say], run) => ({ icon, name, label, say, run });
    const acts = mentorship ? Object.entries(text().rooms.acts).filter(([id]) => id !== "interview" && (id !== "homework" || mentorship.kind === "software")).map(([id, [label, said]]) => ({ icon: { exam: "exam", practice: "cards", homework: "folder" }[id] ?? "book", name: names[id] ?? id, label, run: () => void say({ text: said, act: id }) })) : [];
    return [...acts, go("pen", names.fresh, startFresh), go("sun", names.plan), go("flag", names.sum), go("talk", names.next), go("book", names.note, () => composer.pickNote()), go("file", names.file, () => composer.pick()), go("folder", names.folder, () => composer.pickFolder()),
      ...(room.agent()?.web ? [go("web", names.web, () => composer.toggleWeb())] : []), go("search", names.find, () => page.seek()),
      ...(mentorship ? [] : room.meetings()).filter(([id]) => names[id]).map(([id, label]) => go(talkIcon(id), [names[id], label], () => { location.hash = `#/talk/${id}`; }))];
  }
  function startFresh() {
    location.hash = mentorship ? lessonLink(mentorship.path,"new") : "#/talk/chat/new";
  }
  function ideas() {
    if (mentorship) return el("div", { class: "ideas" }, (mentorship.total ? ["lesson", ...(mentorship.practice.due.length ? ["practice"] : []), ...(mentorship.kind === "software" ? ["homework"] : []), "exam", "next"] : ["interview"]).map((id) => button(text().rooms.acts[id][0], () => void say({ text: text().rooms.acts[id][1], act: id, web: composer.web() }), { class: "button small" })));
    const { plan, web, file } = words().ideas;
    const idea = ([label, say], then) => button(label, () => { composer.fill({ text: say, ...then }); composer.focus(); }, { class: "button small" });
    return el("div", { class: "ideas" }, idea(plan), room.agent()?.web ? idea(web, { web: true }) : null, button(file[0], () => { composer.fill({ text: file[1] }); composer.pick(); }, { class: "button small" }));
  }

  function draw(problem = "") {
    if (!place || !talk) return;
    contextLinks();
    const { messages } = talk, busy = Boolean(answer), empty = messages.length === 0 && !busy, chat = kind === "chat";
    const list = el("ol", { class: "messages" }, messages.map(message));
    if (busy) { if (messages.at(-1)?.from === "owner") list.lastElementChild.classList.add("new"); const next = bubble("companion", [], { class: "companion answer new waiting" }); next.append(el("p", { class: "doing visually-hidden", role: "status" })); list.append(next); }
    const failed = !busy && talk.error && talk.error !== "agent_stopped" ? talk.error : "";
    const help = mentorship ? (mentorship.nextAction ? text().rooms.sayNext(mentorship.nextAction) : text().rooms.then) : chat ? words().chatHelp : kind === "onboarding" ? words().onboardingHelp : words().meetingHelp;
    page.node.classList.toggle("empty", empty);
    page.title.textContent = mentorship ? mentorship.title : empty ? "" : chat ? messages.find(({ from, text: said }) => from === "owner" && said)?.text.slice(0, 90) ?? title() : title();
    body.replaceChildren(...[
      empty ? null : list,
      company.node,
      empty ? el("div", { class: "start" }, el("h2", {}, chat && !mentorship ? words().greet[room.phase()] : title()), speak(help, 500), chat ? ideas() : button(kind === "onboarding" ? words().meet : words().begin, () => say({ web: composer.web() }), { class: "button primary" })) : null,
      problem || failed ? el("p", { class: "error", role: "alert" }, problem || (text().errors[failed] ?? text().errors.agent_failed)) : null,
      !busy && !empty && (talk.unanswered || failed) ? button(words().again, () => say({ web: composer.web() })) : null,
      el("p", { class: "visually-hidden", role: "status" }, busy ? words().thinking : "")
    ].filter(Boolean));
    composer.node.hidden = !chat && empty;
    if (handoff) handoff.bar.hidden = composer.node.hidden;
    composer.busy(busy);
    if (busy) paint();
  }

  /** Bring the list at the side up to date. It is a help, so the page goes on without it. */
  async function relist() {
    const here = page;
    try { const talks = await call("POST", "talks", where()); if (here === page) page?.conversations(talks, talk?.id); } catch (error) { lost(error); }
  }

  async function say({ text: said = "", files = [], notes = [], web, spoken = false, act }) {
    if (answer || !talk) return;
    const mine = turn, before = talk, sent = Boolean(said || files.length || notes.length);
    if (sent) talk = { ...talk, messages: [...talk.messages, { from: "owner", text: said, files, notes }] };
    delete talk.error;
    answer = { text: "", tool: "" };
    written = 0;
    draw();
    toEnd();
    try {
      const payload = { kind, ...where(), ...(act ? { act } : {}), lang: language(), web, ...(said ? { text: said } : {}), ...(files.length ? { files: files.map(({ id }) => id) } : {}), ...(notes.length ? { notes: notes.map(({ path }) => path) } : {}), ...(fresh ? { fresh: true } : talk.id ? { id: talk.id } : {}), ...(spoken ? { spoken } : {}) };
      const begun = await call("POST", "talk/say", handoff.prepare(payload,sent && !act ? { text: said, files, notes, spoken } : null));
      if (!begun.id) throw Object.assign(new Error(), {code:"offline"});
      if (mine !== turn) return;
      handoff.accepted(sent && !act);
      const created = !talk.id;
      talk.id = begun.id;
      if (created) {
        attach();
        if (fresh) room.pin(mentorship ? lessonLink(mentorship.path,talk.id) : "#/talk/chat/"+talk.id);
      }
    } catch (error) {
      if (mine !== turn) return void lost(error);
      answer = null;
      company?.act("idle");
      if (sent && !act) {
        const typed = composer.draft();
        composer.fill({ text: [said,typed.text].filter(Boolean).join("\n"), files:[...files,...typed.files], notes:[...notes,...typed.notes], spoken });
      }
      handoff.failed(error);
      if (lost(error)) return;
      talk = before;
      return draw(error.code==="draft_changed" ? "" : explain(error));
    }
    fresh = false;
    void relist();
    void follow();
  }

  const where = () => mentorship ? { room: mentorship.path } : {};
  const asked = () => ({ kind, ...where(), ...(talk?.id ? { id: talk.id } : {}) });
  /** Read the answer while it is written. A dropped connection is picked up again; the server keeps writing meanwhile. */
  async function follow() {
    const mine = following += 1, here = () => mine === following;
    const abort = new AbortController();
    stopFollowing = () => { following += 1; abort.abort(); };
    for (let wait = 1000; here(); wait = Math.min(wait * 2, 10_000)) {
      try {
        const response = await fetch("/web/talk/follow", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(asked()), signal: abort.signal });
        if (!response.ok) throw Object.assign(new Error(), { code: (await response.json().catch(() => ({}))).error ?? "failed" });
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done || !here()) break;
          const read = events(buffer + value);
          buffer = read.rest;
          for (const event of read.events) {
            if (event.type === "state") { handoff.reconnect(false); talk = event.talk; answer = event.talk.answering ?? answer ?? { text: "", tool: "" }; paint(); wait = 1000; }
            if (event.type === "text") { answer.text = event.replace ? event.text : answer.text + event.text; answer.tool = ""; repaint(); }
            if (event.type === "tool") { if (WRITES.has(answer.tool)) void room.refresh(); answer.tool = event.tool; repaint(); }
            if (event.type === "end") return void await finish();
          }
        }
      } catch (error) { if (!here() || lost(error)) return; }
      if (here()) handoff.reconnect(true);
      if (here()) await new Promise((resolve) => { setTimeout(resolve, wait); });
    }
  }
  let stopFollowing = () => {};

  async function finish() {
    const mine = turn;
    if (answer) await writtenOut();
    if (mine !== turn || !place) return;
    const stay = atEnd();
    try { const done = await call("POST", "talk", asked()); if (mine !== turn) return; talk = done; } catch (error) { if (lost(error) || mine !== turn) return; handoff.reconnect(true); return void follow(); }
    answer = null;
    company?.act("idle");
    await room.refresh();
    if (mine !== turn) return;
    draw();
    void relist();
    if (stay) toEnd();
    if (real()) composer.focus();
  }

  function leave() {
    turn += 1;
    handoff?.close();
    handoff = context = undefined;
    composer?.close();
    stopFollowing();
    clearTimeout(writing);
    writing = undefined;
    finished?.();
  }

  return {
    /** Show a kind of talk in a place on the page: the one that goes on, or an earlier one by its ID. */
    async open(target, wanted, which, within = null, act = "", voice = false) {
      leave();
      const mine = turn;
      place = target; kind = wanted; mentorship = within; talk = null; answer = null; fresh = false;
      company = createCompany({ ...room.company(), title: title() });
      body = el("div", { class: "column talk-body" }, el("p", { role: "status" }, words().opening));
      page = chatPage({ meetings: mentorship ? [] : room.meetings(), link: (id) => `#/talk/${id}`, kind: which ? "" : wanted, leave: mentorship ? () => { location.hash = roomLink(within.path); } : room.leave, ...(mentorship ? { back: text().rooms.shelfBack, listed: (id) => lessonLink(within.path, id) } : {}), fresh: startFresh, search: async (query) => { try { return await call("POST", "talks", { query, ...where() }); } catch (error) { lost(error); return []; } } });
      composer = createComposer({ send: say, stop: () => call("POST", "talk/stop").catch(lost), lost, web: Boolean(room.agent()?.web), agent: room.agent, books: room.books, commands, ears: room.ears, place: () => mentorship?.path });
      composer.node.hidden = true;
      page.scroll.append(body);
      page.scroll.addEventListener("scroll", () => { stick = atEnd(); });
      // A picture takes its height only once it is loaded.
      page.scroll.addEventListener("load", () => { if (stick) toEnd(); }, true);
      page.under.append(composer.node);
      const shell = page.node, over = (on) => shell.classList.toggle("dropping", on);
      shell.dataset.drop = words().files.drop;
      shell.addEventListener("dragover", (event) => { if (composer.node.hidden || !event.dataTransfer.types.includes("Files")) return; event.preventDefault(); over(true); });
      shell.addEventListener("dragleave", (event) => { if (!shell.contains(event.relatedTarget)) over(false); });
      shell.addEventListener("drop", (event) => { over(false); if (composer.node.hidden || !event.dataTransfer.files.length) return; event.preventDefault(); void composer.drop(event.dataTransfer); });
      place.replaceChildren(shell);
      let found;
      const anew = which === "new" && kind === "chat";
      try { found = anew ? { kind, messages: [] } : await call("POST", "talk", { kind, ...where(), ...(which ? { id: which } : {}) }); } catch (error) {
        if (mine === turn && !lost(error)) {
          body.replaceChildren(el("p", { class: "error", role: "alert" }, explain(error)),button(words().again,()=>location.reload()));
          void relist();
        }
        return;
      }
      if (mine !== turn) return;
      fresh = anew;
      talk = found;
      attach();
      answer = found.answering ?? null;
      // What was written before this window opened stands there already.
      written = answer ? countWords(answer.text) : 0;
      draw();
      company.enter(talk.messages.length === 0);
      void relist();
      if (talk.messages.length) toEnd();
      if (voice && !answer && kind === "chat") composer.voice();
      // An interview that was left half way goes on where it stopped.
      if (answer) void follow(); else if (act && !(act === "interview" && talk.messages.length)) void say({ text: text().rooms.acts[act][1], act, web: composer.web() }); else if (real()) composer.focus();
    },
    /** Look again at what is on the page: questions were answered on their own screen, and the mentor is writing about them. */
    async reload() {
      if (!place || !talk?.id || answer) return;
      const mine = turn;
      let found;
      try { found = await call("POST", "talk", asked()); } catch (error) { return void lost(error); }
      if (mine !== turn || answer) return;
      talk = found;
      answer = found.answering ?? null;
      written = 0;
      draw();
      toEnd();
      if (answer) void follow();
    },
    clearDrafts() { drafts.clear(); },
    close() { if (place) leave(); company = undefined; composer = undefined; page = undefined; body = undefined; place = undefined; kind = ""; mentorship = null; talk = null; answer = null; }
  };
}
