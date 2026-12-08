"use client";

import { shortName, type SamplePlayer } from "@/data/players.sample";
import type { Slot } from "@/engine/team";
import { PlayerPhoto } from "@/components/PlayerPhoto";

export type PitchSlot = {
  slot: Slot;
  player?: SamplePlayer;
  /** Small number under the name (rating, adjusted rating…). */
  value?: number | string;
  tone?: "good" | "bad" | "gold";
};

/**
 * A pitch drawn with lines, slots placed by formation coordinates.
 * Tap an empty slot to fill it (when `onSlot` is given).
 */
export function Pitch({
  slots,
  onSlot,
  highlight,
  rerollable = false,
  className,
}: {
  slots: PitchSlot[];
  onSlot?: (index: number) => void;
  highlight?: (index: number) => boolean;
  /** Filled slots are tappable too (Chaos XI rerolls). */
  rerollable?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative mx-auto aspect-[4/5] w-full border border-line bg-surface ${className ?? ""}`}
      style={{ maxWidth: "min(520px, calc(50dvh * 0.8))" }}
    >
      {/* markings */}
      <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-line" />
      <div aria-hidden className="absolute top-1/2 left-1/2 size-[22%] -translate-1/2 rounded-full border border-line" />
      <div aria-hidden className="absolute top-0 left-1/2 h-[14%] w-[46%] -translate-x-1/2 border-x border-b border-line" />
      <div aria-hidden className="absolute bottom-0 left-1/2 h-[14%] w-[46%] -translate-x-1/2 border-x border-t border-line" />

      {slots.map((s, i) => {
        const open = !!onSlot && (!s.player || rerollable);
        const hi = highlight?.(i) ?? false;
        return (
          <button
            key={i}
            type="button"
            disabled={!open}
            onClick={() => onSlot?.(i)}
            style={{ left: `${s.slot.x}%`, top: `${s.slot.y}%` }}
            aria-label={s.player ? `${s.slot.label}: ${s.player.name}` : `${s.slot.label}, empty`}
            className={`absolute flex w-[19%] max-w-[92px] -translate-1/2 flex-col items-center gap-0.5 disabled:cursor-default ${
              open ? "group" : ""
            } ${open && s.player ? "rounded-sm outline-1 outline-dashed outline-pitch/60 hover:outline-pitch" : ""}`}
          >
            {s.player ? (
              <>
                <PlayerPhoto player={s.player} size={36} />
                <span className="line-clamp-2 w-full bg-bg/80 px-0.5 text-center text-[9px] leading-tight font-bold break-words lg:text-xs">
                  {shortName(s.player)}
                </span>
                {s.value !== undefined && (
                  <span
                    className={`font-display text-[18px] leading-none tabular ${
                      s.tone === "bad" ? "text-red" : s.tone === "gold" ? "text-gold" : s.tone === "good" ? "text-pitch" : "text-ink"
                    }`}
                  >
                    {s.value}
                  </span>
                )}
              </>
            ) : (
              <span
                className={`flex size-11 items-center justify-center border-2 text-[11px] font-bold transition-colors ${
                  hi ? "border-pitch text-pitch animate-blink" : open ? "border-pitch/70 border-dashed text-pitch group-hover:bg-bg" : "border-dashed border-line text-ink-dim"
                }`}
              >
                {s.slot.label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
