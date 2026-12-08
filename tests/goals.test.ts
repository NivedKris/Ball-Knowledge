import { describe, expect, it } from "vitest";
import { PLAYERS_BY_ID } from "@/data/players.sample";
import { initSlots, reduceSlots } from "@/engine/slots";
import { GOALS_VARIANTS } from "@/modes/goals";

/** Sensible strategy: place by how big the number is relative to the pool. */
function playSensibly(id: string, seed: string): number {
  const cfg = GOALS_VARIANTS[id].cfg;
  const sorted = cfg.pool.map(cfg.stat).sort((a, b) => a - b);
  let s = initSlots(cfg, seed);
  while (s.status === "placing") {
    const g = PLAYERS_BY_ID[s.current!].goals;
    const pct = sorted.findIndex((x) => x >= g) / sorted.length;
    const free = cfg.slots.map((m, i) => ({ m, i })).filter(({ i }) => !s.placements[i]).sort((a, b) => a.m - b.m);
    const pick = free[Math.min(free.length - 1, Math.floor(pct * free.length))];
    s = reduceSlots(cfg, s, { type: "place", slot: pick.i });
  }
  return s.total;
}

describe("goals challenges", () => {
  it("never spins a goalkeeper", () => {
    expect(GOALS_VARIANTS["goals-10k"].cfg.pool.every((p) => p.pos !== "GK")).toBe(true);
  });
  const bands: Record<string, [number, number]> = { "goals-5k": [0.7, 0.9], "goals-10k": [0.3, 0.5], "goals-50k": [0.18, 0.34] };
  for (const [id, [lo, hi]] of Object.entries(bands)) {
    it(`${id}: sensible play hits the target ${lo * 100}–${hi * 100}%`, () => {
      const cfg = GOALS_VARIANTS[id].cfg;
      let hits = 0;
      for (let i = 0; i < 3000; i++) if (playSensibly(id, `${id}-${i}`) >= cfg.target) hits++;
      expect(hits / 3000).toBeGreaterThan(lo);
      expect(hits / 3000).toBeLessThan(hi);
    });
  }
});
