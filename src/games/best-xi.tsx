"use client";

import { useEffect, useMemo, useState } from "react";
import { playerById, type Player } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import { adjustedRating, positionPenalty } from "@/engine/team";
import { Button } from "@/components/Button";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { Sprite } from "@/components/Pixel";
import { CountUp } from "@/components/Roll";
import { Hud } from "@/components/game/Hud";
import { Pitch, type PitchSlot } from "@/components/game/Pitch";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { BEST_XI_RESPINS, BEST_XI_SLOTS, ballonDors, bestXiCrit, bestXiRating, isRetired, ratingOf, type XiSpin } from "@/modes/best-xi";
import { matches } from "@/modes/grid";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { ratingHeadline } from "@/modes/xi";
import { HeaderTile, critLabel } from "./grid";
import { playerView } from "./view";

const fits = (p: Player, pos: string) => p.pos === pos || p.alt.includes(pos as Player["pos"]);

/** World's Best XI: each spin is a club, country, trophy or teammate. Name the best player who fits. */
export default function BestXi({ seed, modeId, onFinish, onQuit }: GameProps) {
  const only: XiSpin | undefined =
    modeId === "nation-xi" ? "nation" : modeId === "club-slot-xi" || modeId === "retired-xi" ? "club" : modeId === "era-xi" ? "era" : modeId === "letter-xi" ? "letter" : undefined;
  const retiredOnly = modeId === "retired-xi";
  const slots = BEST_XI_SLOTS;
  const [team, setTeam] = useState<(Player | null)[]>(() => slots.map(() => null));
  const [k, setK] = useState(0); // total respins used
  const [spun, setSpun] = useState(false);
  const [chosen, setChosen] = useState<Player | null>(null);
  const [miss, setMiss] = useState<{ name: string; n: number } | null>(null);
  const round = team.filter(Boolean).length;
  const done = round >= slots.length;
  const crit = useMemo(() => bestXiCrit(seed, round, k, only), [seed, round, k, only]);
  const [critStage, landCrit] = useLot(1, `${round}:${k}`, { first: 1000, active: spun && !done });
  const critIn = spun && critStage >= 1;
  const used = useMemo(() => new Set(team.filter(Boolean).map((p) => p!.id)), [team]);

  // Full time: each player's rating lands, then the team rating, then the Ballon d'Ors.
  const [ft, landFt] = useLot(slots.length + 2, "ft", { first: 500, gap: 260, active: done });
  const rating = bestXiRating(team);
  const bdo = ballonDors(team);
  const ftDone = ft >= slots.length + 2;
  useEffect(() => {
    if (!ftDone) return;
    sfx.roar();
    crowd(rating >= 85 ? "cheer" : "groan");
  }, [ftDone, rating]);

  const spin = () => {
    if (spun || done) return;
    sfx.unlock();
    sfx.tap();
    setSpun(true);
  };

  const respin = () => {
    if (!critIn || chosen || k >= BEST_XI_RESPINS) return;
    sfx.tap();
    setK((x) => x + 1);
  };

  const pick = (p: SamplePlayer) => {
    const full = (playerById(p.id) ?? p) as Player;
    if (matches(full, crit) && (!retiredOnly || isRetired(full))) {
      setChosen(full);
      sfx.correct();
      haptics.success();
      meme.player(full.name);
    } else {
      setMiss((m) => ({ name: `${playerView(full.id).short}${retiredOnly && matches(full, crit) ? " is still playing" : ""}`, n: (m?.n ?? 0) + 1 }));
      sfx.wrong();
      haptics.error();
    }
  };

  const place = (i: number) => {
    if (!chosen || team[i]) return;
    sfx.lock();
    haptics.lock();
    setTeam((t) => t.map((x, j) => (j === i ? chosen : x)));
    setChosen(null);
    setSpun(false);
    setMiss(null);
  };

  const finish = () => {
    const cells: Cell[] = team.map((p, i) => {
      if (!p) return "k";
      const pen = positionPenalty(p.pos, p.alt, slots[i].pos);
      return pen === 0 ? (ratingOf(p) >= 88 ? "y" : "g") : pen > -5 ? "g" : "r";
    });
    const result: RunResult = {
      score: rating,
      suffix: " OVR",
      win: rating >= 85,
      headline: ratingHeadline(rating),
      subline: `${bdo} Ballon d'Or${bdo === 1 ? "" : "s"} in your XI`,
      cells,
      recap: team.map((p, i) => ({
        left: slots[i].label,
        mid: p ? playerView(p.id).short : "—",
        right: p ? String(adjustedRating({ ...p, rating: ratingOf(p) }, slots[i].pos)) : "",
        good: !!p && positionPenalty(p.pos, p.alt, slots[i].pos) === 0,
      })),
      tierRatio: (rating - 70) / 15,
    };
    onFinish(result);
  };

  const pitchSlots: PitchSlot[] = slots.map((slot, i) => {
    const p = team[i] ?? undefined;
    if (!p) return { slot };
    if (!done || ft <= i) return { slot, player: p };
    const pen = positionPenalty(p.pos, p.alt, slot.pos);
    return { slot, player: p, value: adjustedRating({ ...p, rating: ratingOf(p) }, slot.pos), tone: pen === 0 ? "good" : pen <= -8 ? "bad" : "gold" };
  });

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: "RATING", value: ftDone ? <CountUp to={Math.round(rating)} duration={600} /> : "??", tone: ftDone ? "gold" : undefined }}
        right={{ label: "4-3-3", value: `${round}/11` }}
        onQuit={onQuit}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8">
        <Pitch
          slots={pitchSlots}
          onSlot={chosen ? place : undefined}
          highlight={(i) => !!chosen && !team[i] && fits(chosen, slots[i].pos)}
        />

        <div className="flex flex-col gap-3" onPointerDown={() => (spun && !critIn ? landCrit() : done && !ftDone ? landFt() : undefined)}>
          {!done ? (
            <>
              <div className="flex items-center gap-4 border-2 border-line bg-surface p-3">
                <div className="w-24 shrink-0 lg:w-32">
                  {spun ? <HeaderTile key={`${round}:${k}`} crit={crit} spinning={!critIn} /> : (
                    <div className="flex aspect-square items-center justify-center border-2 border-dashed border-line font-display text-[40px] text-line">?</div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[10px] tracking-[0.14em] text-ink-dim">SPIN {round + 1} OF 11</span>
                  <span className="text-sm font-bold">
                    {!spun ? `Spin for a ${only === "era" ? "decade" : only === "letter" ? "letter" : only ?? "club, country or trophy"}${retiredOnly ? " (retired players only)" : ""}` : critIn ? `Name the best player: ${critLabel(crit)}` : "Spinning…"}
                  </span>
                  {critIn && chosen && <span className="text-xs text-pitch">Now tap a slot for him</span>}
                </div>
              </div>

              {!spun ? (
                <Button variant="gold" block className="min-h-14 text-base" onClick={spin}>
                  SPIN ▶
                </Button>
              ) : critIn && !chosen ? (
                <>
                  <PlayerSearch onPick={pick} exclude={used} placeholder="Name the best player who fits…" />
                  {miss && (
                    <p key={miss.n} className="text-center text-xs text-red animate-shake">
                      {miss.name.endsWith("still playing") ? miss.name : `${miss.name} doesn't fit`}. Try someone else.
                    </p>
                  )}
                  <Button variant="ghost" block className="min-h-12" disabled={k >= BEST_XI_RESPINS} onClick={respin}>
                    RESPIN ({BEST_XI_RESPINS - k} LEFT)
                  </Button>
                </>
              ) : chosen ? (
                <div className="flex items-center gap-3 border-2 border-pitch bg-surface p-3 animate-land">
                  <EntityImage view={playerView(chosen.id)} size={56} ring="pitch" />
                  <div className="flex min-w-0 flex-col">
                    <span className="line-clamp-2 leading-tight font-bold">{playerView(chosen.id).short}</span>
                    <span className="text-xs text-ink-dim">{chosen.pos}{chosen.alt.length ? ` · also ${chosen.alt.join("/")}` : ""}</span>
                  </div>
                  <Button variant="ghost" className="ml-auto min-h-11 text-xs" onClick={() => setChosen(null)}>
                    CHANGE
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex flex-col items-center gap-4 border-2 border-line bg-surface p-5 text-center">
              <span className="text-xs tracking-[0.14em] text-ink-dim">FULL TIME</span>
              <div className="flex items-center gap-6">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] tracking-[0.14em] text-ink-dim">RATING</span>
                  <span className={`font-display text-[56px] leading-none ${ft > slots.length ? "text-gold animate-land" : "text-line"}`}>
                    {ft > slots.length ? Math.round(rating) : "??"}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Sprite name="goldball" scale={3} />
                  <span className={`font-display text-[32px] leading-none ${ftDone ? "text-gold animate-land" : "text-line"}`}>{ftDone ? `×${bdo}` : "?"}</span>
                </div>
              </div>
              {ftDone && (
                <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
                  RESULT ▶
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
