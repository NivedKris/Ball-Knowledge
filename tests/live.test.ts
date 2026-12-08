import { describe, expect, it } from "vitest";
import { classicSeason, dateKey, gridRows, nameMatches, predictionPoints, tablePoints } from "@/modes/live";

describe("live modes", () => {
  it("prediction points: 3 exact, 1 result, 0 wrong", () => {
    expect(predictionPoints({ home: 2, away: 1 }, { home: 2, away: 1 })).toBe(3);
    expect(predictionPoints({ home: 3, away: 0 }, { home: 2, away: 1 })).toBe(1);
    expect(predictionPoints({ home: 1, away: 1 }, { home: 0, away: 0 })).toBe(1);
    expect(predictionPoints({ home: 0, away: 2 }, { home: 2, away: 1 })).toBe(0);
  });
  it("names match by surname or full name, accents ignored", () => {
    expect(nameMatches("stankovic", "F. Stanković")).toBe(true);
    expect(nameMatches("Vinicius", "Vinícius Júnior")).toBe(true);
    expect(nameMatches("vinicius junior", "Vinícius Júnior")).toBe(true);
    expect(nameMatches("st", "F. Stanković")).toBe(false);
    expect(nameMatches("messi", "F. Stanković")).toBe(false);
  });
  it("date keys in UTC", () => {
    const now = new Date("2026-12-08T23:30:00Z");
    expect(dateKey(now, -1)).toBe("2026-12-07");
    expect(dateKey(now, 1)).toBe("2026-12-09");
  });
  it("grid rows: attack on top, keeper at the bottom", () => {
    const rows = gridRows([{ grid: "1:1", n: "gk" }, { grid: "2:1", n: "lb" }, { grid: "2:2", n: "rb" }, { grid: "3:1", n: "st" }]);
    expect(rows.map((r) => r.map((p) => p.n))).toEqual([["st"], ["lb", "rb"], ["gk"]]);
  });
  it("classic seasons are seeded and in the free range; table points", () => {
    const s = classicSeason("x");
    expect(s).toEqual(classicSeason("x"));
    expect([2022, 2023, 2024]).toContain(s.season);
    expect(tablePoints([1, 2, 3], [1, 3, 2])).toBe(1);
  });
});
