import { createHash, timingSafeEqual } from "node:crypto";

const LIMIT = 5;
const LOCK_MS = 15 * 60 * 1000;

/** Compare secrets in constant time, whatever their lengths. */
export function secretMatches(provided: string, expected: string): boolean {
  return timingSafeEqual(createHash("sha256").update(provided).digest(), createHash("sha256").update(expected).digest());
}

/** Locks an address out for 15 minutes after five wrong secrets. The consent page and the web sign-in share one. */
export class AttemptGuard {
  private readonly failures = new Map<string, { count: number; at: number; lockedUntil: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  locked(address: string): boolean {
    return (this.failures.get(address)?.lockedUntil ?? 0) > this.now();
  }

  failed(address: string): void {
    const now = this.now();
    for (const [key, entry] of this.failures) if (entry.at + LOCK_MS < now) this.failures.delete(key);
    const count = (this.failures.get(address)?.count ?? 0) + 1;
    this.failures.set(address, { count, at: now, lockedUntil: count >= LIMIT ? now + LOCK_MS : 0 });
  }

  succeeded(address: string): void { this.failures.delete(address); }
}
