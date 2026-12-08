"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { Player } from "@/data/db";
import { Button } from "@/components/Button";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { Hud } from "@/components/game/Hud";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { ODD_LIVES, SPIN_GRID_BINS, SPIN_GRID_LIVES, cellChoices, fitsCell, oddRound, spinQueue } from "@/modes/easy-grid";
import { makeGrid, matches, type Grid } from "@/modes/grid";
import type { Cell, GameProps, RunResult } from "@/modes/types";
import { HeaderTile, critLabel } from "./grid";
import { playerView } from "./view";

export default function EasyGridGame(props: GameProps) {
  if (props.modeId === "odd-one-out") return <OddOneOut {...props} />;
  if (props.modeId === "grid-spin") return <SpinGrid {...props} />;
  return <EasyGrid {...props} />;
}

// ── Shared board

type CellState = { player: Player; ok: boolean } | null;

function Board({
  grid,
  landed,
  cells,
  selected,
  canTap,
  onTap,
  corner,
}: {
  grid: Grid;
  landed: number;
  cells: CellState[];
  selected?: number | null;
  canTap: (i: number) => boolean;
  onTap: (i: number) => void;
  corner: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-4 gap-1 lg:gap-1.5">
      <div className="flex aspect-square items-center justify-center border-2 border-line bg-bg p-1 text-center">{corner}</div>
      {grid.cols.map((c, i) => (
        <HeaderTile key={`c${i}`} crit={c} spinning={landed <= i} />
      ))}
      {grid.rows.map((r, ri) => (
        <Fragment key={`r${ri}`}>
          <HeaderTile crit={r} spinning={landed <= 3 + ri} />
          {grid.cols.map((c, ci) => {
            const i = ri * 3 + ci;
            const f = cells[i];
            const tappable = landed >= 6 && canTap(i);
            return (
              <button
                key={i}
                type="button"
                disabled={!tappable}
                onClick={() => onTap(i)}
                aria-label={f ? `${critLabel(r)} and ${critLabel(c)}: ${f.player.name}` : `${critLabel(r)} and ${critLabel(c)}, empty`}
                className={`relative flex aspect-square flex-col items-center justify-center gap-0.5 overflow-hidden border-2 p-1 transition-colors ${
                  f
                    ? `${f.ok ? "border-pitch" : "border-red"} bg-surface animate-land`
                    : selected === i
                      ? "border-gold bg-surface"
                      : tappable
                        ? "border-pitch/70 bg-surface hover:border-pitch"
                        : "border-line bg-surface"
                } ${landed < 6 ? "opacity-40" : ""}`}
              >
                {f ? (
                  <>
                    <span className="lg:hidden">
                      <EntityImage view={playerView(f.player.id)} size={46} ring={f.ok ? "pitch" : "red"} />
                    </span>
                    <span className="hidden lg:block">
                      <EntityImage view={playerView(f.player.id)} size={84} ring={f.ok ? "pitch" : "red"} />
                    </span>
                    <span className={`line-clamp-2 w-full text-center text-[8px] leading-tight font-bold break-words lg:text-xs ${f.ok ? "" : "text-red line-through"}`}>
                      {playerView(f.player.id).short}
                    </span>
                  </>
                ) : (
                  <span className={`font-display text-[28px] lg:text-[40px] ${selected === i ? "text-gold" : tappable ? "text-pitch" : "text-line"}`}>
                    {selected === i ? "?" : "+"}
                  </span>
                )}
              </button>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}

const Corner = ({ top, bottom }: { top: string; bottom: string }) => (
  <span className="font-pixel text-[10px] leading-tight text-pitch lg:text-[13px]">
    {top}
    <br />
    {bottom}
  </span>
);

function gridResult(cells: CellState[], grid: Grid, title: string): RunResult {
  const right = cells.filter((c) => c?.ok).length;
  return {
    score: right,
    suffix: "/9",
    win: right >= 7,
    headline: right === 9 ? "PERFECT" : right >= 7 ? "BALL KNOWER" : right >= 4 ? "GETTING THERE" : "ROOKIE",
    subline: title,
    cells: cells.map((c): Cell => (c ? (c.ok ? "g" : "r") : "k")),
    recap: cells.map((c, i) => ({
      left: `${critLabel(grid.rows[Math.floor(i / 3)]).slice(0, 3)}×${critLabel(grid.cols[i % 3]).slice(0, 3)}`,
      mid: c ? playerView(c.player.id).short : "—",
      right: c ? (c.ok ? "✓" : "✗") : "",
      good: !!c?.ok,
    })),
    tierRatio: right / 7,
  };
}

// ── Easy Grid: tap a cell, pick 1 of 4 faces.

function EasyGrid({ seed, onFinish, onQuit }: GameProps) {
  const grid = useMemo(() => makeGrid(seed, true), [seed]);
  const [cells, setCells] = useState<CellState[]>(() => Array(9).fill(null));
  const [selected, setSelected] = useState<number | null>(null);
  const [landed, landAll] = useLot(6, seed, { first: 450, gap: 380 });
  const choices = useMemo(() => (selected === null ? null : cellChoices(seed, grid, selected)), [seed, grid, selected]);
  const done = cells.every(Boolean);
  const right = cells.filter((c) => c?.ok).length;

  useEffect(() => {
    if (!done) return;
    sfx.roar();
    crowd(right >= 7 ? "cheer" : "groan");
  }, [done, right]);

  const choose = (p: Player) => {
    if (selected === null || !choices) return;
    const ok = p.id === choices.answer;
    setCells((c) => c.map((x, i) => (i === selected ? { player: ok ? p : (choices.options.find((o) => o.id === choices.answer) as Player), ok } : x)));
    if (ok) {
      sfx.correct();
      haptics.success();
      meme.player(p.name);
    } else {
      sfx.wrong();
      haptics.error();
    }
    setSelected(null);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "RIGHT", value: `${right}/9`, tone: "pitch" }} right={{ label: "LEFT", value: cells.filter((c) => !c).length }} onQuit={onQuit} />
      <div
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8"
        onPointerDown={() => landed < 6 && landAll()}
      >
        <Board
          grid={grid}
          landed={landed}
          cells={cells}
          selected={selected}
          canTap={(i) => !cells[i]}
          onTap={(i) => {
            sfx.unlock();
            sfx.tap();
            setSelected(selected === i ? null : i);
          }}
          corner={<Corner top="EASY" bottom="GRID" />}
        />
        <div className="flex flex-col gap-3">
          {landed < 6 ? (
            <p className="text-center text-xs tracking-[0.14em] text-ink-dim">DRAWING THE GRID…</p>
          ) : done ? (
            <Button variant="primary" block className="min-h-16 text-lg" onClick={() => onFinish(gridResult(cells, grid, "Easy Grid: pick the one who fits"))}>
              RESULT ▶
            </Button>
          ) : selected !== null && choices ? (
            <div className="flex flex-col gap-2">
              <p className="text-center text-xs font-bold tracking-[0.1em]">
                <span className="text-gold">{critLabel(grid.rows[Math.floor(selected / 3)])}</span>
                <span className="text-ink-dim"> × </span>
                <span className="text-gold">{critLabel(grid.cols[selected % 3])}</span>
              </p>
              <div key={selected} className="grid grid-cols-2 gap-2">
                {choices.options.map((p) => {
                  const v = playerView(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => choose(p)}
                      className="flex flex-col items-center gap-2 border-2 border-line bg-surface p-3 text-center transition-colors animate-land hover:border-pitch active:translate-y-px"
                    >
                      <EntityImage view={v} size={64} />
                      <span className="line-clamp-2 text-sm leading-tight font-bold">{v.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">TAP A CELL · PICK WHO FITS BOTH</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Spin Grid: each player lands; put him in a cell he fits, or bin him.

const SPIN_FACTS: LotFact[] = ["nation", "pos"];

function SpinGrid({ seed, onFinish, onQuit }: GameProps) {
  const grid = useMemo(() => makeGrid(seed, true), [seed]);
  const queue = useMemo(() => spinQueue(seed, grid), [seed, grid]);
  const [cells, setCells] = useState<CellState[]>(() => Array(9).fill(null));
  const [n, setN] = useState(0);
  const [lives, setLives] = useState(SPIN_GRID_LIVES);
  const [bins, setBins] = useState(SPIN_GRID_BINS);
  const [flash, setFlash] = useState<{ cell: number; k: number } | null>(null);
  const [landed, landAll] = useLot(6, seed, { first: 450, gap: 380 });
  const current = landed >= 6 ? (queue[n] ?? null) : null;
  const [arrival, landArrival] = useLot(lotSteps(SPIN_FACTS), n, { first: 300, gap: 380, active: !!current });
  const arrived = arrival >= lotSteps(SPIN_FACTS);
  const filledCount = cells.filter(Boolean).length;
  const done = landed >= 6 && (filledCount === 9 || lives <= 0 || !current);

  useEffect(() => {
    if (!done) return;
    sfx.roar();
    crowd(filledCount === 9 ? "cheer" : "groan");
  }, [done, filledCount]);

  const place = (i: number) => {
    if (!current || !arrived || cells[i]) return;
    sfx.unlock();
    if (fitsCell(current, grid, i)) {
      setCells((c) => c.map((x, j) => (j === i ? { player: current, ok: true } : x)));
      sfx.correct();
      haptics.success();
      meme.player(current.name);
    } else {
      setLives((l) => l - 1);
      setFlash((f) => ({ cell: i, k: (f?.k ?? 0) + 1 }));
      sfx.wrong();
      haptics.error();
    }
    setN((x) => x + 1);
  };

  const bin = () => {
    if (!current || !arrived || bins <= 0) return;
    sfx.tap();
    setBins((b) => b - 1);
    setN((x) => x + 1);
  };

  const finish = () => {
    const result = gridResult(cells, grid, `Spin Grid · ${lives} ${lives === 1 ? "life" : "lives"} left`);
    onFinish(result);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud
        left={{ label: "LIVES", value: "♥".repeat(Math.max(0, lives)) + "♡".repeat(SPIN_GRID_LIVES - Math.max(0, lives)), tone: "red" }}
        right={{ label: "FILLED", value: `${filledCount}/9` }}
        onQuit={onQuit}
      />
      <div
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-8 lg:pt-8"
        onPointerDown={() => (landed < 6 ? landAll() : current && !arrived ? landArrival() : undefined)}
      >
        <div key={flash?.k ?? 0} className={flash ? "animate-shake" : ""}>
          <Board grid={grid} landed={landed} cells={cells} canTap={(i) => !cells[i] && arrived && !!current} onTap={place} corner={<Corner top="SPIN" bottom="GRID" />} />
        </div>
        <div className="flex flex-col gap-3">
          {landed < 6 ? (
            <p className="text-center text-xs tracking-[0.14em] text-ink-dim">DRAWING THE GRID…</p>
          ) : done ? (
            <div className="flex flex-col items-center gap-3 border-2 border-line bg-surface p-5 text-center">
              <span className="font-pixel text-[20px] text-gold animate-land">{filledCount}/9</span>
              <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
                RESULT ▶
              </Button>
            </div>
          ) : current ? (
            <>
              <div className={`border-2 bg-surface p-3 ${arrived ? "border-pitch" : "border-line"}`}>
                <LotCard key={n} view={playerView(current.id)} pos={current.pos} facts={SPIN_FACTS} stage={arrival} />
              </div>
              <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">{arrived ? "TAP A CELL HE FITS" : "…"}</p>
              <Button variant="ghost" block className="min-h-12" disabled={!arrived || bins <= 0} onClick={bin}>
                BIN HIM ({bins} LEFT)
              </Button>
              <p className="text-center text-[11px] text-ink-dim">{queue.length - n - 1} more players to come</p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── Odd One Out

function OddOneOut({ seed, onFinish, onQuit }: GameProps) {
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [history, setHistory] = useState<boolean[]>([]);
  const round = useMemo(() => oddRound(seed, n), [seed, n]);
  const [landed, landAll] = useLot(4, n, { first: 250, gap: 300 });
  const ready = landed >= 4;
  const streak = history.filter(Boolean).length;

  const finish = (all: boolean[]) => {
    const s = all.filter(Boolean).length;
    onFinish({
      score: s,
      suffix: " IN A ROW",
      win: s >= 8,
      headline: s >= 15 ? "SCOUT" : s >= 8 ? "SHARP EYE" : s >= 4 ? "NOT BAD" : "SPOTTED NOTHING",
      subline: s === 0 ? "Tricky one" : `${s} imposters caught`,
      cells: all.map((h): Cell => (h ? "g" : "r")),
      tierRatio: s / 8,
    });
  };

  const pick = (p: Player) => {
    if (picked || !ready) return;
    sfx.unlock();
    setPicked(p.id);
    const ok = p.id === round.odd;
    const next = [...history, ok];
    setHistory(next);
    if (ok) {
      sfx.correct();
      haptics.success();
      if ((streak + 1) % 5 === 0) {
        sfx.roar();
        crowd("cheer");
      }
      window.setTimeout(() => {
        setPicked(null);
        setN((x) => x + 1);
      }, 1500);
    } else {
      sfx.wrong();
      haptics.error();
      crowd("groan");
      if (next.filter((h) => !h).length >= ODD_LIVES) window.setTimeout(() => finish(next), 2200);
      else
        window.setTimeout(() => {
          setPicked(null);
          setN((x) => x + 1);
        }, 2000);
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "STREAK", value: streak, tone: streak >= 5 ? "gold" : undefined }} right={{ label: "ROUND", value: n + 1 }} onQuit={onQuit} />
      <div key={n} className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-10" onPointerDown={() => !ready && landAll()}>
        <h2 className="text-center font-pixel text-[15px] leading-relaxed text-pitch lg:text-[22px]">WHO DOESN&apos;T BELONG?</h2>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
          {round.players.map((p, i) => {
            const v = playerView(p.id);
            const here = landed > i;
            const isOdd = p.id === round.odd;
            const state = !picked ? "idle" : isOdd ? "odd" : picked === p.id ? "wrong" : "in";
            return (
              <button
                key={p.id}
                type="button"
                disabled={!!picked || !here}
                onClick={() => pick(p)}
                className={`flex flex-col items-center gap-2 border-2 bg-surface p-3 text-center transition-colors active:translate-y-px lg:p-5 ${
                  state === "odd" ? "border-gold" : state === "wrong" ? "animate-shake border-red" : state === "in" ? "border-pitch opacity-70" : "border-line hover:border-pitch"
                }`}
              >
                {here ? (
                  <span key="in" className="flex flex-col items-center gap-2 animate-land">
                    <EntityImage view={v} size={72} ring={state === "odd" ? "gold" : state === "wrong" ? "red" : state === "in" ? "pitch" : "line"} />
                    <span className="line-clamp-2 text-sm leading-tight font-bold">{v.short}</span>
                    {picked && <span className={`text-[10px] ${matches(p, round.crit) ? "text-pitch" : "text-gold"}`}>{matches(p, round.crit) ? "✓ fits" : "IMPOSTER"}</span>}
                  </span>
                ) : (
                  <span className="flex size-[72px] items-center justify-center rounded-full border-2 border-line font-display text-[30px] text-ink-dim">?</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex min-h-24 flex-col items-center justify-center gap-2">
          {picked ? (
            <div className="flex flex-col items-center gap-2 animate-rise">
              <span className="text-xs tracking-[0.14em] text-ink-dim">THE LINK</span>
              <div className="w-20">
                <HeaderTile crit={round.crit} spinning={false} />
              </div>
            </div>
          ) : (
            <p className="text-center text-xs tracking-[0.14em] text-ink-dim">THREE SHARE A CLUB OR COUNTRY. TAP THE IMPOSTER.</p>
          )}
        </div>
      </div>
    </div>
  );
}
