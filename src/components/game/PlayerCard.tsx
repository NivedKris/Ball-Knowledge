"use client";

import type { ReactNode } from "react";
import { shortName, type SamplePlayer } from "@/data/players.sample";
import { PlayerPhoto } from "@/components/PlayerPhoto";

/** A player as a tappable card. `right` holds the mode's number (a stat, a rating…). */
export function PlayerCard({
  player,
  sub,
  right,
  onClick,
  disabled,
  state = "idle",
  size = "md",
  className,
}: {
  player: SamplePlayer;
  sub?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  state?: "idle" | "good" | "bad" | "picked" | "dim";
  size?: "md" | "lg";
  className?: string;
}) {
  const border = {
    idle: onClick && !disabled ? "border-line hover:border-pitch" : "border-line",
    good: "border-pitch",
    bad: "border-red",
    picked: "border-gold",
    dim: "border-line opacity-50",
  }[state];
  const Tag = onClick ? "button" : "div";
  const big = size === "lg";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick, disabled } : {})}
      className={`flex w-full items-center gap-3 border-2 bg-surface text-left transition-[border-color,transform,opacity] duration-100 ${
        onClick ? "active:translate-y-px disabled:cursor-default" : ""
      } ${big ? "min-h-[104px] px-4 py-3" : "min-h-[76px] px-3 py-2"} ${border} ${className ?? ""}`}
    >
      <PlayerPhoto player={player} size={big ? 72 : 52} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`line-clamp-2 leading-tight font-bold tracking-[0.04em] ${big ? "text-lg" : "text-base"}`}>{shortName(player)}</span>
        <span className="truncate text-xs text-ink-dim">{sub ?? `${player.nation} · ${player.pos} · ${player.era}`}</span>
      </span>
      {right !== undefined && <span className="shrink-0 text-right">{right}</span>}
    </Tag>
  );
}

/** Big VT323 number with a tiny caption, for the right side of a PlayerCard. */
export function CardStat({ value, caption, tone = "ink" }: { value: ReactNode; caption?: string; tone?: "ink" | "gold" | "pitch" | "red" | "dim" }) {
  const color = { ink: "text-ink", gold: "text-gold", pitch: "text-pitch", red: "text-red", dim: "text-ink-dim" }[tone];
  return (
    <span className="flex flex-col items-end leading-none">
      <span className={`font-display text-[40px] leading-none tabular ${color}`}>{value}</span>
      {caption && <span className="text-[10px] tracking-[0.12em] text-ink-dim">{caption}</span>}
    </span>
  );
}
