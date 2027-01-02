import { frontmatterEnd } from "./frontmatter.js";
import { fold } from "./text.js";

/** A note that may match a search, already checked for access and filters. */
export interface Candidate { folded?: string; foldedTitle?: string; path: string; title: string; content: string; status: string; updated: string }
export interface Ranked<T extends Candidate> { note: T; score: number; matched: number; lines: number[] }

/** Closed notes still turn up, below open ones that match equally well. */
const CLOSED = new Set(["archived", "done", "dropped", "superseded", "cancelled", "processed"]);
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Order notes by how well they answer a query: terms in the title and headings count most, then rare terms, the
 * exact phrase, and whole words. Notes with every term win; only when there are none are notes with at least half
 * of the terms returned. `lines` holds the best line indexes of each note, best first.
 */
export function rankNotes<T extends Candidate>(notes: T[], query: string, options: { linesPerNote?: number; recentAfter?: string } = {}): Ranked<T>[] {
  const terms = [...new Set(fold(query).split(/\s+/).filter(Boolean))];
  const phrase = fold(query).trim().replace(/\s+/g, " ");
  const folded = notes.map((note) => ({ note, text: note.folded ?? fold(note.content), title: note.foldedTitle ?? fold(note.title) }));
  const has = folded.map(({ text }) => terms.map((term) => text.includes(term)));
  const weight = terms.map((_, index) => Math.log(1 + notes.length / Math.max(1, has.filter((row) => row[index]).length)));
  const wordStart = terms.map((term) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}`, "u"));

  const most = Math.max(0, ...has.map((row) => row.filter(Boolean).length));
  if (most === 0 || (most < terms.length && most < terms.length / 2)) return [];

  const ranked = folded.flatMap(({ note, title }, noteIndex) => {
    const matched = has[noteIndex]!.filter(Boolean).length;
    if (matched < most) return [];
    const lines = note.content.split(/\r?\n/);
    const normalized = note.folded?.split(/\r?\n/);
    const body = frontmatterEnd(lines);
    const perTerm = terms.map(() => ({ heading: false, word: false, count: 0 }));
    let phraseFound = terms.length > 1 && title.includes(phrase) ? 6 : 0;
    const scored: Array<{ index: number; score: number }> = [];
    lines.forEach((line, index) => {
      const text = normalized?.[index] ?? fold(line);
      let score = 0;
      terms.forEach((term, at) => {
        if (!text.includes(term)) return;
        const stats = perTerm[at]!;
        stats.count += 1;
        score += 2 * weight[at]!;
        if (index >= body && /^#{1,6}\s/.test(line)) { stats.heading = true; score += 1; }
        if (wordStart[at]!.test(text)) { stats.word = true; score += 0.5; }
      });
      if (score === 0) return;
      if (terms.length > 1 && text.replace(/\s+/g, " ").includes(phrase)) { phraseFound ||= 4; score += 4; }
      scored.push({ index, score: index < body ? score / 4 : score });
    });
    let score = phraseFound;
    terms.forEach((term, at) => {
      const { heading, word, count } = perTerm[at]!;
      score += weight[at]! * ((title.includes(term) ? 6 : heading ? 3 : 0) + (word ? 1.5 : 0) + Math.min(count, 4) * 0.5);
    });
    if (options.recentAfter && note.updated > options.recentAfter) score += 0.5;
    if (CLOSED.has(note.status)) score *= 0.7;
    return [{ note, score, matched, lines: scored.sort((a, b) => b.score - a.score || a.index - b.index).slice(0, options.linesPerNote ?? 3).map(({ index }) => index) }];
  });
  return ranked.sort((a, b) => b.score - a.score || a.note.path.localeCompare(b.note.path));
}
