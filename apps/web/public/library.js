// How notes become shelves. No DOM in here.

/** Book colours by kind of note; anything else gets one of these by its name. */
const KIND = { mentorship: "red", lesson: "green", goal: "red", project: "blue", daily: "yellow", decision: "purple", course: "green", book: "orange", idea: "pink", session: "grey", profile: "brown", state: "cream", plan: "green", schedule: "green", area: "red", companion: "yellow", method: "brown", moc: "ink", finance: "green", outcome: "blue" };
const SPARE = ["blue", "green", "orange", "purple", "brown"];
const CLOSED = new Set(["archived", "done", "dropped", "superseded", "cancelled", "processed"]);
const ORDER = ["life", "projects", "work", "learning", "health", "finance"];
const DAY = /^(?:(.*)\/)?(\d{4}-\d{2})-(\d{2})\.md$/;

export const spread = (value) => [...value].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) % 9973, 7);
export const colorOf = (type) => KIND[type] ?? (type.endsWith("-review") ? "purple" : SPARE[spread(type) % SPARE.length]);
/** Books are not all the same size; a book keeps its size. */
export const sizeOf = (path) => spread(path) % 4;

/** A long Turkish word may break between two of its syllables: before a consonant that a vowel follows. English is left to the browser. */
export const breakable = (title) => title.replace(/\p{L}{12,}/gu, (word) => word.replace(/(?<=\p{L}{2})(?=[bcçdfgğhjklmnprsştvyz][aeıioöuü]\p{L})/giu, "\u00AD"));
/** A longer title than this takes two lines on the back of its book. */
export const LONG = 9;
/** A book is as thick as its text is long, and a volume as all its days together; in pixels on the screen. */
export function thickness(item) {
  const letters = item.days ? item.days.reduce((sum, day) => sum + (day.length ?? 0), 0) : item.book.length ?? 0;
  const wide = 28 + 6 * Math.log2(1 + letters / 400);
  return 2 * Math.round(Math.max(item.days ? 46 : (item.book.title ?? "").length > LONG ? 46 : 30, Math.min(64, wide)) / 2);
}

/**
 * Put a shelf's books into bays, each `rows` boards high and `width` wide, left to right and top to bottom. Books are
 * spread evenly over the boards, so a few of them do not huddle in one corner of a tall bookcase.
 */
export function stock(items, { rows, width, gap = 2 }) {
  const total = items.reduce((sum, item) => sum + thickness(item) + gap, 0);
  const bays = Math.max(1, Math.ceil(total / (rows * width * 0.88))), share = total / (bays * rows);
  const boards = [[]];
  let used = 0;
  for (const item of items) {
    const wide = thickness(item) + gap;
    if (used > 0 && (used + wide > width || used + wide / 2 > share)) { boards.push([]); used = 0; }
    boards.at(-1).push(item);
    used += wide;
  }
  while (boards.length < bays * rows || boards.length % rows) boards.push([]);
  return Array.from({ length: boards.length / rows }, (_, bay) => boards.slice(bay * rows, (bay + 1) * rows));
}

/** Notes named only by a date are bound together, one volume per folder and month. */
export function bind(books) {
  const volumes = new Map(), single = [];
  for (const book of books) {
    const [, folder = "", month] = DAY.exec(book.path) ?? [];
    if (!month) { single.push({ kind: "book", key: book.path, area: book.area, type: book.type, touched: book.touched, updated: book.updated, closed: CLOSED.has(book.status), book }); continue; }
    const key = `${folder}/${month}`;
    const volume = volumes.get(key) ?? { kind: "volume", key, folder, month, area: book.area, type: book.type === "daily" ? "daily" : folder.split("/").pop(), touched: 0, updated: "", closed: false, days: [] };
    volume.days.push(book);
    volume.touched = Math.max(volume.touched, book.touched);
    volume.updated = `${month}-${volume.days.map(({ path }) => DAY.exec(path)[3]).sort().at(-1)}`;
    volumes.set(key, volume);
  }
  for (const volume of volumes.values()) volume.days.sort((a, b) => b.path.localeCompare(a.path));
  return [...single, ...volumes.values()];
}

/** Items on their shelves: one shelf per area, latest books first, closed ones at the end. */
export function shelve(items) {
  const shelves = new Map();
  for (const item of items) shelves.set(item.area, [...(shelves.get(item.area) ?? []), item]);
  const rank = (area) => area === "system" ? 100 : area === "" ? 101 : ORDER.includes(area) ? ORDER.indexOf(area) : 50;
  return [...shelves].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([area, on]) => ({
    area, items: on.sort((a, b) => a.closed - b.closed || b.updated.localeCompare(a.updated) || b.touched - a.touched || a.key.localeCompare(b.key))
  }));
}

/** The books that came or changed between two looks at the library. */
export function news(before, after) {
  const known = new Map(before.map((book) => [book.path, book]));
  return after.flatMap((book) => {
    const old = known.get(book.path);
    return !old ? [{ book, isNew: true }] : old.touched !== book.touched ? [{ book, isNew: false }] : [];
  });
}

