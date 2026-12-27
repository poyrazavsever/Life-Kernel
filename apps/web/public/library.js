// How notes become shelves. No DOM in here.

/** Book colours by kind of note; anything else gets one of these by its name. */
const KIND = { goal: "red", project: "blue", daily: "yellow", decision: "purple", course: "green", book: "orange", idea: "pink", session: "grey", profile: "brown", state: "cream", plan: "green", schedule: "green", area: "red", companion: "yellow", method: "brown", moc: "ink", finance: "green", outcome: "blue" };
const SPARE = ["blue", "green", "orange", "purple", "brown"];
const CLOSED = new Set(["archived", "done", "dropped", "superseded", "cancelled", "processed"]);
const ORDER = ["life", "projects", "work", "learning", "health", "finance"];
const DAY = /^(?:(.*)\/)?(\d{4}-\d{2})-(\d{2})\.md$/;

const spread = (value) => [...value].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) % 9973, 7);
export const colorOf = (type) => KIND[type] ?? (type.endsWith("-review") ? "purple" : SPARE[spread(type) % SPARE.length]);
/** Books are not all the same size; a book keeps its size. */
export const sizeOf = (path) => spread(path) % 4;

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
export const doing = (tool) => /search|list|status|open|backlinks/.test(tool) ? "searching" : tool.startsWith("write_") ? "writing" : tool ? "reading" : "thinking";
