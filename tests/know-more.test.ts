import { beforeAll, describe, expect, it } from "vitest";
import { matches } from "@/modes/grid";
import { bothAnswers, bothRound, connectionsPuzzle, markGuess, name5Round, surnameOf, timelinePoints, timelineRound, wordleTarget } from "@/modes/know-more";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("played for both", () => {
  it("every round has answers, seeded", () => {
    for (let n = 0; n < 10; n++) {
      const [a, b] = bothRound("s", n);
      expect(bothAnswers(a, b).length).toBeGreaterThanOrEqual(3);
    }
    expect(bothRound("x", 2)).toEqual(bothRound("x", 2));
  });
});

describe("football wordle", () => {
  it("marks like wordle, repeats included", () => {
    expect(markGuess("MESSI", "MESSI")).toEqual(["hit", "hit", "hit", "hit", "hit"]);
    expect(markGuess("SSXXX", "MESSI")).toEqual(["near", "near", "miss", "miss", "miss"]);
    expect(markGuess("KAKAA", "KANTE")).toEqual(["hit", "hit", "miss", "miss", "miss"]);
  });
  it("targets are clean surnames of famous players", () => {
    for (let i = 0; i < 20; i++) expect(surnameOf(wordleTarget(`w${i}`))).toMatch(/^[A-Z]{4,7}$/);
  });
});

describe("connections", () => {
  it("four groups of four, each player fits only his group", () => {
    for (let i = 0; i < 8; i++) {
      const g = connectionsPuzzle(`c${i}`);
      expect(g).toHaveLength(4);
      const all = g.flatMap((x) => x.players);
      expect(new Set(all.map((p) => p.id)).size).toBe(16);
      for (const grp of g) for (const p of grp.players) expect(g.filter((x) => matches(p, x.crit)).map((x) => x.crit)).toEqual([grp.crit]);
    }
  });
});

import { clubInfo } from "@/data/db";
import { gridClubs } from "@/modes/grid";
describe("real clubs only", () => {
  it("no national, youth or reserve teams in club lists or timelines", () => {
    const bad = /national|under-?\d+|\sII$|reserve/i;
    for (const id of gridClubs()) expect(clubInfo(id)!.national || bad.test(clubInfo(id)!.name)).toBe(false);
    for (let i = 0; i < 15; i++) for (const c of timelineRound("r", i).clubs) expect(bad.test(clubInfo(c.club)?.name ?? "")).toBe(false);
  });
});

describe("timeline", () => {
  it("clubs in true order, scoring per place", () => {
    const r = timelineRound("t", 0);
    expect(r.clubs.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < r.clubs.length; i++) expect(r.clubs[i].from).toBeGreaterThanOrEqual(r.clubs[i - 1].from);
    const truth = r.clubs.map((c) => c.club);
    expect(timelinePoints(truth, truth)).toBe(truth.length);
    expect(timelinePoints([...truth].reverse(), truth)).toBeLessThan(truth.length);
  });
});

describe("name 5", () => {
  it("seeded club or country", () => {
    expect(name5Round("n")).toEqual(name5Round("n"));
    expect(["club", "nation"]).toContain(name5Round("n").kind);
  });
});
