import { readSection } from "./sections.js";

export interface StatedCapacity { weekday: number | null; weekend: number | null; bufferPercent: number | null }

/** The numbers in the "Stated capacity" section of schedule/Capacity.md, in either template language. */
export function parseCapacity(content: string): StatedCapacity {
  const section = readSection(content, "Stated capacity") ?? "";
  const number = (label: RegExp) => {
    const line = section.split("\n").find((candidate) => label.test(candidate));
    const match = line && /:\s*%?\s*(\d+(?:[.,]\d+)?)/.exec(line);
    return match ? Number(match[1]!.replace(",", ".")) : null;
  };
  const buffer = number(/\bbuffer\b|tampon/i);
  return {
    weekday: number(/per weekday:|hafta içi[^:]*:/i),
    weekend: number(/per weekend day:|hafta sonu[^:]*:/i),
    bufferPercent: buffer !== null && buffer <= 100 ? buffer : null
  };
}

/** Hours that may be planned on a weekday (1 = Monday) once the buffer is set aside; null when nothing was stated. */
export function plannableHours(capacity: StatedCapacity, day: number): { hours: number; bufferPercent: number; plannable: number } | null {
  const hours = day <= 5 ? capacity.weekday : capacity.weekend;
  if (hours === null) return null;
  const bufferPercent = capacity.bufferPercent ?? 0;
  return { hours, bufferPercent, plannable: Math.round(hours * (100 - bufferPercent)) / 100 };
}
