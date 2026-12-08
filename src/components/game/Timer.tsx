"use client";

import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sfx";

/**
 * Countdown that calls onEnd once. Restarts when `key` changes; pauses when
 * `running` is false. Returns seconds left (fractional).
 */
export function useCountdown(seconds: number, running: boolean, onEnd: () => void, key: unknown): number {
  const [left, setLeft] = useState(seconds);
  const endRef = useRef(onEnd);
  useEffect(() => {
    endRef.current = onEnd;
  });

  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    let fired = false;
    let lastTick = Math.ceil(seconds);
    const id = window.setInterval(() => {
      const l = Math.max(0, seconds - (performance.now() - start) / 1000);
      setLeft(l);
      const whole = Math.ceil(l);
      if (whole !== lastTick && whole <= 5 && whole > 0) sfx.tick();
      lastTick = whole;
      if (l <= 0 && !fired) {
        fired = true;
        endRef.current();
      }
    }, 100);
    return () => {
      clearInterval(id);
      setLeft(seconds);
    };
  }, [seconds, running, key]);

  return left;
}

/** ██████░░░░ 14s */
export function TimerBar({ left, total }: { left: number; total: number }) {
  const frac = Math.max(0, Math.min(1, left / total));
  const low = left <= 5;
  return (
    <div className="flex items-center gap-2" aria-label={`${Math.ceil(left)} seconds left`}>
      <div className="relative h-2.5 flex-1 border border-line">
        <div className={`absolute inset-y-0 left-0 ${low ? "bg-red" : "bg-pitch"}`} style={{ width: `${frac * 100}%` }} />
      </div>
      <span className={`w-9 text-right font-display text-[22px] leading-none tabular ${low ? "text-red animate-blink" : "text-ink"}`}>
        {Math.ceil(left)}s
      </span>
    </div>
  );
}
