"use client";

import { useEffect } from "react";
import { setupPwa } from "@/lib/install";

/** Registers the service worker and catches the install prompt. Renders nothing. */
export function Pwa() {
  useEffect(() => setupPwa(), []);
  return null;
}
