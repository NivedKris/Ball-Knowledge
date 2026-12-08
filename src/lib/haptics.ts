"use client";

import { useSettings } from "./settings";

/** Short haptic pulses. Android only: iOS Safari has no Vibration API. */
function vibrate(pattern: number | number[]) {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  if (!useSettings.getState().haptics) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw if called before a user gesture; ignore.
  }
}

export const haptics = {
  tap: () => vibrate(8),
  lock: () => vibrate(14),
  success: () => vibrate([12, 40, 18]),
  error: () => vibrate([30, 30, 30]),
  win: () => vibrate([15, 50, 15, 50, 40]),
};
