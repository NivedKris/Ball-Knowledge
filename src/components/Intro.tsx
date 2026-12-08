"use client";

import type { ReactNode } from "react";
import type { Difficulty, ModeInfo } from "@/modes/catalogue";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";

const DIFF_TEXT: Record<Difficulty, string> = {
  easy: "text-pitch",
  medium: "text-gold",
  hard: "text-red",
  insane: "text-red",
};

const DIFF_CHIP: Record<Difficulty, string> = {
  easy: "border-pitch text-pitch",
  medium: "border-gold text-gold",
  hard: "border-red text-red",
  insane: "border-red bg-red text-on-accent",
};

export function DifficultyChip({ level, className }: { level: Difficulty; className?: string }) {
  return <span className={`border px-2 py-1 uppercase ${DIFF_CHIP[level]} ${className ?? ""}`}>{level}</span>;
}

/**
 * Mode intro. One screen, one decision: (pick a variant,) press START.
 * Title, one tagline, ≤ 3 tiny rules. Nothing else.
 */
export function Intro({
  title,
  tagline,
  rules,
  badge,
  variants,
  selected,
  onSelect,
  action,
}: {
  title: string;
  tagline: string;
  rules: string[];
  badge?: ReactNode;
  variants?: ModeInfo[];
  selected?: string;
  onSelect?: (id: string) => void;
  action: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-10 lg:justify-center lg:pt-0 lg:pb-24">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center lg:flex-none">
        {badge}
        <div className="flex flex-col items-center gap-3 animate-rise">
          <h1 className="font-pixel text-[22px] leading-[1.45] text-ink uppercase lg:text-[36px]">{title}</h1>
          <p className="text-ink-dim lg:text-lg">{tagline}</p>
        </div>

        {variants && variants.length > 1 && (
          <div
            role="radiogroup"
            aria-label="Target"
            className="grid w-full gap-2"
            style={{ gridTemplateColumns: `repeat(${variants.length}, minmax(0, 1fr))` }}
          >
            {variants.map((v) => {
              const on = v.id === selected;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onPointerDown={() => {
                    sfx.unlock();
                    sfx.tap();
                    haptics.tap();
                  }}
                  onClick={() => onSelect?.(v.id)}
                  className={`flex min-h-[72px] flex-col items-center justify-center gap-1 border-2 transition-colors ${
                    on ? "border-pitch bg-surface" : "border-line hover:border-ink-dim"
                  }`}
                >
                  <span className={`font-display text-[34px] leading-none ${on ? "text-ink" : "text-ink-dim"}`}>{v.variantLabel}</span>
                  {v.difficulty && (
                    <span className={`text-[10px] font-bold tracking-[0.14em] uppercase ${DIFF_TEXT[v.difficulty]}`}>{v.difficulty}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <ul className="flex flex-col gap-1 text-sm text-ink-dim">
          {rules.slice(0, 3).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="sticky bottom-0 -mx-4 bg-bg px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:mt-10 lg:px-0">
        {action}
      </div>
    </div>
  );
}
