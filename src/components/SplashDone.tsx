"use client";

import { useEffect } from "react";
import { loadDB } from "@/data/db";

/** Hides the splash once the player data has loaded (and at least a short beat has passed). */
export function SplashDone() {
  useEffect(() => {
    const started = performance.now();
    let done = false;
    const hide = () => {
      if (done) return;
      done = true;
      const wait = Math.max(0, 700 - (performance.now() - started));
      window.setTimeout(() => (document.documentElement.dataset.ready = "1"), wait);
    };
    void loadDB().then(hide, hide);
    // Never keep anyone waiting on a slow network: the app works on the curated set meanwhile.
    const t = window.setTimeout(hide, 4000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
