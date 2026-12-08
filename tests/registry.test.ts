import { describe, expect, it } from "vitest";
import { GAMES } from "@/games/registry";
import { MODES_BY_ID, PLAYABLE } from "@/modes/catalogue";

describe("registry", () => {
  it("every playable mode has a game component, and vice versa", () => {
    expect(new Set(Object.keys(GAMES))).toEqual(PLAYABLE);
  });
  it("every playable mode is in the catalogue", () => {
    for (const id of PLAYABLE) expect(MODES_BY_ID[id], id).toBeDefined();
  });
});

import { MODES } from "@/modes/catalogue";
describe("catalogue", () => {
  it("has no duplicate mode ids", () => {
    const ids = MODES.map((m) => m.id);
    expect(ids.length).toBe(new Set(ids).size);
  });
});
