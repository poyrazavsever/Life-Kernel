import { button, call, el, explain, language, text } from "./shared.js";

export function planButton(said, from, room) {
  const w = text().talk.plan;
  return button(w.save, () => openPlan(said, from, room, w), { class: "save-plan" });
}

function openPlan(said, from, room, w) {
  const dialog = el("dialog", { class: "plan-dialog", "aria-label": w.save, onclose: () => dialog.remove() });
  const status = el("p", { role: "alert" });
  const panel = el("div");
  const close = button(w.cancel, () => dialog.close());
  dialog.append(el("h2", {}, w.save), panel, status, close);
  document.body.append(dialog);
  dialog.showModal();

  const kind = el("select", {}, ["goal", "decision", "statement", "observation"].map(value => el("option", { value }, w[value])));
  kind.value = from === "owner" ? "statement" : "observation";
  const link = el("select");
  const title = el("input", { required: true, maxlength: 180, value: said.trim().split("\n")[0].slice(0, 75) });
  const field = el("label", {}, w.title, title);
  const content = el("textarea", { required: true, rows: 6 }, said);
  const count = el("small");
  function validate() {
    count.textContent = content.value.length + " / 2400";
    preview.disabled = !content.value.trim() || content.value.length > 2400 || (!field.hidden && !title.value.trim());
  }
  function sync() {
    field.hidden = kind.value === "goal" && !!link.value;
    title.disabled = field.hidden;
    link.options[0].textContent = kind.value === "goal" ? w.create : w.none;
    validate();
  }
  const preview = button(w.preview, () => review());
  const form = el("div", { oninput: validate }, el("label", {}, w.kind, kind), el("label", {}, w.link, link), field,
    el("label", {}, w.content, content, count), preview);
  let goals, sourceDate;
  kind.onchange = link.onchange = sync;
  async function run(action) {
    if (panel.inert) return;
    panel.inert = true;
    status.replaceChildren();
    try { await action(); }
    catch (error) {
      if (error.code === "signed_out") { dialog.close(); room.signedOut(error); return; }
      status.replaceChildren(error.code === "failed" ? error.message : explain(error), button(w.retry, load));
    } finally { panel.inert = false; }
  }
  function edit() {
    status.replaceChildren();
    panel.replaceChildren(form);
    sync();
  }
  function load() {
    return run(async () => {
      ({ goals, sourceDate } = await call("GET", "plan"));
      const previous = link.value;
      link.replaceChildren(el("option", { value: "" }), ...goals.map(({ path, title }) => el("option", { value: path }, title)));
      if (goals.some(item => item.path === previous)) link.value = previous;
      edit();
    });
  }
  function review() {
    return run(async () => {
      const request = { requestId: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"), kind: kind.value, sourceDate, lang: language(), text: content.value,
        ...(link.value ? { goalPath: link.value } : {}),
        ...(field.hidden ? { expectedSha256: goals.find(item => item.path === link.value).sha256 } : { title: title.value }) };
      const result = await call("POST", "plan", { request });
      if (result.replacement) {
        delete request.title;
        Object.assign(request, result.replacement);
      }
      const apply = () => run(async () => {
        const saved = await call("POST", "plan", { request, apply: true, confirmedChange: !!result.question });
        if (!saved.appliedAt) throw new Error("failed");
        panel.replaceChildren(el("p", { role: "status" }, saved.replayed ? w.replay : w.saved), el("code", {}, saved.path));
        close.textContent = w.close;
        void room.refresh();
      });
      panel.replaceChildren(el("code", {}, result.path));
      if (result.question) panel.append(el("strong", {}, w.previous), el("pre", {}, result.previous));
      panel.append(el("strong", {}, w.preview), el("pre", {}, result.preview));
      if (result.question) panel.append(el("p", {}, result.question));
      panel.append(button(result.question ? w.confirm : w.save, apply), button(w.back, edit));
    });
  }
  void load();
}
