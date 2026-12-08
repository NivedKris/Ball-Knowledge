"use client";

import { Suspense, use, type ReactNode } from "react";
import { browser } from "react-dom";

function Gate({ children }: { children: ReactNode }) {
  use(browser("Reads local progress and settings, which only exist on the device."));
  return children;
}

/**
 * Renders children only in the browser; the fallback is the prerendered HTML.
 * Use it for anything that reads localStorage, the clock, or the URL query.
 * Make the fallback the same size as the content so nothing jumps.
 */
export function ClientOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
