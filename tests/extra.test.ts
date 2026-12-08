import { beforeAll, describe, expect, it } from "vitest";
import { bestXiCrit, isRetired } from "@/modes/best-xi";
import { matches, surnameInitial } from "@/modes/grid";
import { EMOJI_CLUES, LEGEND_NAMES, LEGEND_QUIZ, KING_PICKS, emojiRounds, findByName, kingOptions, kingSetup, legendFromAnswers, playSeason, ratherRounds, seasonOptions, SEASON_SLOTS } from "@/modes/extra";
import { pool } from "@/data/db";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("era / letter / retired XIs", () => {
  it("spins the right kind, and every spin has famous answers", () => {
    for (const only of ["era", "letter"] as const)
      for (let r = 0; r < 11; r++) {
        const c = bestXiCrit("x", r, 0, only);
        expect(c.kind).toBe(only);
        expect(pool().filter((p) => matches(p, c)).length).toBeGreaterThan(5);
      }
  });
  it("surname initials and retirement", () => {
    expect(surnameInitial(findByName("Mesut Özil") ?? findByName("Lionel Messi")!)).toMatch(/^[A-Z]$/);
    expect(isRetired(findByName("Zinedine Zidane")!)).toBe(true);
  });
});

describe("stat king", () => {
  it("seeded stat and a reachable target", () => {
    const s = kingSetup("k");
    expect(s.target).toBeGreaterThan(0);
    expect(kingOptions("k", 0, s.stat, new Set())).toHaveLength(3);
    expect(KING_PICKS).toBe(6);
  });
});

describe("season sim", () => {
  it("a full season with a fixed seed: 38 games, 20 teams", () => {
    const used = new Set<string>();
    const xi = SEASON_SLOTS.map((_, i) => {
      const p = seasonOptions("fixed", i, used)[0];
      used.add(p.id);
      return p;
    });
    const { table, results } = playSeason("fixed", xi);
    expect(results).toHaveLength(38);
    expect(table).toHaveLength(20);
    expect(table.find((t) => t.club === null)!.p).toBe(38);
  }, 60_000);
});

describe("quiz, would-you-rather, emoji", () => {
  it("every quiz path gives a legend that exists", () => {
    for (let i = 0; i < 4; i++) {
      const k = legendFromAnswers(LEGEND_QUIZ.map(() => i));
      expect(LEGEND_NAMES[k]).toBeTruthy();
      expect(findByName(LEGEND_NAMES[k].name)).toBeTruthy();
    }
  });
  it("would you rather is seeded", () => {
    expect(ratherRounds("r")).toEqual(ratherRounds("r"));
  });
  it("emoji answers are real players", () => {
    const missing = EMOJI_CLUES.filter(([, n]) => !findByName(n)).map(([, n]) => n);
    expect(missing.length).toBeLessThanOrEqual(3);
    expect(emojiRounds("e").length).toBe(6);
  });
});
