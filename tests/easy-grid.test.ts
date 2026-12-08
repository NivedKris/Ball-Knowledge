import { beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/data/db";
import { famousAnswers, makeGrid, matches } from "@/modes/grid";
import { cellChoices, fitsCell, oddRound, spinQueue } from "@/modes/easy-grid";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("easy grid", () => {
  it("only clubs and countries, every cell has famous answers", () => {
    for (let i = 0; i < 15; i++) {
      const g = makeGrid(`e${i}`, true);
      expect([...g.rows, ...g.cols].every((c) => c.kind === "club" || c.kind === "nation")).toBe(true);
      for (const r of g.rows) for (const c of g.cols) expect(famousAnswers(r, c).length).toBeGreaterThanOrEqual(3);
    }
  });
  it("four choices, exactly one fits", () => {
    const g = makeGrid("fixed", true);
    for (let cell = 0; cell < 9; cell++) {
      const { options, answer } = cellChoices("fixed", g, cell);
      expect(options).toHaveLength(4);
      expect(new Set(options.map((o) => o.id)).size).toBe(4);
      expect(options.filter((o) => fitsCell(o, g, cell)).map((o) => o.id)).toEqual([answer]);
    }
  });
});

describe("spin grid", () => {
  it("a full run with a fixed seed: a perfect board exists", () => {
    const g = makeGrid("fixed", true);
    const q = spinQueue("fixed", g);
    expect(q.length).toBe(12);
    // Greedy placement in queue order finds a home for at least 9.
    const filled: boolean[] = Array(9).fill(false);
    const tryPlace = (i: number, cellsLeft: boolean[]): boolean => {
      if (i === q.length) return cellsLeft.every(Boolean);
      for (let c = 0; c < 9; c++)
        if (!cellsLeft[c] && fitsCell(q[i], g, c)) {
          cellsLeft[c] = true;
          if (tryPlace(i + 1, cellsLeft)) return true;
          cellsLeft[c] = false;
        }
      return tryPlace(i + 1, cellsLeft);
    };
    expect(tryPlace(0, filled)).toBe(true);
  });
});

describe("odd one out", () => {
  it("three share the link, one doesn't", () => {
    for (let n = 0; n < 20; n++) {
      const r = oddRound("odd", n);
      expect(r.players).toHaveLength(4);
      const inside = r.players.filter((p) => matches(p, r.crit));
      expect(inside).toHaveLength(3);
      expect(r.players.find((p) => !matches(p, r.crit))!.id).toBe(r.odd);
      expect(r.players.every((p) => pool().includes(p))).toBe(true);
    }
  });
  it("is seeded", () => {
    expect(oddRound("s", 3)).toEqual(oddRound("s", 3));
  });
});
