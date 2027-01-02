import { glyph as icon } from "./glyph.js";
// Where a message is written: the text, what goes with it, commands, the model that answers, the microphone, and web search.
import { dots } from "./company.js";
import { bundle, walk } from "./folder.js";
import { asked, matches, sizeText } from "./library.js";
import { createPopup } from "./popup.js";
import { brandMark, button, call, el, explain, language, text } from "./shared.js";
import { canListen, createDictation, knowsVoice, learnVoice } from "./voice.js";

const words = () => text().talk;
const MOST = 5, MOST_NOTES = 5, LONG_SIDE = 2000, SMALL = 3_000_000;
const recall = () => { try { return localStorage.getItem("web") !== "off"; } catch { return true; } };
const remember = (on) => { try { localStorage.setItem("web", on ? "on" : "off"); } catch { /* it lasts until the page is left */ } };

/** Providers read PNG, JPEG, and WebP up to a few megabytes, so other and larger pictures are redrawn first. */
async function fit(file) {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file;
  const known = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  if (known && scale === 1 && file.size <= SMALL) return file;
  const canvas = el("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) }), pen = canvas.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return await new Promise((resolve) => { canvas.toBlob(resolve, "image/jpeg", 0.9); }) ?? file;
}

async function upload(file) {
  let response;
  try {
    response = await fetch("/web/talk/file", { method: "POST", headers: { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(file.name) }, body: await fit(file) });
  } catch { throw Object.assign(new Error("offline"), { code: "offline" }); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message ?? "failed"), { code: data.error ?? "failed" });
  return data;
}

/** A file in a message or waiting to be sent. Pictures are shown once the server has them. */
export function fileCard({ id, name, type, size }, extra) {
  const picture = id && type?.startsWith("image/");
  return el("li", { class: `file${picture ? " picture" : ""}` }, picture ? el("img", { src: `/web/talk/file/${id}`, alt: "" }) : icon("file"),
    el("span", {}, el("strong", {}, name), size ? el("small", {}, sizeText(size, language())) : null), extra);
}

/** A note a message points to. */
export const noteCard = ({ path, title }, extra) => el("li", { class: "file note" }, icon("book"), el("span", {}, extra ? el("strong", {}, title) : el("a", { href: `#/note/${encodeURIComponent(path)}` }, title)), extra);

/**
 * `send` gets { text, files, notes, web, spoken }; `stop` ends the answer; `lost` returns true when the session is over.
 * `ears` says whether the server writes down speech, and `place` is the path of the mentorship room this is in.
 * `agent` tells who answers and with which models, `books` what can be pointed to, and `commands` what a slash offers.
 */
