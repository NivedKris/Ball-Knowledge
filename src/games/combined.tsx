"use client";

import { useEffect, useMemo, useState } from "react";
import type { Player } from "@/data/db";
import { adjustedRating, positionPenalty } from "@/engine/team";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { CountUp } from "@/components/Roll";
import { Hud } from "@/components/game/Hud";
import { Pitch, type PitchSlot } from "@/components/game/Pitch";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { ratingOf } from "@/modes/best-xi";
import { COMBINED_SLOTS, combinedPair, playedFor, slotChoices } from "@/modes/combined";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { ratingHeadline } from "@/modes/xi";
import { clubLabel } from "@/data/db";
import { HeaderTile } from "./grid";
import { playerView } from "./view";

/** Pick order: keeper first, then defence, midfield, attack (by pitch height). */
const ORDER = COMBINED_SLOTS.map((s, i) => ({ s, i })).sort((a, b) => b.s.y - a.s.y || a.s.x - b.s.x).map((x) => x.i);

/** Combined XI: two rival clubs, one XI. Pick from the best of both at every position. */
export default function Combined({ seed, onFinish, onQuit }: GameProps) {
  const slots = COMBINED_SLOTS;
  const [k, setK] = useState(0);
  const [a, b] = useMemo(() => combinedPair(seed, k), [seed, k]);
  const [started, setStarted] = useState(false);
  const [team, setTeam] = useState<(Player | null)[]>(() => slots.map(() => null));
  const [focus, setFocus] = useState<number | null>(null);
  const [clubStage, landClubs] = useLot(2, `${seed}:${k}`, { first: 700, gap: 700 });
  const clubsIn = clubStage >= 2;

  const used = useMemo(() => new Set(team.filter(Boolean).map((p) => p!.id)), [team]);
  const nextSlot = ORDER.find((i) => !team[i]) ?? null;
  const current = focus ?? nextSlot;
  const choices = useMemo(() => (current === null ? [] : slotChoices(a, b, slots[current], used)), [a, b, current, slots, used]);
  const done = started && team.every(Boolean);

  // Full time: ratings land one by one, then the team rating.
  const [ft, landFt] = useLot(slots.length + 1, `ft:${done}`, { first: 400, gap: 220, active: done });
  const ftDone = ft >= slots.length + 1;
  const placedRatings = team.flatMap((p, i) => (p ? [adjustedRating({ ...p, rating: ratingOf(p) }, slots[i].pos)] : []));
  const rating = placedRatings.length ? Math.round((placedRatings.reduce((s, x) => s + x, 0) / placedRatings.length) * 10) / 10 : 0;
  const fromA = team.filter((p) => p && playedFor(p, a)).length;
  const fromB = team.filter((p) => p && playedFor(p, b)).length;

  useEffect(() => {
    if (!ftDone) return;
    sfx.roar();
    crowd(rating >= 86 ? "cheer" : "groan");
  }, [ftDone, rating]);

  const pick = (p: Player) => {
    if (current === null) return;
    sfx.unlock();
    sfx.lock();
    haptics.lock();
    if (!meme.player(p.name) && p.fame >= 0.8) meme.moment("hype", 0.5);
    setTeam((t) => t.map((x, i) => (i === current ? p : x)));
    setFocus(null);
  };

  const finish = () => {
    const cells: Cell[] = team.map((p, i) => (p && positionPenalty(p.pos, p.alt, slots[i].pos) === 0 ? (playedFor(p, a) ? "g" : "y") : "k"));
    const result: RunResult = {
      score: rating,
      suffix: " OVR",
      win: rating >= 86,
      headline: ratingHeadline(rating),
      subline: `${clubLabel(a)} ${fromA} · ${clubLabel(b)} ${fromB}`,
      cells,
      recap: ORDER.map((i) => {
        const p = team[i]!;
        return { left: slots[i].label, mid: playerView(p.id).short, right: playedFor(p, a) && playedFor(p, b) ? "BOTH" : playedFor(p, a) ? clubLabel(a).slice(0, 10) : clubLabel(b).slice(0, 10), good: true };
      }),
      tierRatio: (rating - 75) / 11,
    };
    onFinish(result);
  };

  // ── The two clubs land, then build.
  if (!started) {
    return (
      <div className="flex flex-1 flex-col">
        <Hud left={{ label: "COMBINED XI", value: "" }} onQuit={onQuit} />
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-8" onPointerDown={() => !clubsIn && landClubs()}>
          <span className="text-xs tracking-[0.16em] text-ink-dim">ONE XI FROM TWO CLUBS</span>
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div className="w-full">
              <HeaderTile key={`a${k}`} crit={{ kind: "club", id: a }} spinning={clubStage < 1} />
            </div>
            <span className="font-display text-[40px] text-gold">+</span>
            <div className="w-full">
              <HeaderTile key={`b${k}`} crit={{ kind: "club", id: b }} spinning={clubStage < 2} />
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-2">
            <Button variant="ghost" className="min-h-14" disabled={!clubsIn} onClick={() => { sfx.tap(); setK((x) => x + 1); }}>
              RESPIN ↻
            </Button>
            <Button variant="primary" className="min-h-14 text-base" disabled={!clubsIn} onClick={() => { sfx.unlock(); sfx.tap(); setStarted(true); }}>
              BUILD ▶
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const pitchSlots: PitchSlot[] = slots.map((slot, i) => {
    const p = team[i] ?? undefined;
    if (!p) return { slot };
    if (!done || ft <= ORDER.indexOf(i)) return { slot, player: p };
    const pen = positionPenalty(p.pos, p.alt, slot.pos);
    return { slot, player: p, value: adjustedRating({ ...p, rating: ratingOf(p) }, slot.pos), tone: pen === 0 ? "good" : "gold" };
  });

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: "RATING", value: ftDone ? <CountUp to={Math.round(rating)} duration={600} /> : "??", tone: ftDone ? "gold" : undefined }}
        right={{ label: "PICKED", value: `${used.size}/11` }}
        onQuit={onQuit}
      />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-center gap-3 text-xs font-bold">
            <ClubBadge code={a} size={22} />
            <span className="tabular">{fromA}</span>
            <span className="text-ink-dim">·</span>
            <span className="tabular">{fromB}</span>
            <ClubBadge code={b} size={22} />
          </div>
          <Pitch
            slots={pitchSlots}
            onSlot={done ? undefined : (i) => { sfx.tap(); setFocus(i); }}
            rerollable={!done}
            highlight={(i) => i === current && !done}
          />
        </div>

        <div className="flex flex-col gap-3" onPointerDown={() => done && !ftDone && landFt()}>
          {!done && current !== null ? (
            <>
              <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">
                PICK YOUR {slots[current].label} {team[current] ? "(SWAP)" : ""}
              </p>
              <div key={current} className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {choices.map((p, n) => {
                  const v = playerView(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => pick(p)}
                      style={{ animationDelay: `${n * 60}ms` }}
                      className="flex flex-col items-center gap-1.5 border-2 border-line bg-surface p-2.5 text-center transition-colors animate-land hover:border-pitch active:translate-y-px"
                    >
                      <EntityImage view={v} size={56} />
                      <span className="line-clamp-2 text-xs leading-tight font-bold">{v.short}</span>
                      <span className="flex items-center gap-1">
                        {playedFor(p, a) && <ClubBadge code={a} size={16} />}
                        {playedFor(p, b) && <ClubBadge code={b} size={16} />}
                        <span className="text-[10px] text-ink-dim">{p.pos}</span>
                      </span>
                    </button>
                  );
                })}
                {choices.length === 0 && <p className="col-span-full text-center text-sm text-ink-dim">Nobody left for this slot. Swap someone out.</p>}
              </div>
              {focus !== null && (
                <Button variant="ghost" className="min-h-11" onClick={() => setFocus(null)}>
                  BACK
                </Button>
              )}
            </>
          ) : done ? (
            <div className="flex flex-col items-center gap-4 border-2 border-line bg-surface p-5 text-center">
              <span className="text-xs tracking-[0.14em] text-ink-dim">YOUR COMBINED XI</span>
              <span className={`font-display text-[64px] leading-none ${ftDone ? "text-gold animate-land" : "text-line"}`}>{ftDone ? Math.round(rating) : "??"}</span>
              {ftDone && (
                <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
                  RESULT ▶
                </Button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
