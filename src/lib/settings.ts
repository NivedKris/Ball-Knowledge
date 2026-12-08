"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { setFamousOnly } from "@/data/db";

export type Theme = "dark" | "light";
export type MotionPref = "system" | "reduce" | "full";
export type Background = "video" | "stadium" | "off";

export type Settings = {
  theme: Theme;
  sound: boolean;
  haptics: boolean;
  crt: boolean;
  motion: MotionPref;
  /** Animated stadium crowd behind the UI (legacy switch; see `background`). */
  stadium: boolean;
  /** What plays behind the UI. */
  background: Background;
  /** Meme voice clips on results and big moments (needs sound). */
  memes: boolean;
  /** Games only draw players most fans know. */
  famousOnly: boolean;
};

type SettingsStore = Settings & {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
};

/** Must match the key read by the pre-paint script in app/layout.tsx. */
export const SETTINGS_KEY = "bk-settings";

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  sound: true,
  haptics: true,
  crt: false,
  motion: "system",
  stadium: true,
  background: "video",
  memes: true,
  famousOnly: true,
};

/** Mirror settings that affect paint onto <html> data attributes. */
export function applyDocumentSettings(s: Pick<Settings, "theme" | "crt" | "motion"> & { background?: Background }) {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  el.dataset.theme = s.theme;
  el.dataset.crt = s.crt ? "1" : "0";
  el.dataset.motion = s.motion;
  if (s.background) el.dataset.bg = s.background;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = s.theme === "light" ? "#F3F1E7" : "#0B0F0C";
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) =>
        set((state) => {
          const next = { ...state, [key]: value };
          applyDocumentSettings(next);
          return { [key]: value } as Partial<SettingsStore>;
        }),
    }),
    {
      name: SETTINGS_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ theme, sound, haptics, crt, motion, stadium, background, memes, famousOnly }) => ({ theme, sound, haptics, crt, motion, stadium, background, memes, famousOnly }),
    },
  ),
);

// Keep the data layer's "famous only" switch in step with the setting.
setFamousOnly(useSettings.getState().famousOnly);
useSettings.subscribe((s) => setFamousOnly(s.famousOnly));

/** True when animations should be skipped: Settings override first, then the OS. */
export function prefersReducedMotion(): boolean {
  const { motion } = useSettings.getState();
  if (motion === "reduce") return true;
  if (motion === "full") return false;
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
