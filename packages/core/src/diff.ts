export interface DiffLine { kind: "add" | "remove" | "same" | "gap"; text: string }

const CONTEXT = 3;
/** Beyond this many line pairs the middle is shown as removed and added whole, so a huge note cannot stall the server. */
const MAX_CELLS = 4_000_000;

/** The changed lines between two texts, with a few unchanged lines around them. */
export function diffLines(before: string, after: string): DiffLine[] {
  const split = (value: string) => value === "" ? [] : value.replace(/\r?\n$/, "").split(/\r?\n/);
  const a = split(before), b = split(after);
  let start = 0, end = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const left = a.slice(start, a.length - end), right = b.slice(start, b.length - end);
  const middle: DiffLine[] = [];
  if (left.length * right.length > MAX_CELLS) middle.push(...left.map((text) => ({ kind: "remove" as const, text })), ...right.map((text) => ({ kind: "add" as const, text })));
  else {
    const width = right.length + 1;
    const common = new Uint32Array((left.length + 1) * width);
    for (let i = left.length - 1; i >= 0; i -= 1) for (let j = right.length - 1; j >= 0; j -= 1) {
      common[i * width + j] = left[i] === right[j] ? common[(i + 1) * width + j + 1]! + 1 : Math.max(common[(i + 1) * width + j]!, common[i * width + j + 1]!);
    }
    let i = 0, j = 0;
    while (i < left.length || j < right.length) {
      if (i < left.length && j < right.length && left[i] === right[j]) { middle.push({ kind: "same", text: left[i]! }); i += 1; j += 1; }
      else if (j >= right.length || (i < left.length && common[(i + 1) * width + j]! >= common[i * width + j + 1]!)) { middle.push({ kind: "remove", text: left[i]! }); i += 1; }
      else { middle.push({ kind: "add", text: right[j]! }); j += 1; }
    }
  }
  const all: DiffLine[] = [...a.slice(0, start).map((text) => ({ kind: "same" as const, text })), ...middle, ...a.slice(a.length - end).map((text) => ({ kind: "same" as const, text }))];
  const near = all.map(() => false);
  all.forEach(({ kind }, index) => { if (kind !== "same") near.fill(true, Math.max(0, index - CONTEXT), index + CONTEXT + 1); });
  const lines: DiffLine[] = [];
  all.forEach((line, index) => {
    if (near[index]) lines.push(line);
    else if (lines.length > 0 && lines.at(-1)!.kind !== "gap" && near.indexOf(true, index) >= 0) lines.push({ kind: "gap", text: "" });
  });
  return lines;
}
