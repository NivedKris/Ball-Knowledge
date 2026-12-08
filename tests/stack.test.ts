import { describe, expect, it } from "vitest";
import { SAMPLE_PLAYERS, type SamplePlayer } from "@/data/players.sample";
import { initStack, reduceStack, replayStack, type StackAction, type StackConfig } from "@/engine/stack";

// Pick-one-of-three loop (used by goals-target and friends).
const cfg: StackConfig<SamplePlayer> = {
  id: "stack-test",
  rounds: 5,
  target: 100,
  offerSize: 3,
  bust: true,
  multipliers: [{ value: 10, weight: 1 }],
  pool: SAMPLE_PLAYERS,
  key: (p) => p.id,
  stat: (p) => p.bdo,
  weight: () => 1,
};

describe("stack engine", () => {
  it("replays exactly from seed + actions", () => {
    const actions: StackAction[] = [];
    let s = initStack(cfg, "seed");
    while (s.status !== "done") {
      for (const a of [{ type: "pick", index: 0 }, { type: "next" }] as StackAction[]) {
        s = reduceStack(cfg, s, a);
        actions.push(a);
        if (s.status === "done") break;
      }
    }
    expect(replayStack(cfg, "seed", actions)).toEqual(s);
  });

  it("never offers the same player twice", () => {
    let s = initStack(cfg, "fresh");
    while (s.status !== "done") {
      s = reduceStack(cfg, s, { type: "pick", index: 0 });
      s = reduceStack(cfg, s, { type: "next" });
    }
    expect(new Set(s.seen).size).toBe(s.seen.length);
  });

  it("busts when the total goes over the target", () => {
    const s0 = { ...initStack(cfg, "bust"), total: 95 };
    const s1 = reduceStack(cfg, s0, { type: "pick", index: s0.offer.findIndex((id) => SAMPLE_PLAYERS.find((p) => p.id === id)!.bdo > 0) });
    if (s1.total > 100) expect(s1.busted).toBe(true);
  });
});
