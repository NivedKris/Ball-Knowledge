import { describe, expect, it } from "vitest";
import { createRng, hashString } from "@/engine/prng";
import { dailyNumber, dailySeed, msUntilNextDaily, utcDateKey } from "@/engine/seed";

describe("prng", () => {
  it("is deterministic for the same seed", () => {
    const a = createRng("abc123");
    const b = createRng("abc123");
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });
  it("differs across seeds", () => {
    expect(createRng("a").next()).not.toEqual(createRng("b").next());
  });
  it("hashString is stable", () => {
    expect(hashString("ball knowledge")).toBe(hashString("ball knowledge"));
  });
  it("int stays in range and covers it", () => {
    const rng = createRng(1);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const n = rng.int(1, 6);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
      seen.add(n);
    }
    expect(seen.size).toBe(6);
  });
  it("weightedSample returns distinct items", () => {
    const rng = createRng("w");
    const items = ["a", "b", "c", "d", "e"];
    const out = rng.weightedSample(items, 5, () => 1);
    expect(new Set(out).size).toBe(5);
  });
});

describe("seed", () => {
  it("uses the UTC date", () => {
    expect(utcDateKey(Date.UTC(2026, 11, 7, 23, 59))).toBe("2026-12-07");
    expect(utcDateKey(Date.UTC(2026, 11, 8, 0, 0))).toBe("2026-12-08");
  });
  it("numbers dailies from launch", () => {
    expect(dailyNumber("2026-12-07")).toBe(1);
    expect(dailyNumber("2026-12-17")).toBe(11);
  });
  it("daily seed is per mode", () => {
    expect(dailySeed("2026-12-07", "a")).not.toBe(dailySeed("2026-12-07", "b"));
  });
  it("counts down to midnight UTC", () => {
    expect(msUntilNextDaily(Date.UTC(2026, 11, 7, 23, 0))).toBe(3_600_000);
  });
});
