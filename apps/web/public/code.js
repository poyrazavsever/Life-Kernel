// Code in color, and a small editor to write it in. Both are made of plain elements: nothing that stands in the code is ever run.
import { el } from "./shared.js";

const list = (words) => new Set(words.split(" "));
const C_LIKE = "if else for while do switch case break continue return new try catch finally throw this true false null class static void public private protected abstract interface enum const";
const WORDS = {
  csharp: list(`${C_LIKE} using namespace var int string bool double decimal float char long byte object foreach in is as await async readonly record struct sealed override virtual base get set init out ref params yield lock when where select from orderby not and or required partial internal delegate event dynamic nameof typeof default`),
  javascript: list(`${C_LIKE} let var function of in typeof instanceof async await import export from default extends super yield delete undefined`),
  java: list(`${C_LIKE} int long double float boolean char byte short final extends implements import package super throws instanceof var record`),
  cpp: list(`${C_LIKE} int long double float bool char auto using namespace struct template typename virtual override nullptr delete sizeof unsigned signed include define`),
  python: list("if elif else for while def return class import from as with try except finally raise pass break continue lambda in is not and or None True False global nonlocal yield async await match case del assert"),
  sql: list("select from where join inner left right full outer cross on group by order having insert into values update set delete create table index view alter drop add column primary key foreign references unique not null and or in is like ilike between as distinct limit offset union all exists case when then else end asc desc count sum avg min max default check constraint begin commit rollback returning with over partition explain analyze int integer bigint text varchar boolean date timestamp numeric serial true false"),
  go: list("package import func return if else for range switch case default break continue go defer chan select struct interface map type var const nil true false string int bool error float64 byte"),
  rust: list("fn let mut if else for while loop match return struct enum impl trait use mod pub self Self as in ref move async await const static true false where i32 u32 i64 u64 f64 usize bool str String Option Some None Result Ok Err"),
  php: list(`${C_LIKE} function echo foreach as array use namespace extends implements fn match isset unset require include`),
  bash: list("if then else elif fi for while do done case esac in function return exit export local echo cd read set unset true false"),
  json: list("true false null"), css: list("important"), html: new Set(), text: new Set()
};
WORDS.typescript = new Set([...WORDS.javascript, ...list("type interface string number boolean any unknown never implements readonly keyof as satisfies declare")]);

const STRING = String.raw`[$@fbr]{0,2}"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?`, NUMBER = String.raw`\b\d[\d_]*(?:\.\d+)?[a-zA-Z]{0,2}\b`, NAME = String.raw`[\p{L}_$@][\p{L}\p{N}_$]*`, SIGN = String.raw`[^\s\p{L}\p{N}]`;
const scanner = (comment, string = STRING, name = NAME) => new RegExp(`(?<comment>${comment})|(?<string>${string})|(?<number>${NUMBER})|(?<name>${name})|(?<sign>${SIGN})`, "gu");
const SLASHES = String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`, HASH = String.raw`#[^\n]*`;
const SCANNERS = {
  python: scanner(HASH, String.raw`[fbr]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$))|${STRING}`), bash: scanner(HASH), php: scanner(`${SLASHES}|${HASH}`),
  sql: scanner(String.raw`--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`), html: scanner(String.raw`<!--[\s\S]*?(?:-->|$)`, STRING, String.raw`(?<=<\/?)[\w-]+|${NAME}`), css: scanner(String.raw`\/\*[\s\S]*?(?:\*\/|$)`, STRING, String.raw`[-.#@]?[\p{L}_][\p{L}\p{N}_-]*`),
  javascript: scanner(SLASHES, "`(?:\\\\[\\s\\S]|[^`\\\\])*`?|" + STRING), rust: scanner(SLASHES, String.raw`b?"(?:\\[\s\S]|[^"\\])*"?|'(?:\\.|[^'\\\n])'`)
};
SCANNERS.typescript = SCANNERS.javascript;
const COMMON = scanner(SLASHES);

