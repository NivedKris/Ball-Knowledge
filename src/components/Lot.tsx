"use client";
/* eslint-disable @next/next/no-img-element -- small optimised images */

import { useEffect, useState } from "react";
import { haptics } from "@/lib/haptics";
import { img } from "@/lib/img";
import { useReducedMotion } from "@/lib/motion";
import { sfx } from "@/lib/sfx";

/** One thing a lot can land on: a country, a club, a position, a number… */
export type LotFace = { label: string; img?: string | null; kind?: "flag" | "crest" | "text" };

const FRAME_MS = 85;

/**
 * Lands `steps` lots one after another: 0 = all spinning, `steps` = all landed.
 * Restarts whenever `runKey` changes. Each landing clicks and buzzes.
 * `skip()` lands everything at once (tap to skip).
 */
export function useLot(
  steps: number,
  runKey: string | number,
  {
    first = 420,
    gap = 460,
    active = true,
    silentLast = false,
  }: { first?: number; gap?: number; active?: boolean; /** The last step is just a pause: no click. */ silentLast?: boolean } = {},
): [stage: number, skip: () => void] {
  const reduced = useReducedMotion();
  const [s, setS] = useState({ key: runKey, stage: 0 });
  const stage = !active ? 0 : reduced ? steps : s.key === runKey ? s.stage : 0;

  useEffect(() => {
    if (!active || reduced) return;
    const timers = Array.from({ length: steps }, (_, i) =>
      window.setTimeout(
        () => {
          setS((cur) => {
            const base = cur.key === runKey ? cur.stage : 0;
            return { key: runKey, stage: Math.max(base, i + 1) };
          });
          if (silentLast && i === steps - 1) return;
          sfx.lock();
          haptics.lock();
        },
        first + gap * i,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [runKey, steps, first, gap, active, reduced, silentLast]);

  const skip = () => setS({ key: runKey, stage: steps });
  return [stage, skip];
}

function Face({ face, size }: { face: LotFace; size: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {face.kind === "flag" && face.img && (
        <img
          src={img(face.img, Math.round(size * 1.5))!}
          alt=""
          width={size * 1.5}
          height={size}
          className="shrink-0 border border-line object-cover"
          style={{ width: size * 1.5, height: size }}
        />
      )}
      {face.kind === "crest" && face.img && (
        <span className="inline-flex shrink-0 items-center justify-center bg-[#E8F5E9] p-0.5" style={{ width: size + 6, height: size + 6 }}>
          <img src={img(face.img, size)!} alt="" width={size} height={size} className="object-contain" style={{ width: size, height: size }} />
        </span>
      )}
      <span className="truncate">{face.label}</span>
    </span>
  );
}

/**
 * A slot-machine reel for one fact. While spinning it flicks through `decoys`;
 * then it lands on `face` with a bounce.
 */
export function LotReel({
  face,
  spinning,
  decoys,
  size = 20,
  className,
  tick = true,
}: {
  face: LotFace;
  spinning: boolean;
  decoys: readonly LotFace[];
  size?: number;
  className?: string;
  /** Tick sound while spinning. Turn off for all but one reel of a group. */
  tick?: boolean;
}) {
  const reduced = useReducedMotion();
  const [spin, setSpin] = useState<{ frame: number; face: LotFace | null }>({ frame: 0, face: null });

  // Warm decoy images so the reel doesn't flash blanks.
  useEffect(() => {
    for (const d of decoys.slice(0, 24)) {
      if (!d.img) continue;
      const im = new Image();
      im.src = img(d.img, d.kind === "flag" ? Math.round(size * 1.5) : size)!;
    }
  }, [decoys, size]);

  useEffect(() => {
    if (!spinning || reduced) return;
    const id = window.setInterval(() => {
      // Decorative randomness only: the landing face was decided by the seeded engine.
      const face = decoys.length ? decoys[Math.floor(Math.random() * decoys.length)] : null;
      setSpin((s) => ({ frame: s.frame + 1, face }));
      if (tick) sfx.tick();
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [spinning, decoys, reduced, tick]);

  const shown = spin.face;
  return (
    <span aria-hidden={spinning} className={`inline-flex min-w-0 overflow-hidden ${className ?? ""}`}>
      {spinning ? (
        <span key={spin.frame} className="inline-flex min-w-0 text-ink-dim opacity-70 animate-reel">
          {shown ? <Face face={shown} size={size} /> : <span>· · ·</span>}
        </span>
      ) : (
        <span key="landed" className="inline-flex min-w-0 text-ink animate-land">
          <Face face={face} size={size} />
        </span>
      )}
    </span>
  );
}

/** Unique faces from a list, at most `n`, for reel decoys. */
export function decoysOf(faces: Iterable<LotFace>, n = 30): LotFace[] {
  const out = new Map<string, LotFace>();
  for (const f of faces) {
    if (f.label && !out.has(f.label)) out.set(f.label, f);
    if (out.size >= n) break;
  }
  return [...out.values()];
}
