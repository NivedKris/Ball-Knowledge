import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CABINET_TARGET, cabinetOptions, clubHLRound, clubWinner, guessPoints, guessRound, jobsInOrder, managerCareer, mhlRound, stadiumRound, type ClubFacts, type Manager } from "@/modes/managers";

const load = <T,>(f: string): T[] => {
  const p = join(__dirname, "..", "public", "data", f);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T[]) : [];
};
const managers = load<Manager>("managers.json");
const clubs = load<ClubFacts>("club-facts.json");

describe.runIf(managers.length >= 6)("managers", () => {
  it("guess rounds: the answer is among four distinct faces; fewer clubs score more", () => {
    for (let n = 0; n < 5; n++) {
      const r = guessRound("g", n, managers);
      expect(new Set(r.options.map((m) => m.id)).size).toBe(4);
      expect(r.options.some((m) => m.id === r.manager.id)).toBe(true);
      expect(jobsInOrder(r.manager).length).toBeGreaterThanOrEqual(3);
    }
    expect(guessPoints(1)).toBe(5);
    expect(guessPoints(9)).toBe(1);
  });
  it("jobs are oldest first and distinct", () => {
    const j = jobsInOrder(managers.find((m) => m.career.length > 3)!);
    for (let i = 1; i < j.length; i++) expect((j[i].start ?? "") >= (j[i - 1].start ?? "")).toBe(true);
  });
  it("higher or lower pairs differ; cabinet options are fresh", () => {
    const [a, b] = mhlRound("h", 0, managers);
    expect(a.id).not.toBe(b.id);
    expect(cabinetOptions("c", 0, managers, new Set()).length).toBe(3);
    expect(CABINET_TARGET).toBeGreaterThan(0);
  });
  it("no friendly trophies", () => {
    for (const m of managers) for (const t of m.trophies) expect(t.league).not.toMatch(/summer series|florida cup|audi cup|emirates cup/i);
  });
});

describe.runIf(clubs.length >= 6)("clubs", () => {
  it("stadium rounds and club higher or lower", () => {
    const r = stadiumRound("s", 0, clubs);
    expect(r.options.some((c) => c.id === r.club.id)).toBe(true);
    const h = clubHLRound("c", 0, clubs);
    const w = clubWinner(h);
    const v = (c: ClubFacts) => (h.stat === "capacity" ? c.venue.capacity : -(c.founded ?? 0));
    expect(v(h[w])).toBeGreaterThanOrEqual(v(h[w === "a" ? "b" : "a"]));
  });
  it("a full manager career with a fixed seed", () => {
    const c = managerCareer("fixed", clubs);
    expect(c).toHaveLength(4);
    expect(managerCareer("fixed", clubs)).toEqual(c);
  });
});