/** The pieces of a source as [kind, text]; together they are the source, character for character. Plain text has the kind "". */
export function pieces(source, language = "text") {
  if (!WORDS[language] || language === "text") return source ? [["", source]] : [];
  const found = [], words = WORDS[language];
  let end = 0;
  for (const match of source.matchAll(SCANNERS[language] ?? COMMON)) {
    if (match.index > end) found.push(["", source.slice(end, match.index)]);
    end = match.index + match[0].length;
    const [text] = match, { comment, string, number, name } = match.groups;
    const known = name && words.has(language === "sql" ? text.toLowerCase() : text);
    const kind = comment ? "comment" : string ? /^\s*:/.test(source.slice(end, end + 8)) && language === "json" ? "type" : "string" : number ? "number" : !name ? "sign" : known ? "word"
      : language === "html" && /<\/?$/.test(source.slice(0, match.index)) ? "word" : /^\s*\(/.test(source.slice(end, end + 8)) ? "call" : /^\p{Lu}/u.test(text) && language !== "sql" ? "type" : "";
    found.push([kind, text]);
  }
  if (end < source.length) found.push(["", source.slice(end)]);
  return found;
}
export const colored = (source, language) => pieces(source, language).map(([kind, text]) => kind ? el("span", { class: `c-${kind}` }, text) : text);
/** Code that is only read. */
export const showCode = (source, language) => el("pre", { class: "quiz-code", tabindex: "0" }, el("code", {}, colored(source, language)));

/** The names people write after the three backticks. */
const SHORT = { cs: "csharp", "c#": "csharp", js: "javascript", jsx: "javascript", mjs: "javascript", ts: "typescript", tsx: "typescript", py: "python", c: "cpp", "c++": "cpp", h: "cpp", postgresql: "sql", postgres: "sql", sh: "bash", shell: "bash", console: "bash", golang: "go", rs: "rust", xml: "html" };
export const languageOf = (name = "") => { const asked = name.trim().toLowerCase(); return WORDS[asked] ? asked : SHORT[asked] ?? "text"; };

const TWO = new Set(["javascript", "typescript", "html", "css", "json"]);
/** What Enter puts before the next line: as much as this line has, and one step more after an opening sign. */
export function indentAfter(before, step, language) {
  const line = before.slice(before.lastIndexOf("\n") + 1);
  return /^[ \t]*/.exec(line)[0] + (/[{([]\s*$/.test(line) || (language === "python" && /:\s*$/.test(line)) ? step : "");
}

/**
 * An editor with line numbers and colors. `changed` hears every new text, `send` runs on Ctrl+Enter.
 * `mark` colors the lines a check had something to say about: [{ line, kind }].
 */
export function createEditor({ source, language, label, help, locked = false, changed, send }) {
  const step = " ".repeat(TWO.has(language) ? 2 : 4), paper = el("code"), numbers = el("div", { class: "numbers", "aria-hidden": "true" });
  let marks = [], leaving = false;
  const input = el("textarea", { spellcheck: "false", autocomplete: "off", autocapitalize: "off", autocorrect: "off", wrap: "off", maxlength: "8000", "aria-label": label, "aria-description": help, disabled: locked, oninput: () => { draw(); changed?.(input.value); }, onkeydown: keys });
  const node = el("div", { class: `editor${locked ? " locked" : ""}` }, numbers, el("div", { class: "sheet-of-code" }, el("pre", { "aria-hidden": "true" }, paper), input));
  /** Typed in like a key, so that undo knows it. */
  const type = (text) => { if (!document.execCommand?.("insertText", false, text)) { input.setRangeText(text, input.selectionStart, input.selectionEnd, "end"); input.dispatchEvent(new Event("input")); } };
  function keys(event) {
    if (event.isComposing) return;
    const { selectionStart: from, selectionEnd: to, value } = input;
    // Escape frees the Tab key once, so that the keyboard can leave the editor.
    if (event.key === "Escape") { if (!leaving) { leaving = true; event.stopPropagation(); event.preventDefault(); } return; }
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) return send?.();
      const indent = indentAfter(value.slice(0, from), step, language), closes = from === to && indent.length && /[{([]$/.test(value.slice(0, from)) && /^[})\]]/.test(value.slice(from));
      type(`\n${indent}`);
      if (closes) { const at = input.selectionStart; type(`\n${indent.slice(step.length)}`); input.setSelectionRange(at, at); }
    } else if (event.key === "Tab" && !leaving) {
      event.preventDefault();
      const start = value.lastIndexOf("\n", from - 1) + 1, block = value.slice(start, to);
      if (!event.shiftKey && !value.slice(from, to).includes("\n")) return type(step);
      const moved = block.split("\n").map((line) => event.shiftKey ? line.replace(new RegExp(`^(?:\\t| {1,${step.length}})`), "") : line && step + line).join("\n");
      input.setSelectionRange(start, to);
      type(moved);
      if (from === to) { const at = Math.max(start, from + moved.length - block.length); input.setSelectionRange(at, at); } else input.setSelectionRange(start, start + moved.length);
    }
    if (event.key !== "Tab") leaving = false;
  }
  function draw() {
    const count = input.value.split("\n").length, of = new Map(marks.map(({ line, kind }) => [line, kind]));
    // A last empty line takes no height unless something stands in it.
    paper.replaceChildren(...colored(input.value, language), "\n");
    numbers.replaceChildren(...Array.from({ length: count }, (_, at) => el("span", { class: of.get(at + 1) ?? "" }, String(at + 1))));
  }
  input.value = source;
  // Begin where the start leaves room: on the first empty line, or at the end.
  const room = /^[ \t]*$/m.exec(source), begin = room && source ? room.index + room[0].length : source.length;
  input.setSelectionRange(begin, begin);
  draw();
  return {
    node, input,
    mark(next) { marks = next; draw(); },
    /** Put the cursor at the start of a line. */
    line(number) { const at = input.value.split("\n").slice(0, number - 1).reduce((sum, line) => sum + line.length + 1, 0); input.focus(); input.setSelectionRange(at, at); numbers.children[number - 1]?.scrollIntoView({ block: "nearest" }); }
  };
}
