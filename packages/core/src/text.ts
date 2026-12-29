/** Fold case and accents for matching, so "istanbul" finds "İstanbul" and "calisma" finds "Çalışma". */
export function fold(value: string): string {
  return value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ı/g, "i");
}
