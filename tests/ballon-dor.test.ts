import { describe, expect, it } from "vitest";
import { PLAYERS_BY_ID } from "@/data/players.sample";
import { initSlots, optimalPlacement, reduceSlots, replaySlots, slotVerdicts, type SlotsAction, type SlotsState } from "@/engine/slots";
import { BALLON_DOR_VARIANTS } from "@/modes/ballon-dor";

const v100 = BALLON_DOR_VARIANTS["bdor-100"].cfg;

/** A sensible human: big names (3+) in the biggest free slot, 2s in the middle, 1s in the smallest. */
function playSensibly(cfg: typeof v100, seed: string) {
  let s = initSlots(cfg, seed);
  const actions: SlotsAction[] = [];
  while (s.status === "placing") {
    const stat = PLAYERS_BY_ID[s.current!].bdo;
    const free = cfg.slots.map((m, i) => ({ m, i })).filter(({ i }) => !s.placements[i]).sort((a, b) => a.m - b.m);
    const pick = stat >= 3 ? free[free.length - 1] : stat === 2 ? free[Math.floor(free.length / 2)] : free[0];
    const a: SlotsAction = { type: "place", slot: pick.i };
    actions.push(a);
    s = reduceSlots(cfg, s, a);
  }
  return { state: s, actions };
}

describe("ballon d'or slots", () => {
  it("only spins winners", () => {
    const { state } = playSensibly(v100, "winners");
    expect(state.history).toHaveLength(v100.slots.length);
    expect(state.history.every((p) => p.stat >= 1)).toBe(true);
  });

  it("lets the same winner come up more than once (the trend's rule)", () => {
    let repeated = false;
    for (let i = 0; i < 200 && !repeated; i++) {
      const { state } = playSensibly(v100, `rep-${i}`);
      repeated = new Set(state.seen).size < state.seen.length;
    }
    expect(repeated).toBe(true);
  });

  it("judges slots that share a multiplier as a group", () => {
    const cfg = { ...v100, slots: [1, 1, 5], pool: v100.pool };
    let s = initSlots(cfg, "group");
    // Force draws: 1-time winner, 1-time winner, Messi.
    s = { ...s, current: "owen" };
    s = reduceSlots(cfg, s, { type: "place", slot: 1 });
    s = { ...s, current: "messi" };
    s = reduceSlots(cfg, s, { type: "place", slot: 2 });
    s = { ...s, current: "kaka" };
    s = reduceSlots(cfg, s, { type: "place", slot: 0 });
    expect(slotVerdicts(s, cfg.slots)).toEqual([true, true, true]);
  });

  it("scores wins × slot and fills every slot once", () => {
    const { state } = playSensibly(v100, "score");
    expect(state.placements.every(Boolean)).toBe(true);
    expect(state.total).toBe(state.history.reduce((t, p) => t + p.stat * p.multiplier, 0));
  });

  it("rejects placing into a filled slot", () => {
    const s1 = reduceSlots(v100, initSlots(v100, "x"), { type: "place", slot: 0 });
    expect(reduceSlots(v100, s1, { type: "place", slot: 0 })).toBe(s1);
  });

  it("replays exactly from seed + actions", () => {
    const { state, actions } = playSensibly(v100, "replay");
    expect(replaySlots(v100, "replay", actions)).toEqual(state);
  });

  it("optimal placement is never below the actual score", () => {
    for (let i = 0; i < 200; i++) {
      const { state } = playSensibly(v100, `opt-${i}`);
      expect(optimalPlacement(state, v100.slots).score).toBeGreaterThanOrEqual(state.total);
    }
  });

  it("Messi in the ×50 slot is 400", () => {
    const s: SlotsState = { ...initSlots(v100, "messi"), current: "messi" };
    const tenSlot = BALLON_DOR_VARIANTS["bdor-1000"].cfg;
    const s2: SlotsState = { ...initSlots(tenSlot, "messi"), current: "messi" };
    const out = reduceSlots(tenSlot, s2, { type: "place", slot: tenSlot.slots.indexOf(50) });
    expect(out.placements[tenSlot.slots.indexOf(50)]?.points).toBe(400);
    expect(s.current).toBe("messi");
  });

  // Keeps the difficulty labels on the intro screens honest.
  const bands: Record<string, [number, number]> = {
    "bdor-50": [0.33, 0.5],
    "bdor-100": [0.26, 0.4],
    "bdor-500": [0.2, 0.34],
    "bdor-1000": [0.002, 0.03],
  };
  for (const [id, [lo, hi]] of Object.entries(bands)) {
    it(`${id}: sensible play hits the target ${lo * 100}–${hi * 100}% of the time`, () => {
      const cfg = BALLON_DOR_VARIANTS[id].cfg;
      const runs = 4000;
      let hits = 0;
      for (let i = 0; i < runs; i++) if (playSensibly(cfg, `${id}-${i}`).state.total >= cfg.target) hits++;
      const rate = hits / runs;
      console.log(`${id}: ${(rate * 100).toFixed(1)}%`);
      expect(rate).toBeGreaterThan(lo);
      expect(rate).toBeLessThan(hi);
    });
  }
});
