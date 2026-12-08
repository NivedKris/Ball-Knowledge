import { describe, expect, it } from "vitest";
import { PLAYERS_BY_ID } from "@/data/players.sample";
import { initSlots, reduceSlots } from "@/engine/slots";
import { STAT_SLOT_VARIANTS } from "@/modes/stat-slots";

function playSensibly(id: string, seed: string): number {
  const { cfg } = STAT_SLOT_VARIANTS[id];
  const sorted = cfg.pool.map(cfg.stat).sort((a, b) => a - b);
  let s = initSlots(cfg, seed);
  while (s.status === "placing") {
    const v = cfg.stat(PLAYERS_BY_ID[s.current!]);
    const pct = sorted.findIndex((x) => x >= v) / sorted.length;
    const free = cfg.slots.map((m, i) => ({ m, i })).filter(({ i }) => !s.placements[i]).sort((a, b) => a.m - b.m);
    s = reduceSlots(cfg, s, { type: "place", slot: free[Math.min(free.length - 1, Math.floor(pct * free.length))].i });
  }
  return s.total;
}

describe("stat slot challenges", () => {
  const bands: Record<string, [number, number]> = {
    "trophies-200": [0.7, 0.93], "trophies-250": [0.3, 0.56], "trophies-300": [0.02, 0.14],
    "ucl-50": [0.7, 0.93], "ucl-70": [0.28, 0.52], "ucl-85": [0.05, 0.2],
    "caps-2500": [0.75, 0.97], "caps-3000": [0.28, 0.54], "caps-3300": [0.06, 0.24],
  };
  for (const [id, [lo, hi]] of Object.entries(bands)) {
    it(`${id}: sensible play hits ${lo * 100}–${hi * 100}%`, () => {
      const { cfg } = STAT_SLOT_VARIANTS[id];
      let hits = 0;
      for (let i = 0; i < 3000; i++) if (playSensibly(id, `${id}-${i}`) >= cfg.target) hits++;
      expect(hits / 3000).toBeGreaterThan(lo);
      expect(hits / 3000).toBeLessThan(hi);
    });
  }
});

import { initSlots as _init, mysterySlot as _mystery, reduceSlots as _reduce, replaySlots as _replay } from "@/engine/slots";
describe("slot modifiers", () => {
  const cfg = { id: "m", target: 10, slots: [1, 1, 2, 3], repeats: true, pool: ["a", "b", "c", "d", "e", "f", "g"], key: (e: string) => e, stat: () => 1, weight: () => 1 };
  it("one reroll swaps the current draw, then none left; replays the same", () => {
    const s0 = _init(cfg, "seed");
    const s1 = _reduce(cfg, s0, { type: "reroll" });
    expect(s1.rerolls).toBe(0);
    expect(s1.spin).toBe(0);
    expect(_reduce(cfg, s1, { type: "reroll" })).toBe(s1);
    const actions = [{ type: "reroll" } as const, { type: "place", slot: 0 } as const];
    expect(_replay(cfg, "seed", actions)).toEqual(actions.reduce((s, a) => _reduce(cfg, s, a), _init(cfg, "seed")));
  });
  it("the mystery slot is never the biggest multiplier", () => {
    for (let i = 0; i < 20; i++) expect(cfg.slots[_mystery(cfg, `s${i}`)]).toBeLessThan(3);
  });
});
