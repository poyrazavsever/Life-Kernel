// The question screen, with exercises to do by hand and an editor to write code in: one question at a time, apart from the conversation. Cards tell at once whether an answer was right; an exam tells at the end.
import { button, call, el, explain, icon, language, text } from "./shared.js";
import { createEditor, showCode } from "./code.js";
import { dots } from "./company.js";
import { byHand, GAP, gapText, handField, solution, untouched } from "./hands.js";
import { parseMarkdown } from "./markdown.js";

const words = () => text().quiz;
/** Where to go on: the first question without an answer, or the last one. */
export const firstOpen = (questions) => { const at = questions.findIndex(({ answer }) => answer === null); return at < 0 ? questions.length - 1 : at; };
/** How many of the questions that can be judged were right. */
export const score = (questions) => { const judged = questions.filter(({ right }) => typeof right === "boolean"); return { right: judged.filter(({ right }) => right).length, judged: judged.length }; };

/** How a quiz stands in the conversation: a card that opens the screen. */
export function quizCard({ id, title, kind, count, answered, finished, right, judged }) {
  const state = finished ? judged ? words().result(right, judged) : words().over : answered ? words().going(answered, count) : words().count(count);
  return el("a", { class: `quiz-card${finished ? " finished" : ""}`, href: `#/quiz/${id}` }, icon(kind === "exam" ? "exam" : "cards"), el("span", {}, el("strong", {}, title), el("small", {}, `${words().kinds[kind]}, ${state}`)), el("span", { class: "button small primary" }, el("span", {}, finished ? words().look : answered ? words().goOn : words().start)));
}

