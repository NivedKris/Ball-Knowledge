import { describe, expect, it } from "vitest";
import { DUEL_SLOTS, DUEL_SPINS, duelRating, duelSpin, duelTurn, duelWinner, shootout, HL_DUEL_MAX_ROUNDS } from "@/modes/duel";
import { ATTR_LABELS, WEIGHTS, bigClubs, cardTier, overall, rollCard, rollTransfer, transferHeadline } from "@/modes/my-card";
import { createRng } from "@/engine/prng";
import type { SamplePlayer } from "@/data/players.sample";

describe("5-a-side duel", () => {
  it("alternates turns, player 1 first, five spins each", () => {
    expect(DUEL_SPINS).toBe(10);
    expect([0, 1, 2, 3].map(duelTurn)).toEqual([0, 1, 0, 1]);
  });

  it("spins are seeded and never repeat a player", () => {
    const used = new Set<string>();
    const a: string[] = [];
    for (let n = 0; n < DUEL_SPINS; n++) {
      const p = duelSpin("s1", n, 0, used);
      expect(used.has(p.id)).toBe(false);
      used.add(p.id);
      a.push(p.id);
    }
    const again = new Set<string>();
    const b = Array.from({ length: DUEL_SPINS }, (_, n) => {
      const p = duelSpin("s1", n, 0, again);
      again.add(p.id);
      return p.id;
    });
    expect(b).toEqual(a);
    expect(duelSpin("s1", 0, 1, new Set()).id).not.toBe(undefined);
  });

  it("a full run with a fixed seed gives a winner by team rating", () => {
    const used = new Set<string>();
    const teams: (SamplePlayer | null)[][] = [DUEL_SLOTS.map(() => null), DUEL_SLOTS.map(() => null)];
    for (let n = 0; n < DUEL_SPINS; n++) {
      const p = duelSpin("fixed", n, 0, used);
      used.add(p.id);
      const t = teams[duelTurn(n)];
      t[t.indexOf(null)] = p;
    }
    const [ra, rb] = teams.map(duelRating);
    const w = duelWinner(teams[0], teams[1]);
    expect(w).toBe(ra === rb ? null : ra > rb ? 0 : 1);
    expect(ra).toBeGreaterThan(0);
  });

  it("a keeper out of goal is punished", () => {
    const used = new Set<string>();
    let gk: SamplePlayer | null = null;
    for (let n = 0; !gk && n < 500; n++) {
      const p = duelSpin("gk", n, 0, used);
      if (p.pos === "GK") gk = p;
    }
    const inGoal = duelRating([null, null, null, null, gk]);
    const upFront = duelRating([gk, null, null, null, null]);
    expect(upFront).toBeLessThan(inGoal - 20);
  });
});

describe("higher or lower duel shootout", () => {
  it("goes on while both score or both miss", () => {
    expect(shootout([true, true, false, false]).over).toBe(false);
  });
  it("ends when one scores and the other misses", () => {
    expect(shootout([true, false])).toEqual({ over: true, winner: 0, scores: [1, 0] });
    expect(shootout([true, true, false, true])).toEqual({ over: true, winner: 1, scores: [1, 2] });
  });
  it("waits for player 2's reply", () => {
    expect(shootout([false]).over).toBe(false);
  });
  it("is a draw at the round cap", () => {
    const r = shootout(Array(HL_DUEL_MAX_ROUNDS).fill(true));
    expect(r).toMatchObject({ over: true, winner: null });
  });
});

describe("your card", () => {
  it("weights add up to 1 for every position", () => {
    for (const w of Object.values(WEIGHTS)) expect(Object.values(w).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
  it("is seeded and consistent", () => {
    const c = rollCard("me");
    expect(rollCard("me")).toEqual(c);
    expect(c.rating).toBe(overall(c.pos, c.attrs));
    expect(Object.values(c.attrs).every((v) => v >= 20 && v <= 99)).toBe(true);
    expect(c.club).toBeTruthy();
    expect(ATTR_LABELS(c.pos)).toHaveLength(6);
  });
  it("ratings spread over the tiers", () => {
    const tiers = new Set(Array.from({ length: 200 }, (_, i) => cardTier(rollCard(`t${i}`).rating).label));
    expect(tiers.size).toBeGreaterThanOrEqual(3);
  });
  it("tiers by rating", () => {
    expect(cardTier(91).label).toBe("ICON");
    expect(cardTier(76).label).toBe("GOLD");
    expect(cardTier(60).label).toBe("BRONZE");
  });
});

describe("transfer window", () => {
  it("buyers are real big clubs", () => {
    expect(bigClubs().length).toBeGreaterThanOrEqual(10);
  });
  it("fees stay in range and are seeded", () => {
    for (let i = 0; i < 100; i++) {
      const t = rollTransfer(`x${i}`);
      expect(t.fee).toBeGreaterThanOrEqual(5);
      expect(t.fee).toBeLessThanOrEqual(225);
      expect(t.years).toBeGreaterThanOrEqual(2);
      expect(bigClubs()).toContain(t.club);
    }
    expect(rollTransfer("same")).toEqual(rollTransfer("same"));
  });
  it("headlines fit the share card", () => {
    for (const fee of [5, 40, 90, 200]) expect(transferHeadline(fee).length).toBeLessThanOrEqual(12);
  });
  it("uses the seeded PRNG", () => {
    expect(createRng("a").next()).toBe(createRng("a").next());
  });
});

import { applyDouble, canDouble, coinFlip } from "@/modes/double";
import type { RunResult } from "@/modes/types";

describe("double or nothing", () => {
  const r: RunResult = { score: 40, suffix: "/50", win: false, headline: "SO CLOSE", subline: "x", cells: ["g"], tierRatio: 0.8 };
  it("heads doubles, tails zeroes", () => {
    expect(applyDouble(r, "heads")).toMatchObject({ score: 80, win: true, headline: "DOUBLED" });
    expect(applyDouble(r, "tails")).toMatchObject({ score: 0, win: false, headline: "NOTHING" });
  });
  it("the coin is seeded and fair-ish", () => {
    expect(coinFlip("abc")).toBe(coinFlip("abc"));
    const heads = Array.from({ length: 1000 }, (_, i) => coinFlip(`s${i}`)).filter((c) => c === "heads").length;
    expect(heads).toBeGreaterThan(430);
    expect(heads).toBeLessThan(570);
  });
  it("only after free-play spin runs that scored", () => {
    expect(canDouble("bdor-100", r, null)).toBe(true);
    expect(canDouble("bdor-100", r, "2026-12-08")).toBe(false);
    expect(canDouble("bdor-100", { ...r, score: 0 }, null)).toBe(false);
    expect(canDouble("chaos-xi", r, null)).toBe(false);
  });
});
