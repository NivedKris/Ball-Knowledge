import { beforeAll, describe, expect, it } from "vitest";
import { GOALS_TARGET, bkTier, bracketField, goalOptions, keeperOptions, kick, opponent, pull, rarityOf, sbsPoints, sbsRound, shootoutScore, takerOptions, tierPlayers, tierPoints, theirShot } from "@/modes/fun-more";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("penalty shootout", () => {
  it("score rules: early finish, sudden death", () => {
    expect(shootoutScore([true, false, true, false, true, false]).over).toBe(true); // 3–0 with 2 each left
    expect(shootoutScore([true, true, true, true, true, true, true, true, true, true]).over).toBe(false);
    expect(shootoutScore([...Array(10).fill(true), true, false])).toMatchObject({ over: true, won: true });
    expect(shootoutScore([false, true, false, true, false, true])).toMatchObject({ over: true, won: false });
  });
  it("kicks are seeded; the keeper must guess right to save", () => {
    const [s] = takerOptions("p", 0, new Set());
    const [k] = keeperOptions("p");
    for (let n = 0; n < 40; n++) {
      const r = kick("p", n, "L", s, k);
      expect(kick("p", n, "L", s, k)).toEqual(r);
      if (r.goal) expect(r.dive === "L" || !r.missed).toBe(true);
      if (r.dive !== "L" && !r.missed) expect(r.goal).toBe(true);
    }
    expect(["L", "C", "R"]).toContain(theirShot("p", 1));
  });
  it("a full run with a fixed seed: opponent has five takers and a keeper", () => {
    const o = opponent("fixed");
    expect(o.takers).toHaveLength(5);
    expect(o.keeper.pos).toBe("GK");
    const kicks: boolean[] = [];
    for (let n = 0; n < 30 && !shootoutScore(kicks).over; n++) {
      const you = n % 2 === 0;
      kicks.push(kick("fixed", n, "R", you ? takerOptions("fixed", n, new Set())[0] : o.takers[Math.floor(n / 2) % 5], you ? o.keeper : keeperOptions("fixed")[0], you ? undefined : "L").goal);
    }
    expect(shootoutScore(kicks).over).toBe(true);
  });
});

describe("pack opening", () => {
  it("rarity by rating, seeded pulls, no duplicates", () => {
    expect(rarityOf(90, false)).toBe("rare");
    expect(rarityOf(70, false)).toBe("silver");
    expect(rarityOf(95, true)).toBe("icon");
    const used = new Set<string>();
    for (let n = 0; n < 11; n++) {
      const p = pull("pk", n, used);
      expect(used.has(p.player.id)).toBe(false);
      used.add(p.player.id);
    }
    expect(pull("pk", 3, new Set())).toEqual(pull("pk", 3, new Set()));
  });
});

describe("goals to 2000", () => {
  it("three verified scorers each pick", () => {
    const o = goalOptions("g", 0, new Set());
    expect(o).toHaveLength(3);
    expect(o.every((p) => p.goalsKnown && p.goals > 0)).toBe(true);
    expect(GOALS_TARGET).toBe(2000);
  });
});

describe("bracket, tiers, start-bench-sell", () => {
  it("16 distinct legends", () => {
    expect(new Set(bracketField("b").map((p) => p.id)).size).toBe(16);
  });
  it("tier scoring", () => {
    expect(bkTier(93)).toBe("S");
    expect(bkTier(70)).toBe("D");
    expect(tierPoints("S", "S")).toBe(10);
    expect(tierPoints("A", "S")).toBe(5);
    expect(tierPoints("D", "S")).toBe(0);
    expect(tierPlayers("t")).toHaveLength(10);
  });
  it("start the best, sell the worst", () => {
    const r = sbsRound("s", 0);
    const sorted = [...r].sort((a, b) => b.rating - a.rating);
    expect(sbsPoints(r, { [sorted[0].id]: "start", [sorted[1].id]: "bench", [sorted[2].id]: "sell" })).toBeGreaterThanOrEqual(1);
  });
});