/** Find the note a [[link]] means: its path, or else its file name. */
export function follow(books, target) {
  const wanted = target.replace(/\.md$/i, "").toLowerCase();
  const plain = (book) => book.path.replace(/\.md$/i, "").toLowerCase();
  return books.find((book) => plain(book) === wanted) ?? books.find((book) => plain(book).split("/").pop() === wanted);
}

/** The light outside, from the hour in the vault's own time zone. */
export const light = (hour) => hour < 6 || hour >= 21 ? "night" : hour < 8 ? "dawn" : hour < 18 ? "day" : "dusk";

/** The meeting the sign shows: the one whose time it is, then one later today, then one that was missed, then the next one. */
export function nextMeeting(rituals, today) {
  const by = (states) => rituals.filter((ritual) => states.includes(ritual.state) && ritual.dueAt).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const upcoming = by(["upcoming"]);
  return by(["due"]).at(-1) ?? upcoming.find((ritual) => ritual.dueAt.startsWith(today)) ?? by(["overdue"]).at(-1) ?? upcoming[0];
}

/** Split a stream of server-sent events into messages; the rest is an unfinished one. */
export function events(buffer) {
  const parts = buffer.split("\n\n"), rest = parts.pop();
  return { rest, events: parts.flatMap((part) => part.split("\n").filter((line) => line.startsWith("data: ")).map((line) => JSON.parse(line.slice(6)))) };
}
/** What the companion is doing, for the line under its answer. */
export const doing = (tool) => tool === "web_search" ? "browsing" : /search|list|status|open|backlinks/.test(tool) ? "searching" : tool === "quiz_give" ? "asking" : tool === "homework_run" ? "testing" : tool.startsWith("homework_") ? "checking" : tool.startsWith("write_") || tool.startsWith("plan_") || tool === "week_save" || tool === "learning_save" ? "writing" : tool ? "reading" : "thinking";

// A link is one word, whatever it is called, so it is never written half.
const WORD = /\s*(?:!?\[\[[^\]\n]*\]\]|!?\[[^\]\n]*\]\([^)\n]*\)|\S)(?:\[\[[^\]\n]*\]\]|\[[^\]\n]*\]\([^)\n]*\)|[^\s[])*/g;
/** How many words an answer has, for writing it one at a time. */
export const countWords = (body) => body.match(WORD)?.length ?? 0;
/** The first `count` words of an answer, with bold text and code closed where it is cut, so no loose signs show. */
export function firstWords(body, count) {
  const words = body.match(WORD) ?? [];
  if (count >= words.length) return body;
  const cut = words.slice(0, count).join(""), line = cut.slice(cut.lastIndexOf("\n") + 1);
  if ((cut.match(/^\s*```/gm)?.length ?? 0) % 2) return cut;
  if ((line.match(/`/g)?.length ?? 0) % 2) return `${cut}\``;
  return (line.match(/\*\*/g)?.length ?? 0) % 2 ? line.endsWith("**") ? cut.slice(0, -2) : `${cut}**` : cut;
}

/** Addresses that open an app with a first message written, which the owner still sends. */
export function appLinks(prompt) {
  const q = encodeURIComponent(prompt);
  return [
    { id: "claude", name: "Claude", href: `claude://claude.ai/new?q=${q}` },
    { id: "claude", name: "Claude Code", href: `claude://code/new?q=${q}` },
    { id: "chatgpt", name: "ChatGPT", href: `https://chatgpt.com/?q=${q}` },
    { id: "codex", name: "Codex", href: `codex://threads/new?prompt=${q}` }
  ];
}

/** Conversations in the groups of the list beside them: today, yesterday, the last seven days, and before. */
export function byAge(talks, now = new Date()) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), groups = new Map();
  for (const talk of talks) {
    const days = Math.ceil((midnight - new Date(talk.updatedAt).getTime()) / 86_400_000);
    const group = days <= 0 ? "today" : days === 1 ? "yesterday" : days <= 7 ? "week" : "older";
    groups.set(group, [...(groups.get(group) ?? []), talk]);
  }
  return [...groups];
}
/** 340 KB, 1.2 MB. */
export const sizeText = (bytes, locale) => bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`;

/** Whether letters that are typed lead to a name: case and accents do not matter, and a word may begin in the middle. */
export const fold = (value) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ı/g, "i");
export const matches = (name, typed) => { const wanted = fold(typed.trim()), given = fold(name); return !wanted || given.startsWith(wanted) || given.includes(` ${wanted}`) || (wanted.length > 2 && given.includes(wanted)); };
/** What is being typed for a list: a command at the start of the message, or a note after an @. */
export function asked(value, caret) {
  const before = value.slice(0, caret), command = /^\/(\S*)$/.exec(before), note = /(?:^|\s)@([^@\n]{0,40})$/.exec(before);
  return command ? { list: "commands", typed: command[1], from: 0 } : note ? { list: "notes", typed: note[1], from: before.length - note[1].length - 1 } : null;
}
