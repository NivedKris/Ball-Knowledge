"use client";

import { useSyncExternalStore } from "react";
import { useSettings } from "./settings";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  const mq = matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** True when animations should be replaced with instant swaps. */
export function useReducedMotion(): boolean {
  const pref = useSettings((s) => s.motion);
  const os = useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false,
  );
  if (pref === "reduce") return true;
  if (pref === "full") return false;
  return os;
}
