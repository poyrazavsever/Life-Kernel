import { button, call, el, language } from "./shared.js";

const copy = {
  tr: {
    covered: "İşlendi", estimate: "Kalan süreyi yeniden belirle.", meetings: ["Sabah planı", "Günlük değerlendirme", "Haftalık değerlendirme"], back: "Haftaya dön", draft: "Taslağı kaydet", finish: "Görüşmeyi tamamla",
    note: "Sonuç veya kısa not", handoff: "Önceki akşam", resume: "Taslak", short: "2 dakikada devam et", skipped: "Atlandı",
    tomorrow: "Yarın ilk adımın ne?", "first-step": "Bugün ilk adımın ne?", "next-week": "Gelecek hafta neyi değiştireceksin?", "missed-check": "Bu kontrolü geçmek için neyi değiştireceksin?", confirm: "Sonraki adım",
    open: "Açık", passed: "Geçti", retained: "Kalıcılık doğrulandı", due: "Tekrar", unverified: "Doğrulanamadı", test: "SQL testi", statement: "Beyan", homework: "Ödev", rubric: "Rubrik",
    independent: "Bağımsız", retention: "Gecikmeli", proposal: "Gelecek hafta", reasons: { retry: "Eksik kontrolü yeni bir örnekle dene", review: "Tekrar zamanı geliyor", unfinished: "Çalışma açık kaldı" },
    accept: "Gelecek haftaya ekle", full: "Takvim dolu. Önce zaman ayır.", unknown: "Gelecek haftanın müsaitliği belirtilmedi.", unavailable: "Görüşme notuna ulaşılamadı.",
    week: "Bu hafta", min: "dk", close: "Kapat", reload: "Yenile", save: "Kaydet", add: "Ekle",
    availableMinutes: "Müsait", bufferMinutes: "Tampon", plannedMinutes: "Plan", actualMinutes: "Gerçekleşen", remainingMinutes: "Kalan",
    interview: "İlk görüşme", outcome: "Hangi sonucu istiyorsun?", level: "Şu an neredesin?", duration: "Ne kadar sürede?", cadence: "Ne sıklıkta görüşelim?",
    blocks: "Müsait olduğun zamanlar", day: "Gün", start: "Başlangıç", minutes: "Süre (dk)", cancel: "İptal et",
    actions: "Çalışmalar", title: "İlk somut adım", goal: "Hedef", room: "Oda", none: "Seçmeden devam et", done: "Bitti", deferred: "Ertelendi",
    defer: "Ertele", shrink: "Kısalt", actual: "Toplam çalışılan dk", over: "dk fazla. Bir çalışmayı ertele veya kısalt.", busy: "Yükleniyor…", saved: "Kaydedildi", retry: "Tekrar dene"
  },
  en: {
    covered: "Covered", estimate: "Estimate the remaining time.", meetings: ["Morning plan", "Daily circle", "Weekly review"], back: "Back to week", draft: "Save draft", finish: "Finish meeting",
    note: "Outcome or short note", handoff: "Last evening", resume: "Draft", short: "Resume in two minutes", skipped: "Skipped",
    tomorrow: "What comes first tomorrow?", "first-step": "What comes first today?", "next-week": "What will you change next week?", "missed-check": "What would you change to pass this check?", confirm: "Next step",
    open: "Open", passed: "Passed", retained: "Retention confirmed", due: "Review", unverified: "Unverified", test: "SQL test", statement: "Self-report", homework: "Homework", rubric: "Rubric",
    independent: "Independent", retention: "Delayed", proposal: "Next week", reasons: { retry: "Retry a missed check with a new example", review: "A review is due", unfinished: "Work remains open" },
    accept: "Add to next week", full: "No free time. Reserve time first.", unknown: "Next week’s availability is unknown.", unavailable: "Meeting note unavailable.",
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

export function openWeek(state, path, refresh, w = copy[language()]) {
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
  async function meeting(ritual, name, write) {
    if (panel.inert) return;
    panel.inert = true;
    status.textContent = w.busy;
    try {
      if (write) {
        await call("POST", write.endpoint, write.request);
        await refresh();
      }
      const { date, meeting: m } = await call("POST", "meeting", { vaultId, ritual });
      status.textContent = write ? w.saved : "";
      panel.replaceChildren(row(el("h3", {}, name + " · " + date), button(w.back, () => load())));
      if (!m) return panel.append(w.unavailable);
      const closed = ["done", "skipped"].includes(m.status);
      const summary = el("div", {},
        m.plannedMinutes === null ? null : el("p", { class: "week-step" }, w.plannedMinutes + " " + m.plannedMinutes + " · " + w.actualMinutes + " " + m.actualMinutes + " " + w.min),
        m.completed.map(a => el("p", {}, w.done + " · " + a.title + " · " + a.actualMinutes + "/" + a.minutes + " " + w.min)),
        m.open.map(a => el("p", {}, w.open + " · " + a.title + " · " + a.actualMinutes + "/" + a.minutes + " " + w.min)),
        m.work.map(s => el("article", {}, el("strong", {}, s.title + " · " + w[s.status]),
          s.covered ? el("p", {}, w.covered + " · " + s.covered) : null,
          s.history.map(h => el("p", {}, [h.date, w[h.phase], w[h.source], h.score === null ? w.unverified : h.score + "/5"].join(" · "))),
          s.missed.length ? el("p", {}, s.missed.join(", ")) : null, s.due ? el("p", {}, w.due + " · " + s.due) : null)));
      if (m.handoff) panel.append(el("p", {}, w.handoff + " · " + m.handoff));
      panel.append(summary);
      if (closed) return panel.append(el("strong", {}, w[m.status]), el("p", {}, m.outcome), el("p", {}, m.next));
      const outcome = el("input", { maxlength: 500, value: write?.answers?.outcome ?? m.outcome });
      const next = el("input", { maxlength: 500, value: write?.answers?.next ?? m.next });
      const p = m.proposal;
      if (p) {
        panel.append(el("h3", {}, w.proposal + " · " + p.date), el("p", {}, [w.reasons[p.reason], ...p.missed, p.due, p.exercise].filter(Boolean).join(" · ")));
        if (p.free === null) panel.append(el("p", {}, w.unknown));
        if (!p.change) panel.append(p.requested ? w.full : w.estimate);
        else {
          const booking = { vaultId, requestId: once(), date: p.date, expectedSha256: p.sha256 ?? undefined, change: p.change };
          panel.append(row(el("span", {}, p.change.title.split(" · ")[0] + " · " + p.change.minutes + " " + w.min),
            button(w.accept, () => meeting(ritual, name, { endpoint: "week/save", request: booking, answers: { outcome: outcome.value, next: next.value } }))));
        }
      }
      if (m.status === "draft") panel.append(el("strong", {}, w.resume));
      const answer = field(w.note, outcome);
      const record = complete => {
        if (!next.value.trim() && (complete || !outcome.value.trim())) return next.focus();
        return meeting(ritual, name, { endpoint: "meeting/save", request: { vaultId, requestId: once(), ritual, date,
          expectedSha256: m.sha256, complete, outcome: outcome.value.trim() || undefined, next: next.value.trim() || undefined } });
      };
      if (m.shortOption) panel.append(button(w.short, () => { summary.hidden = answer.hidden = true; next.focus(); }));
      panel.append(answer, field([m.question === "missed-check" ? m.focus.missed.join(", ") || m.focus.title : "", w[m.question]].filter(Boolean).join(" · "), next),
        row(button(w.draft, () => record(false)), button(w.finish, () => record(true), { class: "button primary" })));
      dialog.scrollTop = 0;
    } catch (error) {
      status.replaceChildren(error.message, button(w.retry, () => meeting(ritual, name, write)));
    } finally { panel.inert = false; }
  }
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
      row(...["morning-plan", "daily-circle", "weekly-review"].map((kind,i) => button(w.meetings[i], () => meeting(kind, w.meetings[i])))),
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