export function createComposer({ send, stop, lost, web: canSearch, agent, books, commands, ears = () => false, place = () => undefined }) {
  let files = [], notes = [], busy = false, spoken = false, typed = "", web = recall();
  const problem = el("p", { class: "error", role: "alert" }), told = el("p", { class: "composer-note", role: "status" }), strip = el("div", { class: "voice-strip", role: "status", hidden: true });
  const cards = el("ul", { class: "files" });
  const popup = createPopup();
  const input = el("textarea", { rows: "1", "aria-label": words().write, "aria-expanded": "false", placeholder: words().write, maxlength: "8000",
    oninput: (event) => { told.textContent=""; grow(); update(); offer(); if (event.isTrusted) { voice.stop(); voice.rebase(); typed = input.value.trim(); } },
    onclick: () => offer(),
    onpaste: (event) => { const pasted = [...event.clipboardData.files]; if (pasted.length) { event.preventDefault(); add(pasted); } },
    onkeydown: (event) => {
      if (!event.isComposing && popup.key(event)) return;
      // Enter sends with a real keyboard; on a phone it starts a new line, and the button sends.
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(hover: hover)").matches) { event.preventDefault(); submit(); }
    } });
  const picker = el("input", { type: "file", multiple: true, hidden: true, onchange: () => { add([...picker.files]); picker.value = ""; } });
  const folders = el("input", { type: "file", webkitdirectory: true, multiple: true, hidden: true, onchange: () => { void addFolder([...folders.files].map((file) => ({ path: file.webkitRelativePath || file.name, file }))); folders.value = ""; } });
  const tool = (name, label, onclick, extra = "") => el("button", { type: "button", class: `button square ${extra}`, "aria-label": label, title: label, onclick }, el("span", {}, icon(name)));
  const globe = canSearch ? el("button", { type: "button", class: "button web", onclick: () => { web = !web; remember(web); update(); } }, el("span", {}, icon("web"), el("span", { class: "web-name" }, words().web.label))) : null;
  const own = ears() && canListen(true), mic = own || canListen() ? tool("mic", "", () => { if (voice.on()) voice.stop(); else askVoice(); }, "mic") : null;
  /** A button that opens a list keeps the keyboard, so the arrows work from there. */
  const opener = (attributes, open, ...inside) => { const node = el("button", { type: "button", "aria-haspopup": "listbox", "aria-expanded": "false", onkeydown: (event) => { popup.key(event); }, onclick: () => { if (node.getAttribute("aria-expanded") === "true") popup.close(); else open(node); }, ...attributes }, ...inside); return node; };
  const plus = opener({ class: "button square plus", "aria-label": words().menu.add, title: words().menu.add }, more, el("span", {}, icon("attach")));
  const who = opener({ class: "who" }, models);
  const go = el("button", { type: "submit", class: "button primary square go" }, el("span", {}));
  const node = el("form", { class: "composer", onsubmit: (event) => { event.preventDefault(); if (busy) void stop(); else submit(); } }, strip, problem, told, popup.node,
    el("div", { class: "box" }, el("div", { class: "inside" }, cards, input, el("div", { class: "row" }, plus, picker, folders, globe, who, mic, go))));

  const grow = () => { input.style.setProperty("height", "auto"); input.style.setProperty("height", `${Math.min(input.scrollHeight, 220)}px`); };
  const ready = () => !busy && files.every(({ id }) => id) && Boolean(input.value.trim() || files.length || notes.length || voice.writing() || (own && voice.on()));

  // ---- what can be added, and commands ----
  const { menu } = words();
  function more(control) {
    const item = (icon, [label, hint], run) => ({ icon, label, hint, run });
    popup.open("more", control, menu.add, [item("file", menu.file, () => picker.click()), item("folder", menu.folder, () => folders.click()), item("book", menu.note, () => type("@")), item("slash", menu.command, () => type("/"))]);
  }
  /** Put a sign where the cursor is, as if it had been typed. */
  function type(sign) {
    const at = sign === "/" ? 0 : input.selectionStart, before = input.value.slice(0, at);
    if (sign === "/") input.value = "/"; else input.setRangeText(`${before && !/\s$/.test(before) ? " " : ""}@`, at, input.selectionEnd, "end");
    input.focus({ preventScroll: true });
    grow(); update(); offer();
  }
  /** Show the commands or notes that fit what is being typed. */
  function offer() {
    const wish = asked(input.value, input.selectionStart);
    if (!wish) { if (popup.kind() === "commands" || popup.kind() === "notes") popup.close(); return; }
    const clear = () => { input.setRangeText("", wish.from, input.selectionStart, "end"); grow(); update(); };
    if (wish.list === "commands") {
      const fitting = commands().filter(({ name, label }) => matches(name, wish.typed) || matches(label, wish.typed));
      return popup.open("commands", input, menu.commands, fitting.map(({ name, label, icon, say, run }) => ({ icon, label: `/${name}`, hint: label, run: () => { clear(); if (say) { input.value = say; grow(); update(); input.focus({ preventScroll: true }); } else run(); } })), menu.noCommands);
    }
    const fitting = books().filter((book) => !notes.some(({ path }) => path === book.path) && matches(book.title, wish.typed)).slice(0, 8);
    // An @ in the middle of a sentence that names no note is only an @.
    if (!fitting.length && wish.typed.includes(" ")) return popup.close();
    popup.open("notes", input, menu.notes, fitting.map((book) => ({ icon: "book", label: book.title, hint: book.kind, run: () => { clear(); if (notes.length < MOST_NOTES) notes.push({ path: book.path, title: book.title }); show(); input.focus({ preventScroll: true }); } })), menu.noNotes);
  }

  // ---- who answers ----
  const modelName = () => { const { models = [], model } = agent() ?? {}; return models.find(({ id }) => id === model)?.name ?? menu.standard[0]; };
  function drawWho() {
    const now = agent();
    who.hidden = !now;
    if (!now) return;
    who.replaceChildren(el("span", { class: `mark ${now.id}` }, brandMark(now.id, 16)), el("span", { class: "who-name" }, el("strong", {}, now.name), el("small", {}, modelName())), now.models?.length ? icon("down") : "");
    who.disabled = !now.models?.length;
    who.setAttribute("aria-label", menu.change(now.name, modelName()));
    who.title = menu.change(now.name, modelName());
  }
  function models(control) {
    const { models: offered, model } = agent();
    const item = (id, label, hint) => ({ label, hint, checked: model === id, run: async () => {
      problem.textContent = "";
      try { Object.assign(agent(), await call("POST", "agent/model", { model: id })); drawWho(); } catch (error) { if (!lost(error)) problem.textContent = explain(error); }
    } });
    popup.open("models", control, menu.model, [item(null, ...menu.standard), ...offered.map(({ id, name }) => item(id, name))]);
  }
  function update() {
    globe?.setAttribute("aria-pressed", String(web));
    globe?.setAttribute("aria-label", web ? words().web.on : words().web.off);
    globe?.setAttribute("title", web ? words().web.on : words().web.off);
    go.disabled = !busy && !ready();
    const label = busy ? words().stop : voice.on() || voice.writing() ? (language()==="tr" ? "Dikteyi bitir ve düzenle" : "Finish and review") : words().send;
    if (go.title === label) return;
    go.title = label;
    go.setAttribute("aria-label", label);
    go.firstChild.replaceChildren(icon(busy ? "stop" : voice.on() || voice.writing() ? "check" : "send"));
  }
  function show() {
    cards.replaceChildren(...notes.map((note) => noteCard(note, el("button", { type: "button", class: "drop", "aria-label": words().files.remove(note.title), title: words().files.remove(note.title), onclick: () => { notes = notes.filter((other) => other !== note); show(); } }, icon("close")))), ...files.map((file) => fileCard(file.id ? file : { name: file.name }, [file.id ? null : el("small", {}, words().files.sending, dots()),
      el("button", { type: "button", class: "drop", "aria-label": words().files.remove(file.name), title: words().files.remove(file.name), onclick: () => { files = files.filter((other) => other !== file); show(); } }, icon("close"))])));
    update();
  }
  function add(chosen) {
    problem.textContent = files.length + chosen.length > MOST ? words().files.tooMany : "";
    for (const file of chosen.slice(0, MOST - files.length)) {
      const entry = { name: file.name || "file" };
      files.push(entry);
      upload(file).then((kept) => { Object.assign(entry, kept); show(); }, (error) => {
        files = files.filter((other) => other !== entry);
        show();
        if (!lost(error)) problem.textContent = `${entry.name}: ${explain(error)}`;
      });
    }
    show();
    input.focus({ preventScroll: true });
  }
  async function addFolder(entries) {
    if (!entries.length) return;
    problem.textContent = told.textContent = "";
    const made = await bundle(entries);
    if (!made) { problem.textContent = words().files.emptyFolder; return; }
    told.textContent = words().files.folder(made.name, made.count, made.left);
    add([made.file]);
  }
  function submit() {
    if (!ready()) return;
    // The last words may still be on their way from the recognizer.
    if (voice.on() || voice.writing()) return void voice.finish().then(() => {
      if (!node.isConnected) return;
      input.focus({preventScroll:true});
      if (input.value && !strip.dataset.trouble) told.textContent = language()==="tr" ? "Metni kontrol et, ardından gönder." : "Review the text, then send.";
    });
    popup.close();
    const said = { text: input.value.trim(), files, notes, web, spoken: spoken && Boolean(input.value.trim()) };
    input.value = ""; files = []; notes = []; spoken = false; problem.textContent = told.textContent = "";
    grow();
    show();
    send(said);
  }

  // ---- dictation ----
  const voice = createDictation({
    own, language, room: place, changed: (trouble) => { showVoice(trouble); update(); },
    level(now) { strip.style.setProperty("--level", String(Math.round(now * 8) / 8)); },
    write(heard) { spoken = true; input.value = [typed, heard].filter(Boolean).join(" ").slice(0, 8000); input.dispatchEvent(new Event("input")); input.scrollTop = input.scrollHeight; }
  });
  function showVoice(trouble = "") {
    const said = words().voice, label = voice.on() ? said.off : said.talk;
    if (mic) mic.disabled = voice.writing() && !voice.on();
    mic?.setAttribute("aria-pressed", String(voice.on()));
    mic?.setAttribute("aria-label", label);
    mic?.setAttribute("title", label);
    const state = trouble ? "off" : voice.on() ? "listening" : voice.writing() ? "writing" : "off";
    // A problem stays to be read; the end of the last piece does not wipe it away.
    if (!trouble && state === "off" && strip.dataset.trouble && !voice.on()) return;
    strip.dataset.trouble = trouble;
    strip.hidden = !trouble && state === "off";
    if (!trouble && strip.dataset.state === state && strip.childElementCount) return;
    strip.dataset.state = state;
    strip.replaceChildren(...(trouble ? [el("p", {}, said.problems[trouble]),button(language()==="tr"?"Yazarak devam et":"Continue typing",()=>{
      strip.dataset.trouble="";
      strip.hidden=true;
      input.focus({preventScroll:true});
    })] : state === "listening" ? [own ? el("span", { class: "hearing", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map(() => el("i"))) : null, el("p", {}, own ? said.hearing : said.listening, own ? null : dots())].filter(Boolean) : state === "writing" ? [el("p", {}, said.writing, dots())] : []));
  }
  function dictate() {
    typed = input.value.trim();
    strip.dataset.trouble = "";
    void voice.start();
    // With a real keyboard Enter sends right away; on a phone this would open the keyboard.
    if (matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true });
  }
  /** Before the first time, say who hears you. Listening starts from the press itself, or browsers refuse the microphone. */
  function askVoice() {
    if (knowsVoice(own)) return dictate();
    strip.hidden = false;
    strip.dataset.state = "ask";
    strip.replaceChildren(el("p", {}, own ? words().voice.own : words().voice.known), button(words().voice.begin, () => { learnVoice(own); dictate(); }, { class: "button primary" }), button(words().voice.notNow, () => showVoice()));
  }

  showVoice();
  show();
  drawWho();
  return {
    node, add,
    voice: () => mic?.click(),
    pick: () => picker.click(),
    pickFolder: () => folders.click(),
    pickNote: () => type("@"),
    toggleWeb: () => globe?.click(),
    /** Take what was dropped on the page: files as they are, and folders as one text each. */
    async drop(transfer) {
      const entries = [...transfer.items].map((item) => item.webkitGetAsEntry?.()), dropped = [...transfer.files];
      const single = dropped.filter((_file, index) => !entries[index]?.isDirectory);
      if (single.length) add(single);
      for (const entry of entries.filter((entry) => entry?.isDirectory)) await addFolder(await walk(entry));
    },
    focus: () => input.focus({ preventScroll: true }),
    /** Put a message in the field: an idea, a draft, or one that could not be sent. */
    fill(draft) { input.value = draft.text ?? ""; if (draft.files) files = draft.files; if (draft.notes) notes = draft.notes; if (draft.web) { web = true; remember(true); } spoken = Boolean(draft.spoken); grow(); show(); },
    draft: () => ({ text: input.value, files: files.filter(({ id }) => id), notes, spoken }),
    busy(now) { busy = now; update(); },
    web: () => web,
    problem(message) { problem.textContent = message; },
    close: () => { popup.close(); voice.drop(); }
  };
}
