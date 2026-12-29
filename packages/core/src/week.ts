import { fold } from "./text.js";

const ENGLISH = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
// Turkish names are matched whole: "paz" and "cum" would otherwise fit two days each.
const TURKISH = [["pazartesi", "pzt", "pts"], ["sali", "sal"], ["carsamba", "car", "crs"], ["persembe", "per", "prs"], ["cuma", "cum"], ["cumartesi", "cmt", "cts"], ["pazar", "paz"]];

/** Whether a table's Day cell covers a weekday (1 = Monday): names, short names, "daily", "weekdays", "weekends", in English or Turkish. */
export function coversDay(cell: string, day: number): boolean {
  const value = fold(cell).trim().replace(/\s+/g, " ");
  if (["daily", "every day", "everyday", "her gun"].includes(value)) return true;
  if (value === "weekdays" || value === "hafta ici") return day <= 5;
  if (value === "weekends" || value === "hafta sonu") return day >= 6;
  return value.split(/\s*[,/]\s*/).some((token) => (token.length >= 3 && ENGLISH[day - 1]!.startsWith(token)) || TURKISH[day - 1]!.includes(token));
}

/** The body rows of the first Markdown table in a text; the header row is dropped. */
export function tableRows(text: string): string[][] {
  const lines = text.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("|"));
  const divider = lines.findIndex((line) => /^\|\s*:?-{3,}/.test(line));
  return lines.slice(divider + 1).map((line) => line.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()));
}
