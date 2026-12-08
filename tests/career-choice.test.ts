import { describe, expect, it } from "vitest";
import { CHOICE_STAGES, choiceSetup, finishChoiceCareer, playStage, stageOffers } from "@/modes/career-choice";

describe("choose your path", () => {
  it("is deterministic for the same seed and choices", () => {
    const run = (seed: string) => {
      const setup = choiceSetup(seed);
      const stages = [playStage(seed, 0, setup.academy, setup)];
      for (let i = 1; i < CHOICE_STAGES.length; i++) stages.push(playStage(seed, i, stageOffers(seed, i, stages.map((s) => s.club))[0].club, setup));
      return finishChoiceCareer(seed, setup, stages);
    };
    expect(run("x1")).toEqual(run("x1"));
  });

  it("offers a giant, a big club and a safe club", () => {
    const offers = stageOffers("o", 2, []);
    expect(offers.map((o) => o.tier)).toEqual(["elite", "big", "mid"]);
  });

  it("benches weak players at giants: fewer minutes than at a safe club", () => {
    let giant = 0;
    let safe = 0;
    for (let i = 0; i < 400; i++) {
      const seed = `b${i}`;
      const setup = { ...choiceSetup(seed), talent: 64 };
      const [g, , m] = stageOffers(seed, 3, []);
      giant += playStage(seed, 3, g.club, setup).apps;
      safe += playStage(seed, 3, m.club, setup).apps;
    }
    expect(giant).toBeLessThan(safe * 0.7);
  });
});
