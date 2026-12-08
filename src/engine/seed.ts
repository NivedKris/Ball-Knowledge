import { LAUNCH_DATE } from "@/config";

const DAY_MS = 86_400_000;

/** UTC calendar date as YYYY-MM-DD. The daily resets at 00:00 UTC. */
export function utcDateKey(at: Date | number): string {
  return new Date(at).toISOString().slice(0, 10);
}

/** Daily #N, counting LAUNCH_DATE as #1. */
export function dailyNumber(dateKey: string): number {
  const days = Math.round((Date.parse(dateKey) - Date.parse(LAUNCH_DATE)) / DAY_MS);
  return days + 1;
}

/** Seed for a mode's daily run. Same for everyone on the same UTC day. */
export function dailySeed(dateKey: string, modeId: string): string {
  return `d:${dateKey}:${modeId}`;
}

/** Milliseconds until the next 00:00 UTC. */
export function msUntilNextDaily(now: number): number {
  const next = Math.floor(now / DAY_MS) * DAY_MS + DAY_MS;
  return next - now;
}

const SEED_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * A short, readable free-play seed (no 0/o/1/l/i). Seed *generation* is the one
 * place we use the platform RNG; everything after is deterministic from it.
 */
export function newFreePlaySeed(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => SEED_ALPHABET[b % SEED_ALPHABET.length]).join("");
}

export function isValidSeed(seed: string | null | undefined): seed is string {
  return !!seed && /^[a-z0-9]{3,16}$/i.test(seed);
}
