import { describe, expect, it } from "vitest";
import { CLUBS, KITS } from "@/data/clubs";
import { POSITIONS, SAMPLE_PLAYERS } from "@/data/players.sample";

describe("sample dataset", () => {
  it("has unique ids", () => {
    const ids = SAMPLE_PLAYERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const p of SAMPLE_PLAYERS) {
    it(`${p.id} is well-formed`, () => {
      expect(p.name.length).toBeGreaterThan(1);
      expect(POSITIONS).toContain(p.pos);
      for (const a of p.alt) expect(POSITIONS).toContain(a);
      expect(p.born).toBeGreaterThan(1900);
      expect(p.born).toBeLessThan(2010);
      expect(p.height).toBeGreaterThan(150);
      expect(p.height).toBeLessThan(205);
      expect(KITS[p.club]).toBeDefined();
      expect(p.rating).toBeGreaterThanOrEqual(75);
      expect(p.rating).toBeLessThanOrEqual(99);
      for (const v of Object.values(p.attrs)) {
        expect(v).toBeGreaterThanOrEqual(20);
        expect(v).toBeLessThanOrEqual(99);
      }
      expect(Number.isFinite(p.goals) && Number.isFinite(p.caps) && Number.isFinite(p.fame)).toBe(true);
      expect(p.career.length).toBeGreaterThan(0);
      for (const s of p.career) {
        expect(CLUBS[s.club], `unknown club ${s.club}`).toBeDefined();
        expect(s.from).toBeGreaterThan(p.born + 14);
        if (s.to !== null) expect(s.to).toBeGreaterThanOrEqual(s.from);
      }
    });
  }
});
