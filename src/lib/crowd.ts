"use client";

/** Tell the stadium background to react. Fire-and-forget; no-op when it's off. */
import { meme } from "./meme";

export type CrowdMood = "cheer" | "groan";

export const CROWD_EVENT = "bk:crowd";

export function crowd(mood: CrowdMood) {
  if (typeof window === "undefined") return;
  // Every crowd reaction can come with a meme clip (rate-limited in meme.moment).
  meme.moment(mood === "cheer" ? "hype" : "oops");
  window.dispatchEvent(new CustomEvent<CrowdMood>(CROWD_EVENT, { detail: mood }));
}
