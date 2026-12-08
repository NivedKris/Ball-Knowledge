/* eslint-disable @next/next/no-img-element -- small local WebP files */
import type { EntityView } from "@/layouts/types";
import { Avatar } from "./Avatar";
import { img } from "@/lib/img";

export type Ring = "line" | "pitch" | "gold" | "red";
const RING: Record<Ring, string> = { line: "border-line", pitch: "border-pitch", gold: "border-gold", red: "border-red" };

/** Circular player photo with a ring; pixel avatar when there is no photo. */
export function EntityImage({ view, size, ring = "line", className }: { view: EntityView; size: number; ring?: Ring; className?: string }) {
  const border = size >= 80 ? "border-[3px]" : "border-2";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-bg transition-colors ${border} ${RING[ring]} ${className ?? ""}`}
      style={{ width: size, height: size }}
    >
      {view.photo ? (
        <img src={img(view.photo, size)!} alt={view.name} width={size} height={size} draggable={false} decoding="async" className="size-full object-cover object-top" />
      ) : (
        <Avatar kit={view.kit} number={view.number} initials={view.initials} size={Math.round(size * 0.8)} />
      )}
    </span>
  );
}

/** Flag + country, crest + club, on one or two lines. */
export function NationClub({ view, size = 20, className }: { view: EntityView; size?: number; className?: string }) {
  return (
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className ?? ""}`}>
      <span className="inline-flex items-center gap-1.5">
        {view.nation.flag && (
          <img src={img(view.nation.flag, Math.round(size * 1.5))!} alt="" width={size * 1.5} height={size} className="border border-line object-cover" style={{ width: size * 1.5, height: size }} />
        )}
        <span>{view.nation.name}</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        {view.club.crest && (
          <span className="inline-flex items-center justify-center bg-[#E8F5E9] p-0.5" style={{ width: size + 6, height: size + 6 }}>
            <img src={img(view.club.crest, size)!} alt="" width={size} height={size} className="object-contain" style={{ width: size, height: size }} />
          </span>
        )}
        <span>{view.club.name}</span>
      </span>
    </span>
  );
}
