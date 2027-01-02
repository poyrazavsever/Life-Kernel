import { button, call, el, language } from "./shared.js";

const copy = {
  tr: {
    week: "Bu hafta", min: "dk", close: "Kapat", reload: "Yenile", save: "Kaydet", add: "Ekle",
    availableMinutes: "Müsait", bufferMinutes: "Tampon", plannedMinutes: "Plan", actualMinutes: "Gerçekleşen", remainingMinutes: "Kalan",
    interview: "İlk görüşme", outcome: "Hangi sonucu istiyorsun?", level: "Şu an neredesin?", duration: "Ne kadar sürede?", cadence: "Ne sıklıkta görüşelim?",
    blocks: "Müsait olduğun zamanlar", day: "Gün", start: "Başlangıç", minutes: "Süre (dk)", cancel: "İptal et",
    actions: "Çalışmalar", title: "İlk somut adım", goal: "Hedef", room: "Oda", none: "Seçmeden devam et", done: "Bitti", deferred: "Ertelendi",
    defer: "Ertele", shrink: "Kısalt", actual: "Toplam çalışılan dk", over: "dk fazla. Bir çalışmayı ertele veya kısalt.", busy: "Yükleniyor…", saved: "Kaydedildi", retry: "Tekrar dene"
  },
  en: {
    week: "This week", min: "min", close: "Close", reload: "Refresh", save: "Save", add: "Add",
    availableMinutes: "Available", bufferMinutes: "Buffer", plannedMinutes: "Planned", actualMinutes: "Actual", remainingMinutes: "Remaining",
    interview: "First meeting", outcome: "What outcome do you want?", level: "Where are you starting?", duration: "Over what timeframe?", cadence: "How often should we meet?",
    blocks: "Available time", day: "Day", start: "Start", minutes: "Minutes", cancel: "Cancel block",
    actions: "Actions", title: "First concrete step", goal: "Goal", room: "Room", none: "Leave unlinked", done: "Done", deferred: "Deferred",
    defer: "Defer", shrink: "Shorten", actual: "Total minutes spent", over: "min over. Defer or shorten an action.", busy: "Loading…", saved: "Saved", retry: "Retry"
  }
};
const once = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
const field = (name, input) => el("label", {}, name, input);
const amount = (value, min = 1, max = 1440) => el("input", { type: "number", min, max, required: true, value });
const row = (...children) => el("div", { class: "week-row" }, children);
const submit = name => button(name, () => {}, { type: "submit", class: "button primary" });
const form = (change, ...children) => el("form", { onsubmit: event => { event.preventDefault(); change(); } }, ...children);

export function weekButton(state, path, refresh) {
  if (!state.week) return [];
  const w = copy[language()], minutes = state.week.remaining;
  return [button(w.week + (minutes === null ? "" : " · " + minutes + " " + w.min), () => openWeek(state, path, refresh, w))];
}

