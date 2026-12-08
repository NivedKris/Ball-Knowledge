"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { LotReel, useLot, type LotFace } from "@/components/Lot";
import { Roll } from "@/components/Roll";
import { clubInfo, clubLabel, nationInfo, nationLabel } from "@/data/db";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { POSITION_NAMES } from "@/modes/career";
import { ATTR_LABELS, CARD_POSITIONS, bigClubs, cardTier, rollCard, rollTransfer, transferHeadline } from "@/modes/my-card";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { lotDecoys } from "./view";

const SPIN_MS = 1000;
const POS_DECOYS: LotFace[] = CARD_POSITIONS.map((p) => ({ label: POSITION_NAMES[p].toUpperCase() }));

/**
 * Tap-to-spin: each tap spins the next lot until it lands.
 * Returns how many lots have landed, whether one is spinning, and the tap handler.
 */
function useTapLots(count: number) {
  const [asked, setAsked] = useState(0); // lots started
  const [stage, land] = useLot(1, asked, { first: SPIN_MS, active: asked > 0 });
  const landedCount = asked === 0 ? 0 : asked - 1 + (stage >= 1 ? 1 : 0);
  const spinning = asked > landedCount;
  const tap = () => {
    if (spinning) return land();
    if (asked >= count) return;
    sfx.unlock();
    sfx.tap();
    setAsked((a) => a + 1);
  };
  return { landed: landedCount, spinning, tap, asked };
}

export default function MyCardGame(props: GameProps) {
  return props.modeId === "transfer-window" ? <TransferWindow {...props} /> : <YourCard {...props} />;
}

// ── Your Card

const CARD_STEPS = ["COUNTRY", "POSITION", "CLUB", "STATS"] as const;
const TIER_BORDER: Record<string, string> = { icon: "border-gold", gold: "border-gold", silver: "border-ink", bronze: "border-red" };

