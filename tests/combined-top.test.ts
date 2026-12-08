import { beforeAll, describe, expect, it } from "vitest";
import { clubLabel, fullPool } from "@/data/db";
import { positionPenalty } from "@/engine/team";
import { COMBINED_SLOTS, combinedPair, playedFor, slotChoices } from "@/modes/combined";
import { buildList, topList } from "@/modes/top-list";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("combined xi", () => {
  it("two different clubs, seeded", () => {
    const [a, b] = combinedPair("s", 0);
    expect(a).not.toBe(b);
    expect(combinedPair("s", 0)).toEqual([a, b]);
  });
  it("a full run with a fixed seed: every slot has choices from the two clubs", () => {
    const [a, b] = combinedPair("fixed", 0);
    const used = new Set<string>();
    for (const slot of COMBINED_SLOTS) {
      const options = slotChoices(a, b, slot, used);
      expect(options.length).toBeGreaterThanOrEqual(2);
      for (const p of options) {
        expect(playedFor(p, a) || playedFor(p, b)).toBe(true);
        expect(positionPenalty(p.pos, p.alt, slot.pos)).toBeGreaterThanOrEqual(-1);
      }
      used.add(options[0].id);
    }
    expect(used.size).toBe(11);
  });
});

describe("top lists", () => {
  it("Man Utd league goals: Charlton and Rooney at the top", () => {
    const mu = buildList("club-goals", "Q18656", 5);
    expect(clubLabel("Q18656")).toMatch(/Manchester United/);
    expect(mu.entries.slice(0, 2).map((e) => e.player.name)).toEqual(["Bobby Charlton", "Wayne Rooney"]);
  });
  it("Argentina: Messi tops caps and goals", () => {
    expect(buildList("caps", "ARG", 10).entries[0].player.name).toBe("Lionel Messi");
    expect(buildList("intl-goals", "ARG", 10).entries[0].player.name).toBe("Lionel Messi");
  });
  it("lists are full, sorted and seeded", () => {
    for (let i = 0; i < 20; i++) {
      const l = topList(`t${i}`, 10);
      expect(l.entries).toHaveLength(10);
      for (let j = 1; j < 10; j++) expect(l.entries[j - 1].value).toBeGreaterThanOrEqual(l.entries[j].value);
      expect(l.title.length).toBeGreaterThan(5);
    }
    expect(topList("same", 5)).toEqual(topList("same", 5));
  });
  it("no split UK codes in country lists", () => {
    for (let i = 0; i < 30; i++) expect(["GBR", "ENG"]).not.toContain(topList(`u${i}`, 10).subject);
    expect(fullPool().length).toBeGreaterThan(1000);
  });
});