function openWeek(state, path, refresh, w) {
  const vaultId = state.vault, lang = language();
  const dialog = el("dialog", { class: "plan-dialog week-dialog", "aria-label": w.week, onclose: () => dialog.remove() });
  const status = el("p", { role: "status" }), panel = el("div");
  dialog.append(row(el("h2", {}, w.week), button(w.reload, () => load()), button(w.close, () => dialog.close())), status, panel);
  document.body.append(dialog);
  dialog.showModal();
  let week;
  async function load(request) {
    if (panel.inert) return;
    panel.inert = true;
    status.textContent = w.busy;
    try {
      if (request) {
        await call("POST", "week/save", request);
        await refresh();
      }
      week = await call("POST", "week", { vaultId, lang });
      status.textContent = request ? w.saved : "";
      draw();
    } catch (error) {
      status.replaceChildren(error.message, button(w.retry, () => load(request)));
    } finally { panel.inert = false; }
  }
  const save = change => load({ vaultId, requestId: once(), date: week.date, ...(week.sha256 ? { expectedSha256: week.sha256 } : {}), change });
  const select = type => el("select", {}, el("option", { value: "" }, w.none), state.books.filter(b => b.type === type && !b.locked).map(b => el("option", { value: b.path, selected: b.path === path }, b.title)));
  function draw() {
    const fields = ["outcome", "level", "duration", "cadence"].map(key => [key, el("input", { maxlength: 400, value: week.answers[key] ?? "" })]);
    const interview = form(() => {
      const answers = Object.fromEntries(fields.map(([key, node]) => [key, node.value.trim()]).filter(([, value]) => value));
      if (Object.keys(answers).length) void save({ type: "interview", answers });
      else fields[0][1].focus();
    }, fields.map(([key, node]) => field(w[key], node)), submit(w.save));
    const day = el("input", { type: "date", required: true, min: week.start, max: week.end, value: week.date });
    const start = el("input", { type: "time", required: true, value: "18:00" }), duration = amount(45), buffer = amount(week.bufferMinutes, 0, 10080);
    const title = el("input", { required: true, maxlength: 400 }), minutes = amount(45), goal = select("goal"), room = select("mentorship");
    const relevant = a => !!path && (a.goalPath === path || a.roomPath === path);
    const actions = [...week.actions].sort((a, b) => Number(relevant(b)) - Number(relevant(a)));
    panel.replaceChildren(
      el("p", {}, week.start + " — " + week.end),
      el("dl", {}, ["availableMinutes", "bufferMinutes", "plannedMinutes", "actualMinutes", "remainingMinutes"].map(key =>
        el("div", {}, el("dt", {}, w[key]), el("dd", {}, week[key] === null ? "—" : week[key] + " " + w.min)))),
      week.overMinutes ? el("p", { class: "error" }, week.overMinutes + " " + w.over) : "",
      week.firstStep ? el("p", { class: "week-step" }, week.firstStep) : "",
      el("details", { open: !!week.missing.length }, el("summary", {}, w.interview), interview),
      el("h3", {}, w.blocks),
      ...week.blocks.filter(b => !b.cancelled).map(b => row(el("span", {}, b.date + " · " + b.start + " · " + b.minutes + " " + w.min), button(w.cancel, () => save({ type: "cancel", id: b.id })))),
      form(() => save({ type: "block", id: once(), date: day.value, start: start.value, minutes: duration.valueAsNumber }),
        row(field(w.day, day), field(w.start, start), field(w.minutes, duration), submit(w.add))),
      form(() => save({ type: "buffer", minutes: buffer.valueAsNumber }), row(field(w.bufferMinutes + " (" + w.min + ")", buffer), submit(w.save))),
      el("h3", {}, w.actions),
      ...actions.map(a => {
        const actual = amount(a.actualMinutes, 0, 10080), done = el("input", { type: "checkbox", checked: a.done });
        const shorter = amount(week.suggestions.find(s => s.id === a.id)?.shrinkToMinutes ?? Math.max(a.actualMinutes, Math.floor(a.minutes / 2)), Math.max(1, a.actualMinutes), a.minutes - 1);
        return el("article", { class: relevant(a) ? "week-step" : "", "data-action-id": a.id },
          el("strong", {}, a.title + " · " + a.minutes + " " + w.min), el("small", {}, [a.goalPath, a.roomPath].filter(Boolean).join(" · ")),
          form(() => save({ type: "progress", id: a.id, actualMinutes: actual.valueAsNumber, done: done.checked }), row(field(w.actual, actual), field(w.done, done), submit(w.save))),
          a.deferred ? w.deferred : a.done ? null : row(
            a.minutes > Math.max(1, a.actualMinutes) ? form(() => save({ type: "adjust", id: a.id, choice: "shrink", minutes: shorter.valueAsNumber }), row(field(w.minutes, shorter), submit(w.shrink))) : null,
            button(w.defer, () => save({ type: "adjust", id: a.id, choice: "defer" }))));
      }),
      form(() => save({ type: "action", id: once(), title: title.value, minutes: minutes.valueAsNumber, goalPath: goal.value || undefined, roomPath: room.value || undefined }),
        field(w.title, title), row(field(w.goal, goal), field(w.room, room)), row(field(w.minutes, minutes), submit(w.add)))
    );
  }
  void load();
}
