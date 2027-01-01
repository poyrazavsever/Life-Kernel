// Reads a note's Markdown into a plain tree of { tag, children, ... } and strings. The page turns it into elements,
// so nothing in a note can become live HTML, load an image from elsewhere, or link anywhere but to http, https, and mail.

const INLINE = /(`+)([^`\n]|[^`\n][^\n]*?[^`\n])\1(?!`)|!?\[\[([^\]|\n]+)(?:\|([^\]\n]*))?\]\]|!\[([^\]\n]*)\]\([^)\s]*\)|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^\n]+?)\*\*|~~([^~\n]+)~~|==([^=\n]+)==|\*([^*\s](?:[^*\n]*[^*\s])?)\*|(?<![\p{L}\p{N}])_([^_\s](?:[^_\n]*[^_\s])?)_(?![\p{L}\p{N}])|<?(https?:\/\/[^\s<>]+[^\s<>.,;:!?)'"\]])>?/gu;
const safe = (href) => /^(https?:\/\/|mailto:)/i.test(href);

export function inline(text) {
  const nodes = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    last = match.index + match[0].length;
    const [, , code, target, alias, alt, label, href, bold, struck, marked, emphasis, underlined, url] = match;
    if (code !== undefined) nodes.push({ tag: "code", children: [code] });
    else if (target !== undefined) {
      const [note, heading] = target.split("#");
      nodes.push({ tag: "book", target: note.trim(), children: [alias?.trim() || note.trim().split("/").pop() || heading] });
    }
    else if (alt !== undefined) { if (alt) nodes.push(`[${alt}]`); }
    else if (href !== undefined) nodes.push(safe(href) ? { tag: "a", href, children: inline(label) } : label);
    else if (url !== undefined) nodes.push({ tag: "a", href: url, children: [url] });
    else nodes.push({ tag: bold !== undefined ? "strong" : struck !== undefined ? "s" : marked !== undefined ? "mark" : "em", children: inline(bold ?? struck ?? marked ?? emphasis ?? underlined) });
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** One line of a note as plain words, for a search result. */
export function plain(line) {
  const words = (nodes) => nodes.map((node) => typeof node === "string" ? node : words(node.children)).join("");
const text = /^\s*\|/.test(line) ? cells(line).filter(Boolean).join(", ") : line;
  return words(inline(text.replace(/^\s*(?:>\s*|[-*+]\s+(?:\[.\]\s+)?|\d+[.)]\s+|#{1,6}\s+)+/, "")));
}

const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const width = (space) => space.replace(/\t/g, "    ").length;
const cells = (line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
const starts = (line) => /^\s*(#{1,6}\s|>|```|~~~)/.test(line) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line) || ITEM.test(line);

/** Items of one list, each holding the deeper lists below it. */
function list(lines) {
  const base = width(ITEM.exec(lines[0])[1]);
  const items = [];
  for (const line of lines) {
    const match = ITEM.exec(line);
    if (match && width(match[1]) <= base) items.push({ text: match[3], rest: [] });
    else if (match || items.at(-1).rest.length) items.at(-1).rest.push(line);
    else items.at(-1).text += ` ${line.trim()}`;
  }
  const first = ITEM.exec(lines[0])[2];
  return {
    tag: /\d/.test(first) ? "ol" : "ul", ...(/\d/.test(first) && parseInt(first) !== 1 ? { start: parseInt(first) } : {}),
    children: items.map(({ text, rest }) => {
      const task = /^\[(.)\]\s+(.*)$/.exec(text);
      return { tag: "li", ...(task ? { done: task[1] !== " " } : {}), children: [...inline(task ? task[2] : text), ...(rest.length ? [list(rest)] : [])] };
    })
  };
}

export function parseMarkdown(source, depth = 0) {
  const lines = source.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/);
  const blocks = [];
  let at = 0;
  const take = (test) => { const from = at; while (at < lines.length && test(lines[at])) at += 1; return lines.slice(from, at); };
  while (at < lines.length) {
    const line = lines[at];
    if (!line.trim()) { at += 1; continue; }
    const fence = /^\s*(```+|~~~+)/.exec(line)?.[1];
    if (fence) {
      const language = line.trim().slice(fence.length).trim();
      at += 1;
      const code = take((next) => !next.trim().startsWith(fence));
      at += 1;
      blocks.push({ tag: "pre", ...(language ? { language } : {}), children: [{ tag: "code", children: [code.join("\n")] }] });
      continue;
    }
    const heading = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) { at += 1; blocks.push({ tag: `h${heading[1].length}`, children: inline(heading[2]) }); continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { at += 1; blocks.push({ tag: "hr", children: [] }); continue; }
    if (/^\s*>/.test(line)) {
      const quoted = take((next) => /^\s*>/.test(next)).map((next) => next.replace(/^\s*>\s?/, ""));
      const callout = /^\[!([\w-]+)\][+-]?\s*(.*)$/.exec(quoted[0]);
      const inner = callout ? [callout[2] ? `**${callout[2]}**` : "", "", ...quoted.slice(1)] : quoted;
      blocks.push({ tag: "blockquote", children: depth < 5 ? parseMarkdown(inner.join("\n"), depth + 1) : inline(inner.join(" ")) });
      continue;
    }
    if (line.includes("|") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[at + 1] ?? "")) {
      const head = cells(line);
      at += 2;
      const rows = take((next) => next.includes("|") && next.trim()).map(cells);
      blocks.push({ tag: "table", children: [
        { tag: "thead", children: [{ tag: "tr", children: head.map((cell) => ({ tag: "th", children: inline(cell) })) }] },
        { tag: "tbody", children: rows.map((row) => ({ tag: "tr", children: head.map((_, index) => ({ tag: "td", children: inline(row[index] ?? "") })) })) }
      ] });
      continue;
    }
    if (ITEM.test(line)) {
      const base = width(ITEM.exec(line)[1]);
      blocks.push(list(take((next) => ITEM.test(next) ? true : Boolean(next.trim()) && width(/^\s*/.exec(next)[0]) > base)));
      continue;
    }
    const first = at;
    at += 1;
    take((next) => Boolean(next.trim()) && !starts(next));
    blocks.push({ tag: "p", children: inline(lines.slice(first, at).map((next) => next.trim()).join(" ")) });
  }
  return blocks;
}
