// Runs the web app without a server: answers its requests from recorded data. Nothing a visitor types leaves the page.
import { language } from "./shared.js";
import { STRINGS } from "./strings.js";

STRINGS.en.errors.demo = "This does not work in the demo. In your own library it does.";
STRINGS.tr.errors.demo = "Bu, demoda çalışmıyor. Kendi kütüphanende çalışır.";
const NOTE = {
  en: ["Demo: Deniz is invented, and the answers are prepared. Nothing you type is sent anywhere.", "Set up your own", "Start over"],
  tr: ["Demo: Deniz uydurma biri, cevaplar da hazır. Yazdıkların hiçbir yere gitmez.", "Kendininkini kur", "Baştan başlat"]
};
const REPO = "https://github.com/poyrazavsever/mentor-agent";

// What the visitor did, kept until the tab is closed: how far the story is, the companion, and the conversations.
const KEY = "life-mentor-demo-2";
const saved = (() => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } })() ?? { step: 0, companion: null, talks: {} };
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* it lasts until the page is left */ } };

const started = language(), real = window.fetch.bind(window);
const data = real(`../data/${started}.json`).then((response) => response.json());
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const fold = (value) => value.toLocaleLowerCase(started);
const pad = (value) => String(value).padStart(2, "0");

let answering = null;
const nameOf = (demo) => saved.companion ?? demo.companion;
const talkOf = (kind) => ({ kind, id: kind, messages: saved.talks[kind] ?? [], ...(answering?.kind === kind ? { answering: { text: answering.text, tool: answering.tool } } : {}) });

/** The recorded state the story has reached; later ones hold only the notes that differ. */
const at = (demo) => demo.states[saved.step];
const noteAt = (demo, path) => { for (let step = saved.step; step >= 0; step -= 1) if (demo.states[step].notes[path]) return demo.states[step].notes[path]; };

function room(demo, { version }) {
  const state = at(demo), clock = new Date(), today = demo.today, companion = nameOf(demo);
  const now = `${today}T${pad(clock.getHours())}:${pad(clock.getMinutes())}:00`;
  return {
    overview: state.overview, vault: "personal", vaults: ["personal"], version: `demo-${saved.step}`, now, interview: false, backupStopped: false,
    rituals: saved.step === 0 ? [{ id: "daily-circle", state: "due", dueAt: now }] : [{ id: "weekly-review", state: "upcoming", dueAt: `${demo.sunday}T18:00:00` }],
    agent: { id: "codex", name: "Codex", models: [{ id: "gpt-6.3-astra", name: "GPT-6.3-Astra" }, { id: "gpt-6.2-sol", name: "GPT-6.2-Sol" }], model: saved.model ?? null, used: 0, limit: 80, busy: Boolean(answering), tidying: false, tidy: null, home: true },
    companion: { name: companion.name, look: companion.look }, ...(version === `demo-${saved.step}` ? {} : { books: state.books, areas: state.areas })
  };
}

function search(demo, { query }) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return at(demo).books.flatMap((book) => {
    const note = noteAt(demo, book.path), lines = note.body.split("\n").filter((line) => line.trim() && !line.startsWith("# "));
    const score = words.reduce((sum, word) => sum + (fold(book.title).includes(word) ? 5 : 0) + (fold(note.body).includes(word) ? 1 : -100), 0);
    return score > 0 ? [{ score, ...book, excerpt: (lines.find((line) => words.some((word) => fold(line).includes(word))) ?? lines[0] ?? "").trim() }] : [];
  }).sort((a, b) => b.score - a.score).slice(0, 40);
}

