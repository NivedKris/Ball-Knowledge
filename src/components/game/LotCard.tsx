"use client";

import type { EntityView } from "@/layouts/types";
import { EntityImage, type Ring } from "@/components/EntityImage";
import { LotReel, type LotFace } from "@/components/Lot";
import { Roll } from "@/components/Roll";
import { sfx } from "@/lib/sfx";
import { lotDecoys } from "@/games/view";

export type LotFact = "nation" | "club" | "pos";

const POS_DECOYS: LotFace[] = ["GK", "CB", "FB", "CDM", "CM", "CAM", "W", "ST"].map((label) => ({ label }));

/** Steps a LotCard needs: one per fact, then the player. */
export const lotSteps = (facts: readonly LotFact[]) => facts.length + 1;

/**
 * A player arriving one fact at a time: each fact's reel lands in `facts` order
 * (country, club, position…), then the photo and name. `stage` comes from useLot.
 */
export function LotCard({
  view,
  pos,
  facts = ["nation", "club"],
  stage,
  size = 72,
  ring = "pitch",
  className,
  children,
}: {
  view: EntityView;
  /** Position label, when "pos" is one of the facts. */
  pos?: string;
  facts?: readonly LotFact[];
  stage: number;
  size?: number;
  ring?: Ring;
  className?: string;
  children?: React.ReactNode;
}) {
  const d = lotDecoys();
  const landed = stage >= facts.length + 1;
  const spinningAt = (i: number) => stage <= i;
  const face = (f: LotFact): LotFace =>
    f === "nation"
      ? { label: view.nation.name, img: view.nation.flag, kind: "flag" }
      : f === "club"
        ? { label: view.club.name, img: view.club.crest, kind: "crest" }
        : { label: pos ?? "" };
  const decoys = (f: LotFact) => (f === "nation" ? d.nations : f === "club" ? d.clubs : POS_DECOYS);

  return (
    <div className={`flex items-center gap-4 ${className ?? ""}`}>
      {landed ? (
        <span key={view.id} className="animate-land">
          <EntityImage view={view} size={size} ring={ring} />
        </span>
      ) : (
        <span
          className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-line font-display text-ink-dim"
          style={{ width: size, height: size, fontSize: size * 0.42 }}
        >
          ?
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Roll
          value={view.short}
          rolling={!landed}
          pool={d.names}
          onTick={stage === facts.length ? sfx.tick : undefined}
          className={`line-clamp-2 text-lg leading-tight font-bold lg:text-xl ${landed ? "text-ink" : "text-ink-dim"}`}
        />
        <span className="flex flex-col gap-1 text-xs text-ink-dim lg:text-sm">
          {facts.map((f, i) => (
            <LotReel key={f} face={face(f)} spinning={spinningAt(i)} decoys={decoys(f)} size={14} tick={stage === i} />
          ))}
        </span>
        {landed && children}
      </div>
    </div>
  );
}
