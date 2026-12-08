import { beforeAll, describe, expect, it } from "vitest";
import { fullPool, playerById, pool } from "@/data/db";
import { GRID_GUESSES, LINES, MIN_ANSWERS, cellAnswers, critKey, gridClubs, lineWinner, makeGrid, matches, rarityPoints, teammates } from "@/modes/grid";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

const find = (name: string) => pool().find((p) => p.name === name)!;

describe("grid criteria", () => {
  it("club means anywhere in the career", () => {
    const messi = find("Lionel Messi");
    const barca = messi.career.find((s) => s.to && s.to - s.from > 10)!.club;
    expect(matches(messi, { kind: "club", id: barca })).toBe(true);
    expect(matches(messi, { kind: "nation", code: "ARG" })).toBe(true);
    expect(matches(messi, { kind: "award", award: "bdo" })).toBe(true);
  });
  it("teammates need overlapping years at the same club", () => {
    const messi = find("Lionel Messi");
    const neymar = pool().find((p) => p.name.startsWith("Neymar"))!;
    expect(teammates(messi, neymar)).toBe(true);
    expect(teammates(messi, messi)).toBe(false);
    const pele = pool().find((p) => p.name === "Pelé");
    if (pele) expect(teammates(messi, pele)).toBe(false);
  });
});

describe("grid generator", () => {
  it("every cell of every grid has enough known answers", () => {
    for (let i = 0; i < 25; i++) {
      const g = makeGrid(`seed${i}`);
      expect(new Set([...g.rows, ...g.cols].map(critKey)).size).toBe(6);
      for (const r of g.rows) for (const c of g.cols) expect(cellAnswers(r, c).length).toBeGreaterThanOrEqual(MIN_ANSWERS);
    }
  }, 60_000);
  it("is seeded", () => {
    expect(makeGrid("same")).toEqual(makeGrid("same"));
  });
  it("uses real clubs with crests", () => {
    expect(gridClubs().length).toBeGreaterThanOrEqual(20);
  });
  it("a full run with a fixed seed: the best answer in each cell scores", () => {
    const g = makeGrid("fixed");
    const used = new Set<string>();
    let total = 0;
    for (const r of g.rows)
      for (const c of g.cols) {
        const p = cellAnswers(r, c).find((x) => !used.has(x.id));
        if (!p) continue;
        used.add(p.id);
        total += rarityPoints(p);
      }
    expect(used.size).toBeGreaterThanOrEqual(8);
    expect(total).toBeLessThanOrEqual(GRID_GUESSES * 100);
  });
});

describe("grid scoring", () => {
  it("rarer answers score more", () => {
    expect(rarityPoints({ ...find("Lionel Messi"), fame: 1 })).toBe(20);
    expect(rarityPoints({ ...find("Lionel Messi"), fame: 0 })).toBe(100);
    expect(rarityPoints(find("Lionel Messi"))).toBeLessThan(rarityPoints(fullPool().find((p) => p.fame < 0.3)!));
  });
  it("tic-tac-toe lines", () => {
    expect(LINES).toHaveLength(8);
    expect(lineWinner([0, 0, 0, null, 1, 1, null, null, null])).toBe(0);
    expect(lineWinner([1, 0, null, null, 1, 0, null, null, 1])).toBe(1);
    expect(lineWinner([0, 1, 0, 1, 0, 1, 1, 0, 1])).toBe(null);
  });
  it("player lookup works on the full db", () => {
    expect(playerById(find("Lionel Messi").id)?.name).toBe("Lionel Messi");
  });
});

import { tidyClubName } from "@/data/db";
describe("club names", () => {
  it("drops long legal suffixes only", () => {
    expect(tidyClubName("Real Madrid Club de Fútbol")).toBe("Real Madrid");
    expect(tidyClubName("Chelsea Football Club")).toBe("Chelsea");
    expect(tidyClubName("Club Brugge")).toBe("Club Brugge");
    expect(tidyClubName("AS Monaco")).toBe("AS Monaco");
  });
});

