"use client";

import type { ReactNode } from "react";

type Stat = { label: string; value: ReactNode; tone?: "gold" | "pitch" | "red" };

const TONE = { gold: "text-gold", pitch: "text-pitch", red: "text-red" } as const;

/** The shared in-game top bar: one stat on each side, an optional progress bar, quit. */
export function Hud({ left, right, progress, onQuit }: { left: Stat; right?: Stat; progress?: number; onQuit: () => void }) {
  return (
    <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 border-b border-line bg-bg px-4 py-3 lg:top-[calc(4rem+env(safe-area-inset-top))] lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <StatView {...left} />
        <div className="flex items-baseline gap-2">
          {right && <StatView {...right} />}
          <button
            type="button"
            onClick={onQuit}
            aria-label="Quit"
            className="-mr-2 ml-1 inline-flex size-10 items-center justify-center text-ink-dim hover:text-red"
          >
            ✕
          </button>
        </div>
      </div>
      {progress !== undefined && (
        <div aria-hidden className="relative mt-2 h-1.5 border border-line">
          <div className="absolute inset-y-0 left-0 bg-pitch transition-[width] duration-300" style={{ width: `${Math.min(1, progress) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

function StatView({ label, value, tone }: Stat) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-xs tracking-[0.14em] text-ink-dim">{label}</span>
      <span className={`font-display text-[28px] leading-none tabular lg:text-[34px] ${tone ? TONE[tone] : "text-ink"}`}>{value}</span>
    </span>
  );
}