function YourCard({ seed, onFinish, onQuit }: GameProps) {
  const card = useMemo(() => rollCard(seed), [seed]);
  const lots = useTapLots(3);
  const d = lotDecoys();
  const labels = ATTR_LABELS(card.pos);
  const values = [card.attrs.pac, card.attrs.sho, card.attrs.pas, card.attrs.dri, card.attrs.def, card.attrs.phy];
  // After the club lands, one more tap lands the six stats, then the overall.
  const [statsAsked, setStatsAsked] = useState(false);
  const [statStage, landStats] = useLot(7, "stats", { first: 300, gap: 330, active: statsAsked });
  const done = statStage >= 7;
  const tier = cardTier(card.rating);

  useEffect(() => {
    if (!done) return;
    if (card.rating >= 80) {
      sfx.roar();
      crowd("cheer");
    }
  }, [done, card.rating]);

  const next = () => {
    if (lots.landed < 3 || lots.spinning) return lots.tap();
    if (!statsAsked) {
      sfx.tap();
      return setStatsAsked(true);
    }
    if (!done) return landStats();
  };

  const finish = () => {
    const cells: Cell[] = values.map((v) => (v >= 80 ? "g" : v >= 65 ? "y" : "k"));
    const result: RunResult = {
      score: card.rating,
      suffix: " OVR",
      win: card.rating >= 80,
      headline: tier.label,
      subline: `${POSITION_NAMES[card.pos]} · ${clubLabel(card.club)} · ${nationLabel(card.nation)}`,
      cells,
      recap: labels.map((l, i) => ({ left: l, mid: "", right: String(values[i]), good: values[i] >= 80 })),
      tierRatio: card.rating / 80,
    };
    onFinish(result);
  };

  const step = lots.landed < 3 ? lots.landed : 3;
  const spinningAt = (i: number) => lots.asked === i + 1 && lots.spinning;
  const landedAt = (i: number) => lots.landed > i;

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-10" onPointerDown={() => (lots.spinning || (statsAsked && !done)) && next()}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] tracking-[0.16em] text-ink-dim">YOUR CARD</span>
        <button type="button" onClick={onQuit} aria-label="Quit" className="-mr-2 inline-flex size-10 items-center justify-center text-ink-dim hover:text-red">
          ✕
        </button>
      </div>

      {/* The card */}
      <div className={`flex flex-col gap-4 border-4 bg-surface p-5 transition-colors ${done ? TIER_BORDER[tier.id] : "border-line"}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col">
            <span className={`font-display text-[64px] leading-none tabular ${done ? "text-gold animate-land" : "text-line"}`}>{done ? card.rating : "??"}</span>
            <span className={`font-pixel text-[14px] ${landedAt(1) ? "text-pitch" : "text-line"}`}>{landedAt(1) ? card.pos : "—"}</span>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-[10px] tracking-[0.14em] text-ink-dim">{done ? tier.label : "CARD"}</span>
            {landedAt(2) && <ClubBadge code={card.club} size={44} className="animate-land" />}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-y border-line py-3 text-sm">
          <FactRow label="COUNTRY">
            {spinningAt(0) || landedAt(0) ? (
              <LotReel face={{ label: nationLabel(card.nation), img: nationInfo(card.nation)?.flag ?? null, kind: "flag" }} spinning={spinningAt(0)} decoys={d.nations} size={18} />
            ) : (
              <Q />
            )}
          </FactRow>
          <FactRow label="POSITION">
            {spinningAt(1) || landedAt(1) ? <LotReel face={{ label: POSITION_NAMES[card.pos].toUpperCase() }} spinning={spinningAt(1)} decoys={POS_DECOYS} /> : <Q />}
          </FactRow>
          <FactRow label="CLUB">
            {spinningAt(2) || landedAt(2) ? (
              <LotReel face={{ label: clubLabel(card.club), img: clubInfo(card.club)?.crest ?? null, kind: "crest" }} spinning={spinningAt(2)} decoys={d.clubs} size={18} />
            ) : (
              <Q />
            )}
          </FactRow>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-2">
          {labels.map((l, i) => {
            const on = statStage > i;
            return (
              <div key={l} className="flex items-baseline justify-between">
                <span className="text-xs tracking-[0.14em] text-ink-dim">{l}</span>
                {statsAsked && !on ? (
                  <Roll value="00" rolling pool={["42", "67", "88", "73", "91", "55", "79"]} className="font-display text-[28px] leading-none text-ink-dim" />
                ) : (
                  <span key={on ? "v" : "q"} className={`font-display text-[28px] leading-none tabular ${on ? (values[i] >= 80 ? "text-pitch animate-land" : "text-ink animate-land") : "text-line"}`}>
                    {on ? values[i] : "–"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-auto bg-bg/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:bg-transparent lg:px-0">
        {done ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
            SEE MY CARD ▶
          </Button>
        ) : (
          <Button variant="gold" block kbd="SPACE" className="min-h-16 text-lg" disabled={lots.spinning || (statsAsked && !done)} onClick={next}>
            {lots.spinning || (statsAsked && !done) ? "…" : `SPIN ${CARD_STEPS[step]}`} ▶
          </Button>
        )}
      </div>
      <SpaceKey onPress={done ? finish : next} />
    </div>
  );
}

// ── Transfer Window

const TRANSFER_STEPS = ["THE CLUB", "THE FEE", "THE CONTRACT"] as const;
const FEE_POOL = ["€12M", "€85M", "€140M", "€4M", "€222M", "€60M", "€33M", "€100M"];

function TransferWindow({ seed, onFinish, onQuit }: GameProps) {
  const t = useMemo(() => rollTransfer(seed), [seed]);
  const lots = useTapLots(2);
  const [contractAsked, setContractAsked] = useState(false);
  const [cStage, landContract] = useLot(4, "contract", { first: 400, gap: 450, active: contractAsked });
  const done = cStage >= 4;
  const headline = transferHeadline(t.fee);
  const clubs = useMemo(
    () => bigClubs().map((id) => ({ label: clubLabel(id), img: clubInfo(id)?.crest ?? null, kind: "crest" as const })),
    [],
  );

  useEffect(() => {
    if (!done) return;
    sfx.roar();
    crowd("cheer");
    haptics.win();
  }, [done]);

  useEffect(() => {
    if (lots.landed >= 2) sfx[t.fee >= 80 ? "correct" : "lock"]();
  }, [lots.landed, t.fee]);

  const next = () => {
    if (lots.landed < 2 || lots.spinning) return lots.tap();
    if (!contractAsked) {
      sfx.tap();
      return setContractAsked(true);
    }
    if (!done) return landContract();
  };

  const finish = () => {
    const result: RunResult = {
      score: t.fee,
      suffix: "M €",
      win: t.fee >= 80,
      headline,
      subline: `${clubLabel(t.club)} · ${t.years} years · #${t.number}`,
      cells: [t.fee >= 80 ? "y" : t.fee >= 30 ? "g" : "k"],
      recap: [
        { left: "FEE", mid: "", right: `€${t.fee}m`, good: t.fee >= 80 },
        { left: "WAGE", mid: "", right: `€${t.wage}k/wk`, good: t.wage >= 200 },
        { left: "DEAL", mid: "", right: `${t.years} years`, good: false },
        { left: "SHIRT", mid: "", right: `#${t.number}`, good: [7, 9, 10].includes(t.number) },
      ],
      tierRatio: t.fee / 80,
    };
    onFinish(result);
  };

  const step = Math.min(lots.landed, 2);
  const busy = lots.spinning || (contractAsked && !done);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-10" onPointerDown={() => busy && next()}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] tracking-[0.16em] text-ink-dim">TRANSFER WINDOW · DEADLINE DAY</span>
        <button type="button" onClick={onQuit} aria-label="Quit" className="-mr-2 inline-flex size-10 items-center justify-center text-ink-dim hover:text-red">
          ✕
        </button>
      </div>

      <div className={`flex flex-col items-center gap-5 border-2 bg-surface p-6 text-center ${done ? "border-gold" : "border-line"}`}>
        <span className="text-xs tracking-[0.14em] text-ink-dim">YOU&apos;RE SIGNING FOR</span>
        {lots.asked >= 1 ? (
          lots.landed >= 1 ? (
            <span className="flex flex-col items-center gap-2 animate-land">
              <ClubBadge code={t.club} size={96} />
              <span className="text-xl font-bold">{clubLabel(t.club)}</span>
            </span>
          ) : (
            <LotReel face={{ label: clubLabel(t.club) }} spinning decoys={clubs} size={40} className="min-h-[132px] items-center text-lg font-bold" />
          )
        ) : (
          <span className="flex min-h-[132px] items-center font-display text-[72px] text-line">?</span>
        )}

        <div className="flex flex-col items-center gap-1">
          <span className="text-[10px] tracking-[0.14em] text-ink-dim">FEE</span>
          {lots.asked >= 2 ? (
            <Roll value={`€${t.fee}M`} rolling={lots.landed < 2} pool={FEE_POOL} onTick={sfx.tick} className={`font-display text-[56px] leading-none ${lots.landed >= 2 ? (t.fee >= 80 ? "text-gold" : "text-ink") : "text-ink-dim"}`} />
          ) : (
            <span className="font-display text-[56px] leading-none text-line">€??</span>
          )}
        </div>

        <div className="grid w-full grid-cols-3 gap-2 border-t border-line pt-4">
          <Term label="YEARS" value={String(t.years)} on={cStage >= 1} asked={contractAsked} />
          <Term label="WAGE / WK" value={`€${t.wage}K`} on={cStage >= 2} asked={contractAsked} />
          <Term label="SHIRT" value={`#${t.number}`} on={cStage >= 3} asked={contractAsked} />
        </div>

        {done && <span className="font-pixel text-[22px] leading-tight text-gold animate-land">{headline}!</span>}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-auto bg-bg/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:bg-transparent lg:px-0">
        {done ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
            ANNOUNCE IT ▶
          </Button>
        ) : (
          <Button variant="gold" block kbd="SPACE" className="min-h-16 text-lg" disabled={busy} onClick={next}>
            {busy ? "…" : `SPIN ${TRANSFER_STEPS[contractAsked ? 2 : step]}`} ▶
          </Button>
        )}
      </div>
      <SpaceKey onPress={done ? finish : next} />
    </div>
  );
}

// ── bits

function FactRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-3">
      <span className="text-[10px] tracking-[0.14em] text-ink-dim">{label}</span>
      <span className="flex min-w-0 justify-end font-bold">{children}</span>
    </div>
  );
}

const Q = () => <span className="font-display text-[22px] leading-none text-line">?</span>;

function Term({ label, value, on, asked }: { label: string; value: string; on: boolean; asked: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[10px] tracking-[0.12em] text-ink-dim">{label}</span>
      {asked && !on ? (
        <Roll value={value} rolling pool={["2", "€90K", "#7", "5", "€300K", "#99"]} className="font-display text-[26px] leading-none text-ink-dim" />
      ) : (
        <span key={on ? "v" : "q"} className={`font-display text-[26px] leading-none ${on ? "text-ink animate-land" : "text-line"}`}>
          {on ? value : "?"}
        </span>
      )}
    </div>
  );
}

/** Space / Enter for the main action on desktop. */
function SpaceKey({ onPress }: { onPress: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      // A focused button handles its own key press.
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      onPress();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPress]);
  return null;
}
