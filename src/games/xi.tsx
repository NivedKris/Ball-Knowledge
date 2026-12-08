"use client";

import { useEffect, useMemo, useState } from "react";
import type { SamplePlayer } from "@/data/players.sample";
import { FORMATIONS, adjustedRating, positionPenalty } from "@/engine/team";
import { Button } from "@/components/Button";
import { Hud } from "@/components/game/Hud";
import { Pitch, type PitchSlot } from "@/components/game/Pitch";
import { CountUp } from "@/components/Roll";
import { LotReel, useLot } from "@/components/Lot";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { FORMATION_NAMES, anyPairs, chaosPick, draftQueue, formationFor, keepPairs, rate, ratingHeadline } from "@/modes/xi";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { playerView } from "./view";

type Kind = "chaos" | "draft" | "keep" | "worst" | "tall";
const KIND: Record<string, Kind> = { "chaos-xi": "chaos", "blind-draft": "draft", "keep-ditch": "keep", "worst-xi": "worst", "tallest-xi": "tall" };
const REROLLS = 3;
const PLAYER_FACTS: LotFact[] = ["nation", "club", "pos"];
const CHAOS_FACTS: LotFact[] = ["nation", "club"];
const FORMATION_DECOYS = FORMATION_NAMES.map((label) => ({ label }));

const posLabel = (p: SamplePlayer) => (p.alt.length ? `${p.pos} · also ${p.alt.join("/")}` : p.pos);

const avgHeight = (team: (SamplePlayer | null)[]) => {
  const ps = team.filter(Boolean) as SamplePlayer[];
  return ps.length ? Math.round((ps.reduce((s, p) => s + p.height, 0) / ps.length) * 10) / 10 : 0;
};

