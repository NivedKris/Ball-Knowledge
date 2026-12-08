import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MOOD_CLIPS, PLAYER_CLIPS, moodFor, playerClips } from "@/data/memes";

const dir = join(__dirname, "..", "public", "audio", "memes");

describe("meme clips", () => {
  it("every listed clip exists on disk", () => {
    const all = [...Object.values(MOOD_CLIPS).flat(), ...PLAYER_CLIPS.flatMap(([, c]) => c)];
    const missing = all.filter((s) => !existsSync(join(dir, `${s}.mp3`)));
    expect(missing).toEqual([]);
  });

  it("every mood has clips", () => {
    for (const clips of Object.values(MOOD_CLIPS)) expect(clips.length).toBeGreaterThan(2);
  });

  it("matches players by name, accents and order aside", () => {
    expect(playerClips("Lionel Messi")).toContain("ankara-messi");
    expect(playerClips("Kylian Mbappé").length).toBeGreaterThan(5);
    expect(playerClips("N'Golo Kanté")).toContain("ngolo-kante");
    expect(playerClips("Cristiano Ronaldo")).toContain("ronaldo-siuuuu");
    // R9 is not Cristiano.
    expect(playerClips("Ronaldo Nazário")).toEqual([]);
    expect(playerClips("Harry Kane")).toEqual([]);
  });

  it("picks the mood from the outcome", () => {
    expect(moodFor(true)).toBe("win");
    expect(moodFor(true, 1.6)).toBe("legend");
    expect(moodFor(false, 0.85)).toBe("close");
    expect(moodFor(false, 0.2)).toBe("lose");
    expect(moodFor(false)).toBe("lose");
  });
});
