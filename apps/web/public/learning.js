import { button, call, el, explain, language } from "./shared.js";

const words = {
  tr: {
    goal: "Ortak hedef", track: "Başlangıç görevi", sql: "SQL · Veri sorgulama", english: "İngilizce · İş görüşmesi",
    help: "Yardım almadan yanıtla. Emin değilsen boş bırak. Başka bir konu için mentörle ilk görüşmeyi aç.",
    noGoal: "Önce sohbette Plana kaydet ile bir hedef oluştur.", preview: "Başlangıç adımını gör", save: "Yolu kaydet", back: "Geri",
    start: "Sıradaki adım", unknown: "Başlangıç düzeyi bilinmiyor", score: "Doğru yanıt", unverified: "Bu sonuç yeterlilik kanıtı değildir.",
    pending: "Sırada", "placed-out": "Başlangıç görevinde geçti", covered: "İşlendi", skipped: "Atlandı",
    min: "dk", week: "Bu hafta", booked: "Takvimde", add: "Bu haftaya ekle", skip: "Konuyu atla", cover: "İşlendi olarak kaydet",
    confirm: "Atlamayı onayla", refresh: "Yenile", closed: "Açık aşama kalmadı.", missing: "Zaman belirtilmedi"
  },
  en: {
    goal: "Shared goal", track: "Starting task", sql: "SQL · Querying data", english: "English · Job interview",
    help: "Answer without help. Leave uncertain answers blank. For another topic open the interview with your mentor.",
    noGoal: "First create a goal using Save to plan in chat.", preview: "See starting step", save: "Save roadmap", back: "Back",
    start: "Next step", unknown: "Starting level unknown", score: "Correct answers", unverified: "This does not verify proficiency.",
    pending: "Pending", "placed-out": "Passed in diagnostic", covered: "Covered", skipped: "Skipped",
    min: "min", week: "This week", booked: "Scheduled", add: "Add to this week", skip: "Skip topic", cover: "Mark as covered",
    confirm: "Confirm skip", refresh: "Refresh", closed: "No stages pending.", missing: "Availability unknown"
  }
};
const once = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
const row = (...items) => el("div", { class: "learning-row" }, items);

export function learningPanel(room, host, changed) {
  if (room.total && !room.managed) return null;
  const lang = language(), w = words[lang], vaultId = host.vault, roomPath = room.path;
  const body = el("div"), status = el("p", { role: "alert" }), panel = el("section", { class: "learning" }, body, status);
  let view;
  async function run(work) {
    if (body.inert) return;
    status.replaceChildren();
    body.inert = true;
    try { await work(); }
    catch (error) {
      if (!host.lost(error)) status.replaceChildren(error.code === "failed" ? error.message : explain(error), button(w.refresh, load));
    } finally { body.inert = false; }
  }
  function load() {
    return run(async () => {
      view = await call("POST", "learning", { vaultId, roomPath, lang });
      if (view.plan) show(view.plan);
      else if (view.empty) interview();
      else panel.remove();
    });
  }
  const request = change => ({ vaultId, roomPath, date: view.date, requestId: once(), expectedSha256: view.sha256, change });
  const apply = input => run(async () => {
    await call("POST", "learning/save", { request: input, apply: true });
    await changed();
  });
  function interview() {
    if (!view.goals.length) return body.replaceChildren(el("p", {}, w.noGoal));
    const goal = el("select", {}, view.goals.map(g => el("option", { value: g.path }, g.title)));
    const track = el("select", {}, view.diagnostics.map(d => el("option", { value: d.track }, w[d.track])));
    if (room.kind === "study" || /english|ingilizce/i.test(room.title)) track.value = "english";
    const prompts = el("div");
    const draw = () => prompts.replaceChildren(...view.diagnostics.find(d => d.track === track.value).prompts.map(prompt =>
      el("label", {}, prompt, el("input", { maxlength: 240, autocomplete: "off" }))));
    track.onchange = draw;
    draw();
    const preview = () => run(async () => {
      const input = request({ type: "place", goalPath: goal.value, track: track.value, lang, answers: Array.from(prompts.querySelectorAll("input"), field => field.value) });
      const { proposal } = await call("POST", "learning/save", { request: input, apply: false });
      show(proposal, input, () => body.replaceChildren(form));
    });
    const form = el("div", {}, row(el("label", {}, w.goal, goal), el("label", {}, w.track, track)), el("p", {}, w.help), prompts, button(w.preview, preview, { class: "button primary" }));
    body.replaceChildren(form);
  }
  function show(plan, input, back) {
    const { next } = plan;
    const result = plan.assessment === "unknown" ? w.unknown : w.score + " · " + plan.results.filter(Boolean).length + "/" + plan.results.length;
    body.replaceChildren(row(el("strong", {}, result), el("a", { href: host.noteLink(plan.goalPath) }, w.goal)),
      el("p", {}, w.unverified), el("h3", {}, next ? w.start + " · " + next.title : w.closed),
      el("ol", {}, plan.stages.map(s => el("li", { class: s.id === next?.id ? "current" : "" },
        el("strong", {}, s.title), " · " + w[s.status],
        s.status !== "pending" ? " · " + s.closedOn : s.allocation === null ? " · " + w.missing : " · " + (s.booked ? w.booked : w.week) + " " + s.allocation + "/" + s.minutes + " " + w.min,
        input ? el("p", {}, [s.prerequisite, s.output, s.criterion, s.review].join(" · ")) : null))));
    if (input) return body.append(row(button(w.save, () => apply(input), { class: "button primary" }), button(w.back, back)));
    if (!next) return;
    const controls = row();
    if (next.allocation > 0 && !next.booked) {
      const booking = { vaultId, date: view.date, requestId: once(), expectedSha256: view.weekSha256 ?? undefined,
        change: { type: "action", id: next.id, title: next.output, minutes: next.allocation, goalPath: plan.goalPath, roomPath } };
      controls.append(button(w.add, () => run(async () => { await call("POST", "week/save", booking); await changed(); })));
    }
    const cover = request({ type: "cover", id: next.id });
    const skip = request({ type: "skip", id: next.id, confirmed: true });
    const choose = button(w.skip, () => controls.replaceChildren(button(w.confirm, () => apply(skip)), button(w.back, () => show(plan))));
    controls.append(button(w.cover, () => apply(cover)), choose, button(w.refresh, load));
    body.append(controls);
  }
  void load();
  return panel;
}
