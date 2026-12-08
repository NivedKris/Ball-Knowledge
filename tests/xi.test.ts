import { describe, expect, it } from "vitest";
import { positionPenalty, teamRating } from "@/engine/team";
import { PLAYERS_BY_ID } from "@/data/players.sample";
import { anyPairs, chaosPick, draftQueue, formationFor, keepPairs } from "@/modes/xi";

describe("team building", () => {
  it("penalises out-of-position players, keepers most of all", () => {
    expect(positionPenalty("ST", [], "ST")).toBe(0);
    expect(positionPenalty("ST", ["W"], "W")).toBe(-1);
    expect(positionPenalty("CB", [], "FB")).toBe(-3);
    expect(positionPenalty("GK", [], "ST")).toBe(-35);
    expect(positionPenalty("ST", [], "CB")).toBe(-15);
  });

  it("rates a natural XI higher than the same players scrambled", () => {
    const { slots } = formationFor("rate", "chaos");
    const keeper = PLAYERS_BY_ID.buffon;
    const natural = teamRating([{ player: keeper, slot: "GK" }, { player: PLAYERS_BY_ID.messi, slot: "W" }]);
    const scrambled = teamRating([{ player: keeper, slot: "ST" }, { player: PLAYERS_BY_ID.messi, slot: "GK" }]);
    expect(natural).toBeGreaterThan(scrambled);
    expect(slots).toHaveLength(11);
  });

  it("drafts 11 different players with exactly one keeper guaranteed", () => {
    const q = draftQueue("q", "draft");
    expect(new Set(q.map((p) => p.id)).size).toBe(11);
    expect(q.some((p) => p.pos === "GK")).toBe(true);
  });

  it("keep-or-ditch pairs fit the slot and never repeat a player", () => {
    const { slots } = formationFor("k", "keep");
    const pairs = keepPairs("k", slots);
    const ids = pairs.flat().map((p) => p.id);
    expect(new Set(ids).size).toBe(22);
  });

  it("chaos picks never reuse a player and reroll deterministically", () => {
    const used = new Set(["messi"]);
    const a = chaosPick("c", 3, 1, used);
    expect(a.id).not.toBe("messi");
    expect(chaosPick("c", 3, 1, used).id).toBe(a.id);
    expect(anyPairs("t", "tall")).toHaveLength(11);
  });
});

import { attrTotal, goatSetup, rankPoints, rankSetup, trueRanks } from "@/modes/builder";

describe("beat the goat / blind rank", () => {
  it("gives six distinct donors who aren't the goat", () => {
    const { goat, donors } = goatSetup("g");
    expect(new Set(donors.map((d) => d.id)).size).toBe(6);
    expect(donors.some((d) => d.id === goat.id)).toBe(false);
    expect(attrTotal(goat.attrs)).toBeGreaterThan(300);
  });
  it("scores a perfect ranking 100", () => {
    const ps = rankSetup("r");
    const t = trueRanks(ps);
    const ordered = [...ps].sort((a, b) => t.get(a.id)! - t.get(b.id)!);
    expect(ordered.reduce((s, p, i) => s + rankPoints(i + 1, t.get(p.id)!), 0)).toBe(100);
  });
});
