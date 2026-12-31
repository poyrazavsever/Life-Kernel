// Where a message is written: the text, the files that go with it, the microphone, and the switch for searching the web.
import { dots } from "./company.js";
import { sizeText } from "./library.js";
import { button, el, explain, icon, language, text } from "./shared.js";
import { canListen, createDictation, knowsVoice, learnVoice } from "./voice.js";

const words = () => text().talk;
const MOST = 5, LONG_SIDE = 2000, SMALL = 3_000_000;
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

/** `send` gets { text, files, web, spoken }; `stop` ends the answer; `lost` returns true when the session is over. */
export function createComposer({ send, stop, lost, web: canSearch, agent }) {
  let files = [], busy = false, spoken = false, typed = "", web = recall();
  const problem = el("p", { class: "error", role: "alert" }), strip = el("div", { class: "voice-strip", role: "status", hidden: true });
  const cards = el("ul", { class: "files" });
  const input = el("textarea", { rows: "1", "aria-label": words().write, placeholder: words().write, maxlength: "8000",
    oninput: (event) => { grow(); update(); if (event.isTrusted) voice.stop(); },
    onpaste: (event) => { const pasted = [...event.clipboardData.files]; if (pasted.length) { event.preventDefault(); add(pasted); } },
    onkeydown: (event) => {
      // Enter sends with a real keyboard; on a phone it starts a new line, and the button sends.
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(hover: hover)").matches) { event.preventDefault(); submit(); }
    } });
  const picker = el("input", { type: "file", multiple: true, hidden: true, onchange: () => { add([...picker.files]); picker.value = ""; } });
  const tool = (name, label, onclick, extra = "") => el("button", { type: "button", class: `button square ${extra}`, "aria-label": label, title: label, onclick }, el("span", {}, icon(name)));
  const globe = canSearch ? el("button", { type: "button", class: "button web", onclick: () => { web = !web; remember(web); update(); } }, el("span", {}, icon("web"), el("span", { class: "web-name" }, words().web.label))) : null;
  const mic = canListen() ? tool("mic", "", () => { if (voice.on()) voice.stop(); else askVoice(); }, "mic") : null;
  const go = el("button", { type: "submit", class: "button primary square go" }, el("span", {}));
  const node = el("form", { class: "composer", onsubmit: (event) => { event.preventDefault(); if (busy) void stop(); else submit(); } }, strip, problem,
    el("div", { class: "box" }, el("div", { class: "inside" }, cards, input, el("div", { class: "row" }, tool("attach", words().files.add, () => picker.click()), picker, globe, mic, el("span", { class: "by" }, agent ? words().page.answers(agent) : ""), go))));

  const grow = () => { input.style.setProperty("height", "auto"); input.style.setProperty("height", `${Math.min(input.scrollHeight, 220)}px`); };
  const ready = () => !busy && files.every(({ id }) => id) && Boolean(input.value.trim() || files.length);
  function update() {
    globe?.setAttribute("aria-pressed", String(web));
    globe?.setAttribute("aria-label", web ? words().web.on : words().web.off);
    globe?.setAttribute("title", web ? words().web.on : words().web.off);
    go.disabled = !busy && !ready();
    const label = busy ? words().stop : words().send;
    if (go.title === label) return;
    go.title = label;
    go.setAttribute("aria-label", label);
    go.firstChild.replaceChildren(icon(busy ? "stop" : "send"));
  }
  function show() {
    cards.replaceChildren(...files.map((file) => fileCard(file.id ? file : { name: file.name }, [file.id ? null : el("small", {}, words().files.sending, dots()),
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
  function submit() {
    if (!ready()) return;
    voice.stop();
    const said = { text: input.value.trim(), files, web, spoken: spoken && Boolean(input.value.trim()) };
    input.value = ""; files = []; spoken = false; problem.textContent = "";
    grow();
    show();
    send(said);
  }

  // ---- dictation ----
  const voice = createDictation({
    language, changed: showVoice,
    write(heard) { spoken = true; input.value = [typed, heard].filter(Boolean).join(" ").slice(0, 8000); input.dispatchEvent(new Event("input")); input.scrollTop = input.scrollHeight; }
  });
  function showVoice(trouble = "") {
    const said = words().voice, label = voice.on() ? said.off : said.talk;
    mic?.setAttribute("aria-pressed", String(voice.on()));
    mic?.setAttribute("aria-label", label);
    mic?.setAttribute("title", label);
    strip.dataset.state = voice.on() ? "listening" : "off";
    strip.hidden = !voice.on() && !trouble;
    strip.replaceChildren(...(trouble ? [el("p", {}, said.problems[trouble])] : voice.on() ? [el("p", {}, said.listening, dots())] : []));
  }
  function dictate() {
    typed = input.value.trim();
    voice.start();
    // With a real keyboard Enter sends right away; on a phone this would open the keyboard.
    if (matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true });
  }
  /** Before the first time, say who hears you. Listening starts from the press itself, or browsers refuse the microphone. */
  function askVoice() {
    if (knowsVoice()) return dictate();
    strip.hidden = false;
    strip.dataset.state = "ask";
    strip.replaceChildren(el("p", {}, words().voice.known), button(words().voice.begin, () => { learnVoice(); dictate(); }, { class: "button primary" }), button(words().voice.notNow, () => showVoice()));
  }

  showVoice();
  show();
  return {
    node, add,
    pick: () => picker.click(),
    focus: () => input.focus({ preventScroll: true }),
    /** Put a message in the field: an idea, a draft, or one that could not be sent. */
    fill(draft) { input.value = draft.text ?? ""; if (draft.files) files = draft.files; if (draft.web) { web = true; remember(true); } spoken = Boolean(draft.spoken); grow(); show(); },
    draft: () => ({ text: input.value, files: files.filter(({ id }) => id), spoken }),
    busy(now) { busy = now; update(); },
    web: () => web,
    problem(message) { problem.textContent = message; },
    close: () => voice.stop()
  };
}
