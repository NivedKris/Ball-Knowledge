/**
 * Seeded randomness. Every random draw in game logic goes through an Rng.
 * Never call Math.random() in src/engine or src/modes.
 */

/** xmur3-style 32-bit string hash. Stable across platforms. */
export function hashString(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

/** mulberry32: small, fast, good enough for games. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rng = {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  /** k distinct items, uniform. */
  sample<T>(items: readonly T[], k: number): T[];
  /** k distinct items, each draw weighted by weight(item). */
  weightedSample<T>(items: readonly T[], k: number, weight: (item: T) => number): T[];
  /** One item, weighted. */
  weightedPick<T>(items: readonly T[], weight: (item: T) => number): T;
};

export function createRng(seed: string | number): Rng {
  const next = mulberry32(typeof seed === "number" ? seed : hashString(seed));

  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));

  const shuffle = <T,>(items: readonly T[]): T[] => {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const weightedPick = <T,>(items: readonly T[], weight: (item: T) => number): T => {
    if (items.length === 0) throw new Error("weightedPick: empty list");
    const total = items.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
    if (total <= 0) return items[Math.floor(next() * items.length)];
    let r = next() * total;
    for (const item of items) {
      r -= Math.max(0, weight(item));
      if (r < 0) return item;
    }
    return items[items.length - 1];
  };

  return {
    next,
    int,
    pick: (items) => {
      if (items.length === 0) throw new Error("pick: empty list");
      return items[Math.floor(next() * items.length)];
    },
    shuffle,
    sample: (items, k) => shuffle(items).slice(0, Math.min(k, items.length)),
    weightedPick,
    weightedSample: (items, k, weight) => {
      const pool = items.slice();
      const out: (typeof items)[number][] = [];
      while (out.length < k && pool.length > 0) {
        const chosen = weightedPick(pool, weight);
        out.push(chosen);
        pool.splice(pool.indexOf(chosen), 1);
      }
      return out;
    },
  };
}