/** `render` turns Markdown into elements, `lost` returns true when the session is over, `done` runs once the answers are sent, and `close` leaves the screen. */
export async function openQuiz(place, id, { render, lost, done, close }) {
  let quiz, at = 0, picked = null, busy = false, checking = false;
  place.replaceChildren(el("p", { class: "quiz-wait", role: "status" }, text().talk.opening));
  try { quiz = await call("POST", "quiz", { id }); } catch (error) { if (!lost(error)) place.replaceChildren(el("p", { class: "quiz-wait error", role: "alert" }, explain(error))); return; }
  at = firstOpen(quiz.questions);

  /** What was right and why, once it may be seen. */
  function lesson(question) {
    const { type, right, accepted = [], language: written, explain: why } = question, prose = type === "open";
    return el("div", { class: `verdict ${right === null ? "open" : right ? "right" : "wrong"}`, role: "status" }, el("strong", {}, right === null ? words().judging : right ? words().right : words().wrong),
      accepted.length && right !== true ? [el("p", {}, prose || type === "code" ? words().model : words().expected), prose ? el("div", {}, render(parseMarkdown(accepted[0]))) : showCode(accepted[0], written)] : null,
      byHand(type) && right === false ? [el("p", {}, words().expected), solution(question)] : null, el("div", {}, render(parseMarkdown(why))));
  }

  /** What the check said about the code, each remark with the line it is about. */
  function remarks({ review: { right, note, marks } }, jump) {
    return el("section", { class: `review${right ? " right" : ""}` }, el("strong", {}, right ? words().code.right : words().code.wrong), el("p", {}, note),
      marks.length ? el("ul", {}, marks.map(({ line, kind, text: said }) => el("li", { class: kind }, el("button", { type: "button", onclick: () => jump(line) }, words().code.line(line)), el("span", {}, said)))) : null);
  }
  function editor(question, locked) {
    const shown = question.checked, place = el("div", { class: "code-field" });
    const pad = createEditor({ source: picked ?? "", language: question.language, label: words().fields.code, help: words().code.help, locked, send: () => void (quiz.kind === "cards" ? review() : answer()), changed: (source) => {
      picked = source;
      // The colors belong to the code that was checked.
      pad.mark(shown?.code === source ? shown.review.marks : []);
      place.querySelector(".review")?.classList.toggle("old", shown?.code !== source);
      ready();
    } });
    if (shown?.code === picked) pad.mark(shown.review.marks);
    place.append(pad.node, ...(shown ? [remarks(shown, pad.line)] : []));
    if (shown && shown.code !== picked) place.querySelector(".review").classList.add("old");
    return place;
  }

  function field(question, locked) {
    if (question.type === "code") return editor(question, locked);
    if (byHand(question.type)) return handField(question, { picked, locked, change: (next) => { picked = next; ready(); } });
    if (question.options) {
      const many = question.type === "multiple", chosen = new Set(picked ?? []);
      return el("fieldset", { class: "options" }, el("legend", {}, many ? words().several : words().one), question.options.map((option, index) => {
        const verdict = question.correct?.includes(index) ? " right" : locked && question.explain && chosen.has(index) ? " wrong" : "";
        const input = el("input", { type: many ? "checkbox" : "radio", name: "option", value: String(index), checked: chosen.has(index), disabled: locked, onchange: () => {
          picked = [...place.querySelectorAll(".options input:checked")].map(({ value }) => Number(value));
          ready();
        } });
        return el("label", { class: `option${verdict}` }, input, el("span", { class: "option-text" }, render(parseMarkdown(option))), verdict ? el("span", { class: "visually-hidden" }, verdict === " right" ? words().right : words().wrong) : null);
      }));
    }
    const long = question.type !== "fill";
    const input = el(long ? "textarea" : "input", { class: `quiz-field${question.type === "open" ? "" : " mono"}`, "aria-label": words().fields[question.type], placeholder: words().fields[question.type], maxlength: "4000", autocomplete: "off", autocapitalize: "off", spellcheck: question.type === "open" ? "true" : "false", ...(long ? { rows: question.type === "open" ? "5" : "3" } : { type: "text" }), disabled: locked,
      oninput: () => { picked = input.value; ready(); }, onkeydown: (event) => { if (event.key === "Enter" && (!long || event.ctrlKey || event.metaKey) && !event.isComposing) { event.preventDefault(); void answer(); } } });
    input.value = typeof picked === "string" ? picked : "";
    return input;
  }
  const given = () => typeof picked === "string" ? picked.trim().length > 0 : Boolean(picked?.length) && picked.every((one) => one !== null);
  const ready = () => {
    for (const node of place.querySelectorAll("[data-needs]")) node.disabled = busy || !given();
    // Nothing else may be changed while the code is being read.
    const pad = place.querySelector(".editor textarea");
    if (pad && !place.querySelector(".editor.locked")) pad.readOnly = checking;
  };

  async function send(work) {
    if (busy) return false;
    busy = true;
    ready();
    try { quiz = await work(); return true; } catch (error) {
      if (!lost(error)) place.querySelector(".quiz-problem")?.replaceChildren(explain(error));
      return false;
    } finally { busy = false; ready(); }
  }
  const go = (next) => {
    at = next;
    const question = quiz.questions[at];
    picked = question.answer ?? (question.type === "code" ? question.checked?.code ?? question.code ?? "" : byHand(question.type) ? untouched(question) : null);
    draw();
  };
  /** Have the mentor look at the code. It can be changed and looked at again until it is right or handed in. */
  async function review() {
    if (!given() || busy) return;
    checking = true;
    const source = picked, button = place.querySelector(".quiz-foot .primary span");
    button.replaceChildren(words().code.reading, dots());
    place.querySelector(".quiz-problem").replaceChildren();
    const done = await send(() => call("POST", "quiz/check", { id, at, code: source, lang: language() }));
    checking = false;
    if (!place.isConnected) return;
    if (!done) return button.replaceChildren(words().check);
    draw(true);
  }
  async function answer() {
    const question = quiz.questions[at];
    if (!given()) return;
    if (JSON.stringify(question.answer) !== JSON.stringify(picked) && !await send(() => call("POST", "quiz/answer", { id, at, answer: picked }))) return;
    if (quiz.kind === "cards") return draw(true);
    if (at < quiz.questions.length - 1) go(at + 1); else over();
  }
  async function finish() {
    if (!await send(() => call("POST", "quiz/finish", { id, lang: language() }))) return;
    done();
    result();
  }

  function frame(...children) {
    place.replaceChildren(el("section", { class: `quiz ${quiz.kind}` }, el("header", { class: "quiz-top" }, el("h2", {}, quiz.title),
      el("ol", { class: "quiz-steps", "aria-label": words().progress }, quiz.questions.map(({ answer: given, right }, index) => el("li", {}, el("button", { type: "button", class: right === true ? "right" : right === false ? "wrong" : given !== null ? "given" : "", "aria-label": words().which(index + 1, quiz.questions.length), "aria-current": index === at ? "step" : false, disabled: quiz.kind === "cards" && !quiz.finished && given === null && index !== firstOpen(quiz.questions), onclick: () => go(index) }))))), ...children, el("p", { class: "quiz-problem error", role: "alert" })));
  }

  function draw(answered = false) {
    const question = quiz.questions[at], shown = question.explain !== undefined, written = question.type === "code", looks = written && quiz.kind === "cards" && !shown, gaps = question.type === "blanks", last = at === quiz.questions.length - 1, all = quiz.questions.every(({ answer: given }) => given !== null);
    frame(
      el("div", { class: "quiz-body" }, el("p", { class: "quiet" }, `${words().which(at + 1, quiz.questions.length)}, ${question.topic}`),
        gaps && !question.code?.includes(GAP) ? null : el("div", { class: "quiz-prompt" }, render(parseMarkdown(question.prompt))), question.code && !written && !(gaps && gapText(question) === question.code) ? showCode(question.code, question.language) : null, field(question, shown), shown ? lesson(question) : null),
      el("footer", { class: "quiz-foot" }, at > 0 ? button(words().back, () => go(at - 1)) : null,
        quiz.finished ? button(last ? words().toResult : words().next, () => last ? result() : go(at + 1), { class: "button primary" })
          : looks ? [button(words().code.pass, () => void answer(), { class: "button", "data-needs": "answer" }), button(words().check, () => void review(), { class: "button primary", "data-needs": "answer" })] : shown ? button(last && all ? words().finish : words().next, () => last && all ? void finish() : go(last ? firstOpen(quiz.questions) : at + 1), { class: "button primary" })
            : button(quiz.kind === "cards" ? words().check : last ? words().toEnd : words().keep, () => void answer(), { class: "button primary", "data-needs": "answer" })));
    ready();
    const focus = answered && !looks ? place.querySelector(".quiz-foot .primary") : place.querySelector(".options input:not(:disabled), .quiz-field:not(:disabled), .editor textarea:not(:disabled), .hands :is(button, [tabindex]):not(:disabled)") ?? place.querySelector(".quiz-foot .primary");
    focus?.focus({ preventScroll: !answered });
    if (answered) (place.querySelector(".verdict") ?? place.querySelector(".review"))?.scrollIntoView({ block: "nearest" });
  }

  /** The end of an exam before it is handed in: what is still empty can be filled. */
  function over() {
    const empty = quiz.questions.filter(({ answer: given }) => given === null).length;
    frame(el("div", { class: "quiz-body quiz-end" }, el("h3", {}, words().handIn), el("p", {}, empty ? words().empty(empty) : words().handInHelp)),
      el("footer", { class: "quiz-foot" }, button(words().back, () => go(quiz.questions.length - 1)), empty ? button(words().fillEmpty, () => go(firstOpen(quiz.questions))) : null, button(words().finish, () => void finish(), { class: "button primary" })));
    place.querySelector(".quiz-foot .primary").focus();
  }

  function result() {
    const { right, judged } = score(quiz.questions), wrong = [...new Set(quiz.questions.filter((question) => question.right === false).map(({ topic }) => topic))], open = quiz.questions.some((question) => question.right === null);
    frame(el("div", { class: "quiz-body quiz-end" }, judged ? el("p", { class: "quiz-score" }, `${right} / ${judged}`) : null, el("h3", {}, !judged ? words().sent : right === judged ? words().allRight : words().done),
      wrong.length ? [el("p", {}, quiz.room ? words().comeBack : words().missed), el("ul", { class: "topics" }, wrong.map((topic) => el("li", {}, topic)))] : null, open ? el("p", {}, words().openLater) : null),
    el("footer", { class: "quiz-foot" }, button(words().review, () => go(0)), button(words().toMentor, close, { class: "button primary" })));
    place.querySelector(".quiz-foot .primary").focus();
  }

  if (quiz.finished) result(); else go(at);
}
