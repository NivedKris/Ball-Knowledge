import { describe, expect, it } from "vitest";
import { CLUBS } from "@/data/clubs";
import { CAREER_CLUBS, STAGES, legacyHeadline, rollCareer } from "@/modes/career";

describe("my football career", () => {
  it("is deterministic per seed", () => {
    expect(rollCareer("abc", "classic")).toEqual(rollCareer("abc", "classic"));
    expect(rollCareer("abc", "classic")).not.toEqual(rollCareer("abd", "classic"));
  });

  it("only uses clubs we know", () => {
    for (const codes of Object.values(CAREER_CLUBS)) for (const c of codes) expect(CLUBS[c], c).toBeDefined();
    for (let i = 0; i < 300; i++) for (const s of rollCareer(`c${i}`, "long").stages) expect(CLUBS[s.club], s.club).toBeDefined();
  });

  it("has one stage per definition, with ages moving forward", () => {
    for (const len of ["classic", "long"] as const) {
      const c = rollCareer("ages", len);
      expect(c.stages.map((s) => s.key)).toEqual(STAGES[len].map((s) => s.key));
      for (const s of c.stages) expect(s.to).toBeGreaterThan(s.from);
    }
  });

  it("keeps Ballon d'Ors rare and spreads legacies across the ladder", () => {
    const n = 4000;
    let withBdo = 0;
    const heads = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const c = rollCareer(`sim-${i}`, "classic");
      if (c.ballonDors > 0) withBdo++;
      heads.set(legacyHeadline(c.legacy), (heads.get(legacyHeadline(c.legacy)) ?? 0) + 1);
    }
    console.log("ballon d'or careers", ((withBdo / n) * 100).toFixed(1) + "%", Object.fromEntries(heads));
    expect(withBdo / n).toBeGreaterThan(0.01);
    expect(withBdo / n).toBeLessThan(0.12);
    expect(heads.size).toBeGreaterThanOrEqual(5);
    expect((heads.get("THE GOAT") ?? 0) / n).toBeLessThan(0.05);
  });
});
