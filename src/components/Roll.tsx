"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/motion";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/";
const FRAME_MS = 55;
const SETTLE_MS = 280;

// Decorative only: the real value is decided by the seeded engine before the roll starts.
const noise = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
const scramble = (len: number) => Array.from({ length: Math.max(1, len) }, noise).join("");

/**
 * Slot-machine text. While `rolling`, cycles through `pool` (or random glyphs);
 * when it stops, the final `value` decrypts left to right.
 * The rolling text is aria-hidden: announce the final value elsewhere.
 */
export function Roll({
  value,
  rolling,
  pool,
  onTick,
  className,
}: {
  value: string;
  rolling: boolean;
  pool?: readonly string[];
  onTick?: () => void;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const tickRef = useRef(onTick);
  useEffect(() => {
    tickRef.current = onTick;
  });

  useEffect(() => {
    if (reduced) return; // Instant swap: rendered directly below.
    if (rolling) {
      let frame = 0;
      const id = setInterval(() => {
        frame++;
        setDisplay(pool && pool.length ? pool[Math.floor(Math.random() * pool.length)] : scramble(value.length || 6));
        if (frame % 2 === 0) tickRef.current?.();
      }, FRAME_MS);
      return () => clearInterval(id);
    }
    // Settle: reveal the final value left to right.
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / SETTLE_MS);
      const revealed = Math.floor(t * value.length);
      setDisplay(
        value
          .split("")
          .map((ch, i) => (i < revealed || ch === " " ? ch : noise()))
          .join(""),
      );
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [rolling, value, pool, reduced]);

  return (
    <span aria-hidden className={className}>
      {reduced ? (rolling ? "· · ·" : value) : display}
    </span>
  );
}

/** Counts a number up from `from` to `to`. Calls onTick on visible steps. */
export function CountUp({
  to,
  from = 0,
  duration = 700,
  onTick,
  className,
}: {
  to: number;
  from?: number;
  duration?: number;
  onTick?: () => void;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(reduced ? to : from);
  const tickRef = useRef(onTick);
  useEffect(() => {
    tickRef.current = onTick;
  });

  useEffect(() => {
    if (reduced || from === to) return;
    const start = performance.now();
    let raf = 0;
    let last = from;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(from + (to - from) * eased);
      if (v !== last) {
        last = v;
        setN(v);
        tickRef.current?.();
      }
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, from, duration, reduced]);

  return <span className={`tabular ${className ?? ""}`}>{reduced || from === to ? to : n}</span>;
}
