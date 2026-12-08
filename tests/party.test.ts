import { beforeAll, describe, expect, it } from "vitest";
import { matches, teammates } from "@/modes/grid";
import { bestXiCrit } from "@/modes/best-xi";
import { badgeRound, bingoCard, bingoLines, bingoSpin, clubXI, derbyPair, headsUpDeck, imposterRound, linkPuzzle, pixelTarget, simulateMatch } from "@/modes/party";
import { loadFullDB } from "./full-db";

beforeAll(loadFullDB, 30_000);

describe("party modes", () => {
  it("pixel face targets have photos", () => {
    for (let i = 0; i < 10; i++) expect(pixelTarget(`p${i}`).photoUrl).toBeTruthy();
  });
  it("badge: four distinct clubs, one right", () => {
    const r = badgeRound("b", 0);
    expect(new Set(r.options).size).toBe(4);
    expect(r.options).toContain(r.club);
  });
  it("bingo: 16 squares, spins fit something, lines count", () => {
    const card = bingoCard("bg");
    expect(card).toHaveLength(16);
    for (let n = 0; n < 10; n++) expect(card.some((c) => matches(bingoSpin("bg", n, card), c))).toBe(true);
    const m = Array(16).fill(false);
    [0, 1, 2, 3].forEach((i) => (m[i] = true));
    expect(bingoLines(m)).toBe(1);
  });
  it("heads up and imposter", () => {
    expect(headsUpDeck("h").length).toBeGreaterThan(30);
    const r = imposterRound("i", 0, 5);
    expect(r.imposter).toBeGreaterThanOrEqual(0);
    expect(r.imposter).toBeLessThan(5);
  });
  it("link chain: two links via a real team-mate", () => {
    const { from, to, links } = linkPuzzle("l");
    expect(links).toBe(2);
    expect(teammates(from, to)).toBe(false);
  });
  it("club and nation XI spins", () => {
    expect(bestXiCrit("x", 0, 0, "club").kind).toBe("club");
    expect(bestXiCrit("x", 0, 0, "nation").kind).toBe("nation");
  });
  it("derby: a full match with a fixed seed", () => {
    const [a, b] = derbyPair("fixed");
    const xa = clubXI(a);
    const xb = clubXI(b);
    expect(xa.length).toBeGreaterThanOrEqual(8);
    const m = simulateMatch("fixed", xa, xb);
    expect(m.events.filter((e) => e.kind === "goal").length).toBe(m.score[0] + m.score[1]);
    expect(simulateMatch("fixed", xa, xb)).toEqual(m);
  });
});