/** Write the prepared answer a few words at a time, as a real one arrives. */
async function answer(demo, kind) {
  const said = saved.talks[kind].filter(({ from }) => from === "companion").length, circle = kind === "daily-circle";
  const full = circle && said < demo.talk.circle.length ? demo.talk.circle[said] : demo.talk.other, last = circle && said === demo.talk.circle.length - 1;
  const mine = answering;
  for (const tool of last ? ["note_read", "write_apply"] : ["note_search"]) { mine.tool = tool; mine.send({ type: "tool", tool }); await pause(900); }
  if (last && saved.step === 0) { saved.step = 1; keep(); }
  mine.tool = "";
  for (const piece of full.match(/\S+\s*/g)) {
    if (mine.stopped) break;
    mine.text += piece;
    mine.send({ type: "text", text: piece });
    await pause(45);
  }
  saved.talks[kind].push({ from: "companion", text: mine.text || "…", at: new Date().toISOString() });
  answering = null;
  keep();
  mine.send({ type: "end" });
}

function follow(kind) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream({
    start(stream) {
      const send = (event) => { try { stream.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)); if (event.type === "end") stream.close(); } catch { /* the page stopped listening */ } };
      send({ type: "state", talk: talkOf(kind) });
      if (answering?.kind === kind) answering.send = send; else send({ type: "end" });
    }
  }), { headers: { "content-type": "text/event-stream" } });
}

/** Nobody reads along in the demo, so its code is checked by a few rules. */
function review(needs, code, { quiz: { review: said } }) {
  const missing = needs.filter(([pattern]) => !new RegExp(pattern).test(code)), lines = code.split("\n"), body = lines.findIndex((line) => line.includes("{")) + 1;
  return { right: !missing.length, note: `${missing.length ? said.wrong : said.right} ${said.demo}`, marks: missing.map(([, text, where]) => ({ line: where === "first" ? 1 : Math.max(1, Math.min(lines.length, body + 1)), kind: "wrong", text })) };
}
/** The questions of the demo, answered in the browser. */
const quizOf = (demo) => {
  const { questions, ...rest } = demo.quiz, answers = saved.quiz?.answers ?? [], finished = Boolean(saved.quiz?.finished);
  return { ...rest, id: "demo-quiz", kind: "cards", talk: "chat", room: demo.mentorship.path, finished, questions: questions.map(({ correct, accepted, explain, needs, ...question }, index) => {
    const answer = answers[index] ?? null, kept = saved.quiz?.checks?.[index], right = answer !== null && (needs ? review(needs, answer, demo).right : correct ? answer.join() === correct.join() : accepted.some((one) => one.trim() === answer.trim()));
    return { ...question, ...(kept ? { checked: kept } : {}), answer, ...(answer !== null || finished ? { right, correct: correct ?? [], accepted: accepted ?? [], explain } : {}) };
  }) };
};

const mentorshipOf = (demo) => ({ ...demo.mentorship, ...saved.mentorship, ...(saved.quiz?.finished ? { practice: { due: [], later: demo.mentorship.practice.due.length + demo.mentorship.practice.later } } : {}) });