import { BEST_XI_SLOTS, ballonDors, bestXiCrit, bestXiRating, ratingOf } from "@/modes/best-xi";
import { matches as fits } from "@/modes/grid";
import type { Player } from "@/data/db";
describe("world's best xi", () => {
  it("is a 4-3-3 and criteria are seeded", () => {
    expect(BEST_XI_SLOTS).toHaveLength(11);
    expect(bestXiCrit("a", 3, 0)).toEqual(bestXiCrit("a", 3, 0));
  });
  it("every spin has someone who fits", () => {
    for (let r = 0; r < 40; r++) {
      const c = bestXiCrit("cover", r, 0);
      expect(pool().some((p) => fits(p, c))).toBe(true);
    }
  });
  it("a full run with a fixed seed: picking the best fit each round", () => {
    const team: Player[] = [];
    const used = new Set<string>();
    for (let r = 0; r < 11; r++) {
      const c = bestXiCrit("fixed", r, 0);
      const best = pool()
        .filter((p) => !used.has(p.id) && fits(p, c))
        .sort((a, b) => ratingOf(b) - ratingOf(a))[0];
      used.add(best.id);
      team.push(best);
    }
    expect(bestXiRating(team)).toBeGreaterThan(60);
    expect(ballonDors(team)).toBeGreaterThanOrEqual(0);
  });
  it("players without a rating get a fame-based one", () => {
    const p = { ...find("Lionel Messi"), rating: 0, fame: 0.4 };
    expect(ratingOf(p)).toBe(60);
  });
});

describe("reported: Kanté in the grid", () => {
  it("played with Mbappé (France team-mates count)", () => {
    expect(teammates(find("N'Golo Kanté"), find("Kylian Mbappé"))).toBe(true);
  });
  it("fits Chelsea × played with Mbappé and Chelsea × World Cup", () => {
    const kante = find("N'Golo Kanté");
    const mbappe = find("Kylian Mbappé");
    const chelsea = kante.career.find((s) => s.from === 2016)!.club;
    expect(matches(kante, { kind: "club", id: chelsea })).toBe(true);
    expect(matches(kante, { kind: "mate", id: mbappe.id })).toBe(true);
    expect(matches(kante, { kind: "award", award: "wc" })).toBe(true);
  });
  it("World Cup winners beyond the hand-checked set", () => {
    expect(find("Olivier Giroud").wc).toBeGreaterThan(0);
    expect(find("Hugo Lloris").wc).toBeGreaterThan(0);
    expect(find("Harry Kane").wc).toBe(0);
  });
  it("different eras of the same country are not team-mates", () => {
    const zidane = find("Zinedine Zidane");
    expect(teammates(zidane, find("Kylian Mbappé"))).toBe(false);
  });
});

import { isFamous, setFamousOnly } from "@/data/db";
describe("famous players only", () => {
  it("is on by default and leaves out obscure players", () => {
    expect(pool().length).toBeLessThan(1000);
    expect(pool().length).toBeGreaterThan(400);
    expect(pool().every(isFamous)).toBe(true);
    expect(pool().some((p) => p.name === "Lionel Messi")).toBe(true);
    expect(pool().some((p) => p.name === "Yusuke Minagawa")).toBe(false);
    expect(pool().filter((p) => p.nation === "JPN").length).toBeLessThan(40);
  });
  it("can be switched off for deep cuts", () => {
    setFamousOnly(false);
    expect(pool().length).toBe(fullPool().length);
    setFamousOnly(true);
  });
  it("leaves out women's players everywhere", () => {
    for (const n of ["Alexia Putellas", "Sam Kerr", "Lucy Bronze", "Megan Rapinoe"]) expect(fullPool().some((p) => p.name === n)).toBe(false);
  });
});

import { shortName } from "@/data/players.sample";
describe("names", () => {
  it("full names, with the Brazilian Ronaldo told apart", () => {
    expect(shortName(find("Cristiano Ronaldo"))).toBe("CRISTIANO RONALDO");
    const r9 = fullPool().find((p) => p.name === "Ronaldo" && p.born === 1976);
    if (r9) expect(shortName(r9)).toBe("RONALDO NAZÁRIO");
  });
  it("famous pool keeps out non-footballers who once played", () => {
    expect(pool().some((p) => p.name === "Jo Nesbø")).toBe(false);
  });
});