/** Chaos XI, Blind Draft, Keep or Ditch, Worst XI, Tallest XI. */
export default function XiGame({ modeId, seed, onFinish, onQuit }: GameProps) {
  const kind = KIND[modeId];
  const formation = useMemo(() => (kind === "tall" ? { name: "4-4-2", slots: FORMATIONS["4-4-2"] } : formationFor(seed, kind)), [kind, seed]);
  const slots = formation.slots;
  const [team, setTeam] = useState<(SamplePlayer | null)[]>(() => slots.map(() => null));
  const [step, setStep] = useState(0); // players placed / slots spun
  const [rerolls, setRerolls] = useState(REROLLS);
  const [rerollCount, setRerollCount] = useState<number[]>(() => slots.map(() => 0));
  const [revealed, setRevealed] = useState(false);
  // The formation is drawn first (Tallest XI is always 4-4-2).
  // Stage 1: it lands; stage 2: a beat to read it, then play starts.
  const [fStage, landFormation] = useLot(2, `${seed}:formation`, { first: 1100, gap: 750, active: kind !== "tall", silentLast: true });
  const ready = kind === "tall" || fStage >= 2;

  const queue = useMemo(() => (kind === "draft" || kind === "worst" ? draftQueue(seed, kind) : []), [kind, seed]);
  const pairs = useMemo(() => (kind === "keep" ? keepPairs(seed, slots) : kind === "tall" ? anyPairs(seed, "tall") : []), [kind, seed, slots]);

  const full = team.every(Boolean);
  const rating = rate(team, slots);
  const height = avgHeight(team);
  const hiddenStats = kind !== "chaos";
  const showScores = !hiddenStats || revealed;
  const score = kind === "tall" ? height : rating;

  // Reveal at the end for hidden-stat modes.
  useEffect(() => {
    if (!full || !hiddenStats || revealed) return;
    const t = window.setTimeout(() => {
      setRevealed(true);
      sfx.roar();
      crowd(kind === "worst" ? (rating <= 60 ? "cheer" : "groan") : rating >= 85 || height >= 185 ? "cheer" : "groan");
    }, 500);
    return () => clearTimeout(t);
  }, [full, hiddenStats, revealed, kind, rating, height]);

  const place = (i: number, p: SamplePlayer) => {
    setTeam((t) => t.map((x, j) => (j === i ? p : x)));
    setStep((s) => s + 1);
    sfx.lock();
    haptics.lock();
  };

  // ── Chaos XI: spin the next slot, or reroll a filled one. The lot lands country → club → player.
  const used = new Set(team.filter(Boolean).map((p) => p!.id));
  const [pending, setPending] = useState<{ i: number; p: SamplePlayer; k: number; reroll: boolean; n: number } | null>(null);
  const [lastChaos, setLastChaos] = useState<{ i: number; p: SamplePlayer; n: number } | null>(null);
  const [chaosStage, landChaos] = useLot(lotSteps(CHAOS_FACTS), pending?.n ?? 0, { first: 350, gap: 420, active: !!pending });
  const rolling = !!pending;
  const spinChaos = (i: number, reroll = false) => {
    if (pending || !ready) return;
    sfx.unlock();
    const k = reroll ? rerollCount[i] + 1 : 0;
    const p = chaosPick(seed, i, k, used);
    setPending({ i, p, k, reroll, n: (lastChaos?.n ?? 0) + 1 });
  };
  useEffect(() => {
    if (!pending || chaosStage < lotSteps(CHAOS_FACTS)) return;
    const t = window.setTimeout(() => {
      const { i, p, k, reroll, n } = pending;
      setPending(null);
      setLastChaos({ i, p, n });
      if (reroll) {
        setTeam((t) => t.map((x, j) => (j === i ? p : x)));
        setRerollCount((c) => c.map((x, j) => (j === i ? k : x)));
        setRerolls((r) => r - 1);
      } else place(i, p);
    }, 450);
    return () => clearTimeout(t);
  }, [pending, chaosStage]);

  const current: SamplePlayer | null = ready && (kind === "draft" || kind === "worst") ? (queue[step] ?? null) : null;
  const pair = ready && (kind === "keep" || kind === "tall") ? (pairs[step] ?? null) : null;
  // Each new arrival (draft player or keep/ditch pair) lands fact by fact.
  const [arrival, landArrival] = useLot(lotSteps(PLAYER_FACTS), `${step}`, { first: 300, gap: 380, active: !!current || !!pair });
  const arrived = arrival >= lotSteps(PLAYER_FACTS);
  const target = kind === "keep" || kind === "tall" ? step : kind === "chaos" ? step : -1;

  const finish = () => {
    const cells: Cell[] = team.map((p, i) => {
      if (!p) return "k";
      if (kind === "tall") return p.height >= 185 ? "g" : "k";
      const pen = positionPenalty(p.pos, p.alt, slots[i].pos);
      return pen === 0 ? "g" : pen > -5 ? "y" : "r";
    });
    const win = kind === "worst" ? rating <= 60 : kind === "tall" ? height >= 185 : rating >= 85;
    const headline =
      kind === "worst" ? (rating <= 50 ? "WORST EVER" : rating <= 60 ? "SHOCKING" : "TOO GOOD") : kind === "tall" ? (height >= 188 ? "SKYSCRAPERS" : height >= 183 ? "TALL BOYS" : "SHORT KINGS") : ratingHeadline(rating);
    const result: RunResult = {
      score: kind === "tall" ? height : rating,
      suffix: kind === "tall" ? " CM" : " OVR",
      win,
      headline,
      subline: kind === "tall" ? "Average height of your XI" : `${formation.name} · ${kind === "worst" ? "lowest wins" : "team rating"}`,
      cells,
      recap: team.map((p, i) => ({
        left: slots[i].label,
        mid: p ? playerView(p.id).short : "—",
        right: p ? (kind === "tall" ? `${p.height}` : `${adjustedRating(p, slots[i].pos)}`) : "",
        good: !!p && positionPenalty(p.pos, p.alt, slots[i].pos) === 0,
      })),
      tierRatio: kind === "worst" ? (100 - rating) / 40 : kind === "tall" ? (height - 170) / 15 : (rating - 70) / 15,
    };
    onFinish(result);
  };

  const pitchSlots: PitchSlot[] = slots.map((slot, i) => {
    const p = team[i] ?? undefined;
    if (!p) return { slot };
    if (!showScores) return { slot, player: p };
    if (kind === "tall") return { slot, player: p, value: p.height, tone: p.height >= 185 ? "good" : undefined };
    const pen = positionPenalty(p.pos, p.alt, slot.pos);
    return { slot, player: p, value: adjustedRating(p, slot.pos), tone: pen === 0 ? "good" : pen <= -8 ? "bad" : "gold" };
  });

  const canPlaceAt = (i: number) => !team[i] && !!current && arrived;
  const hint = !ready
    ? "DRAWING YOUR FORMATION…"
    : kind === "chaos"
      ? !full
        ? "SPIN EVERY SLOT"
        : rerolls > 0
          ? `TAP A PLAYER TO REROLL · ${rerolls} LEFT`
          : "NO REROLLS LEFT"
      : kind === "draft" || kind === "worst"
        ? current
          ? kind === "worst"
            ? "PLACE HIM WHERE HE'LL BE WORST"
            : "TAP A SLOT FOR HIM"
          : ""
        : pair
          ? kind === "tall"
            ? "KEEP THE TALLER ONE"
            : `${slots[step].label}: KEEP ONE, DITCH ONE`
          : "";

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{
          label: kind === "tall" ? "HEIGHT" : "RATING",
          value: showScores && step > 0 ? <CountUp key={`${score}-${revealed}`} to={Math.round(score)} duration={500} /> : "??",
          tone: showScores ? "gold" : undefined,
        }}
        right={{ label: kind === "tall" ? "KEPT" : ready ? formation.name : "· · ·", value: `${step}/11` }}
        onQuit={onQuit}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8">
        <div className={`relative transition-opacity ${ready ? "" : "opacity-40"}`}>
        {!ready && (
          <button
            type="button"
            onClick={landFormation}
            aria-label="Skip the formation draw"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2"
          >
            <span className="text-xs tracking-[0.14em] text-ink-dim">FORMATION</span>
            <LotReel face={{ label: formation.name }} spinning={fStage < 1} decoys={FORMATION_DECOYS} className="font-display text-[56px] leading-none text-ink lg:text-[80px]" />
          </button>
        )}
        <Pitch
          slots={pitchSlots}
          onSlot={
            kind === "chaos"
              ? (i) => (full && rerolls > 0 && !pending ? spinChaos(i, true) : undefined)
              : current
                ? (i) => canPlaceAt(i) && place(i, current)
                : undefined
          }
          highlight={(i) => (kind === "chaos" ? i === target && !full : kind === "keep" || kind === "tall" ? i === target : !!current && !team[i] && current.pos === slots[i].pos)}
          rerollable={kind === "chaos" && full && rerolls > 0 && !pending}
        />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">{hint}</p>

          {kind === "chaos" && ready && (pending || lastChaos || !full) && (
            <div
              className={`flex min-h-[120px] items-center border-2 bg-surface p-3 ${pending ? "border-line" : "border-pitch"}`}
              onPointerDown={() => pending && landChaos()}
            >
              {pending || lastChaos ? (
                <LotCard
                  key={(pending ?? lastChaos)!.n}
                  view={playerView((pending ?? lastChaos)!.p.id)}
                  facts={CHAOS_FACTS}
                  stage={pending ? chaosStage : lotSteps(CHAOS_FACTS)}
                  className="w-full"
                >
                  <span className="text-xs text-pitch">→ {slots[(pending ?? lastChaos)!.i].label}</span>
                </LotCard>
              ) : (
                <span className="w-full text-center text-sm text-ink-dim">
                  {slots[step].label} · slot {step + 1} of 11
                </span>
              )}
            </div>
          )}

          {current && (
            <div key={current.id} className={`border-2 bg-surface p-3 ${arrived ? "border-pitch" : "border-line"}`} onPointerDown={() => !arrived && landArrival()}>
              <LotCard view={playerView(current.id)} pos={posLabel(current)} facts={PLAYER_FACTS} stage={arrival} />
            </div>
          )}

          {pair && (
            <div key={step} className="grid grid-cols-2 gap-2" onPointerDown={() => !arrived && landArrival()}>
              {pair.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!arrived}
                  onClick={() => {
                    sfx.unlock();
                    place(step, p);
                  }}
                  className={`flex flex-col gap-2 border-2 bg-surface p-3 text-left transition-colors active:translate-y-px ${arrived ? "border-line hover:border-pitch" : "border-line"}`}
                >
                  <LotCard view={playerView(p.id)} pos={posLabel(p)} facts={PLAYER_FACTS} stage={arrival} size={48} className="flex-col items-start! gap-2!" />
                  <span className={`mt-auto self-center border px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] ${arrived ? "border-pitch text-pitch" : "border-line text-ink-dim"}`}>KEEP</span>
                </button>
              ))}
            </div>
          )}

          {kind === "chaos" && !full && (
            <Button variant="gold" block className="min-h-14 text-base" disabled={rolling || !ready} onClick={() => spinChaos(step)}>
              SPIN {slots[step].label} ▶
            </Button>
          )}

          {full && (hiddenStats ? revealed : true) && (
            <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
              FULL TIME ▶
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