const answers = {
  "mentorships": (demo) => [mentorshipOf(demo)],
  "mentorship/set": (demo, { status }) => { saved.mentorship = { ...saved.mentorship, status }; keep(); return mentorshipOf(demo); },
  "quiz": quizOf,
  "quiz/answer": (demo, { at: index, answer: given }) => { const all = [...(saved.quiz?.answers ?? [])]; all[index] = given; saved.quiz = { ...saved.quiz, answers: Array.from({ length: demo.quiz.questions.length }, (_, one) => all[one] ?? null) }; keep(); return quizOf(demo); },
  "quiz/check": (demo, { at: index, code }) => {
    const found = review(demo.quiz.questions[index].needs, code, demo), checks = [...(saved.quiz?.checks ?? [])], all = [...(saved.quiz?.answers ?? [])];
    checks[index] = { code, review: found, tries: (checks[index]?.tries ?? 0) + 1 };
    if (found.right) all[index] = code;
    saved.quiz = { answers: Array.from({ length: demo.quiz.questions.length }, (_, one) => all[one] ?? null), checks: Array.from({ length: demo.quiz.questions.length }, (_, one) => checks[one] ?? null) };
    keep();
    return quizOf(demo);
  },
  "quiz/finish": (demo) => { saved.quiz = { ...saved.quiz, finished: true }; keep(); return quizOf(demo); },
  "login": () => ({ ok: true }), "logout": () => ({ ok: true }),
  "library": room, "search": search,
  "note": (demo, { path }) => noteAt(demo, path) ?? { status: 404, error: "not_found" },
  "changes": (demo, { path }) => ({ history: true, changes: at(demo).changes.filter((change) => !path || change.path === path) }),
  "change": (demo, { requestId }) => at(demo).changes.find((change) => change.requestId === requestId),
  "map": (demo) => ({ links: at(demo).links }),
  "desks": () => [], "links": () => [], "backup": () => ({ vaultId: "personal", connected: false }),
  "talk": (demo, { kind, room: inside }) => {
    if (!inside) return talkOf(kind);
    const { questions, finished, title, id } = quizOf(demo);
    return { kind, id: "lesson", messages: demo.lesson.map((message) => message.quiz ? { ...message, at: demo.today, quiz: { id, title, kind: "cards", count: questions.length, answered: questions.filter(({ answer }) => answer !== null).length, finished, right: questions.filter(({ right }) => right).length, judged: questions.length } } : { ...message, at: demo.today }) };
  },
  "agent/model": (_demo, { model }) => { saved.model = model; keep(); return { model }; },
  "talks": (demo, { query = "", room: inside }) => inside ? [{ id: "lesson", kind: "chat", title: demo.lesson[0].text, updatedAt: new Date().toISOString() }] : Object.entries(saved.talks).filter(([, messages]) => messages.length).map(([kind, messages]) => ({ id: kind, kind, title: messages.find(({ from }) => from === "owner")?.text.slice(0, 80) ?? "", updatedAt: messages.at(-1).at })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).flatMap((talk) => {
    const said = query && saved.talks[talk.kind].find((message) => fold(message.text).includes(fold(query)));
    return !query ? [talk] : said ? [{ ...talk, found: said.text.slice(0, 110) }] : [];
  }),
  "talk/say": (demo, { kind, text: body, notes = [], fresh, room: inside }) => {
    if (inside) return { status: 409, error: "demo" };
    if (answering) return { status: 409, error: "busy" };
    if (fresh || !saved.talks[kind]) saved.talks[kind] = [];
    if (body || notes.length) saved.talks[kind].push({ from: "owner", text: body ?? "", ...(notes.length ? { notes: notes.map((path) => ({ path, title: noteAt(demo, path)?.title ?? path })) } : {}), at: new Date().toISOString() });
    answering = { kind, text: "", tool: "", send: () => {} };
    void answer(demo, kind);
    return talkOf(kind);
  },
  "talk/stop": () => { if (answering) answering.stopped = true; return { ok: true }; },
  "companion": (demo, body) => {
    if (body.look) { saved.companion = { name: body.name, settings: body.settings, look: body.look, purposes: body.purposes }; keep(); }
    return { vaultId: "personal", voice: [], companionSha256: "0".repeat(64), methodSha256: "0".repeat(64), ...nameOf(demo) };
  }
};

window.fetch = async (address, options = {}) => {
  if (typeof address !== "string" || !address.startsWith("/web/")) return real(address, options);
  const name = address.slice(5), body = typeof options.body === "string" ? JSON.parse(options.body) : {};
  if (name === "talk/follow") return follow(body.kind);
  const make = answers[name], demo = await data;
  const result = make ? make(demo, body) : { status: 409, error: "demo" };
  return result?.error ? json({ error: result.error }, result.status) : json(result);
};

// Each language has a library of its own, so changing it opens the other one.
setInterval(() => { if (language() !== started) location.reload(); }, 150);

const [note, own, again] = NOTE[started];
const link = Object.assign(document.createElement("a"), { href: `${REPO}#readme`, textContent: own });
const reset = Object.assign(document.createElement("button"), { type: "button", textContent: again, onclick: () => { sessionStorage.removeItem(KEY); location.hash = ""; location.reload(); } });
const bar = Object.assign(document.createElement("aside"), { className: "demo-note" });
bar.append(Object.assign(document.createElement("span"), { textContent: note }), link, reset);
document.body.prepend(bar);
