"use client";

import { useEffect, useState } from "react";
import { APP_NAME, SITE_HOST } from "@/config";
import { dailyNumber } from "@/engine/seed";
import { tierFor } from "@/modes/result-copy";
import { CELL_EMOJI, type Cell, type RunResult } from "@/modes/types";
import { haptics } from "@/lib/haptics";
import { crowd } from "@/lib/crowd";
import { meme } from "@/lib/meme";
import { useSettings } from "@/lib/settings";
import { sfx } from "@/lib/sfx";
import { absoluteUrl, shareRun } from "@/lib/share";
import { Button } from "./Button";
import { PixelText, Sprite } from "./Pixel";
import { CountUp, Roll } from "./Roll";
import { applyDouble, canDouble, coinFlip, type Coin } from "@/modes/double";

const CELL_CLASS: Record<Cell, string> = {
  g: "bg-pitch",
  y: "bg-gold",
  r: "bg-red",
  k: "border border-line bg-surface",
};

export function CellStrip({ cells, className }: { cells: Cell[]; className?: string }) {
  if (cells.length === 0) return null;
  return (
    <div aria-hidden className={`flex flex-wrap justify-center gap-1 ${className ?? ""}`}>
      {cells.map((c, i) => (
        <span key={i} className={`size-4 lg:size-5 ${CELL_CLASS[c]}`} />
      ))}
    </div>
  );
}

export function ResultScreen({
  modeId,
  title,
  result: raw,
  seed,
  daily,
  fresh,
  onPlayAgain,
}: {
  modeId: string;
  title: string;
  result: RunResult;
  seed: string;
  daily: string | null;
  fresh: boolean;
  onPlayAgain: () => void;
}) {
  const [gamble, setGamble] = useState<"idle" | "flipping" | Coin>("idle");
  const result = gamble === "heads" || gamble === "tails" ? applyDouble(raw, gamble) : raw;
  const [toast, setToast] = useState<string | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const tier = result.tierRatio !== undefined ? tierFor(result.tierRatio, 1) : null;

  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => {
      const voiced = useSettings.getState().memes && useSettings.getState().sound;
      if (voiced) meme.result(result.win, result.tierRatio);
      if (result.win) {
        if (!voiced) sfx.win();
        sfx.roar();
        haptics.win();
        crowd("cheer");
      } else {
        if (!voiced) sfx.lose();
        crowd("groan");
      }
    }, 350);
    return () => clearTimeout(t);
    // Only the first result plays here; a double-or-nothing flip has its own sounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const label = daily ? `DAILY #${String(dailyNumber(daily)).padStart(3, "0")}` : null;
  const link = daily ? `${SITE_HOST}/play/${modeId}?daily=1` : `${SITE_HOST}/play/${modeId}?seed=${seed}`;
  const shareText = [
    `${APP_NAME.toUpperCase()}${label ? ` · ${label}` : ""}`,
    `${title.toUpperCase()}: ${result.score}${result.suffix ?? ""} ${result.win ? "🏆" : ""}`.trim(),
    result.cells.map((c) => CELL_EMOJI[c]).join(""),
    link,
  ]
    .filter(Boolean)
    .join("\n");

  const cardUrl = `/api/card?${new URLSearchParams({
    t: title,
    s: String(result.score),
    u: result.suffix ?? "",
    h: result.headline,
    x: result.subline,
    c: result.cells.join(""),
    w: result.win ? "1" : "0",
    ...(tier ? { tier: tier.id } : {}),
    ...(daily ? { d: daily } : { seed }),
  })}`;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))] text-center lg:pt-16">
      {label && <span className="border border-pitch px-2 py-1 text-[11px] tracking-[0.14em] text-pitch">{label}</span>}

      <div className="flex flex-col items-center gap-4">
        <PixelText text={result.headline} scale={4} color={result.win ? "y" : "k"} className={`lg:hidden ${fresh ? "animate-rise" : ""}`} />
        <PixelText text={result.headline} scale={6} color={result.win ? "y" : "k"} className={`hidden lg:block ${fresh ? "animate-rise" : ""}`} />
        <div className="flex items-baseline justify-center gap-2 font-display leading-none">
          <span className={`text-[104px] lg:text-[160px] ${result.win ? "text-gold" : "text-ink"}`}>
            {fresh ? (
              <CountUp key={gamble} from={gamble === "idle" ? 0 : raw.score} to={result.score} duration={1000} onTick={sfx.count} />
            ) : (
              <span className="tabular">{result.score}</span>
            )}
          </span>
          {result.suffix && <span className="text-[36px] text-ink-dim lg:text-[48px]">{result.suffix}</span>}
        </div>
        <p className="text-sm text-ink-dim">{result.subline}</p>
        <CellStrip cells={result.cells} />
      </div>

      <div className="grid w-full grid-cols-2 gap-2">
        <Button
          variant="gold"
          className="min-h-14 text-base"
          onClick={async () => {
            const res = await shareRun({
              cardUrl: absoluteUrl(cardUrl),
              text: shareText,
              filename: `ball-knowledge-${modeId}.png`,
            });
            if (res === "copied") setToast("Copied. Paste it in the group chat.");
            if (res === "failed") setToast("Couldn't share from this browser.");
          }}
        >
          SHARE ↗
        </Button>
        <Button variant="primary" className="min-h-14 text-base" onClick={onPlayAgain}>
          {daily ? "FREE PLAY" : "AGAIN ↻"}
        </Button>
      </div>

      {fresh && canDouble(modeId, raw, daily) && gamble !== "heads" && gamble !== "tails" && (
        <button
          type="button"
          disabled={gamble === "flipping"}
          onClick={() => {
            sfx.unlock();
            sfx.tap();
            setGamble("flipping");
            const coin = coinFlip(seed);
            window.setTimeout(() => {
              setGamble(coin);
              if (coin === "heads") {
                sfx.win();
                sfx.roar();
                crowd("cheer");
                meme.result(true, 2);
              } else {
                sfx.bust();
                crowd("groan");
                meme.result(false, 0);
              }
            }, 1400);
          }}
          className="flex min-h-12 w-full items-center justify-center gap-3 border-2 border-dashed border-gold px-4 text-sm font-bold tracking-[0.14em] text-gold hover:bg-gold hover:text-on-accent disabled:hover:bg-transparent disabled:hover:text-gold"
        >
          {gamble === "flipping" ? (
            <Roll value="HEADS" rolling pool={["HEADS", "TAILS"]} onTick={sfx.tick} className="font-pixel text-[14px]" />
          ) : (
            <>DOUBLE OR NOTHING? 🪙</>
          )}
        </button>
      )}

      {tier && (
        <p className="flex items-center gap-2 text-sm">
          <Sprite name={tier.sprite} scale={1.5} />
          <span className="font-bold text-gold uppercase">{tier.name}</span>
        </p>
      )}

      {result.recap && result.recap.length > 0 && (
        <div className="w-full">
          <button
            type="button"
            onClick={() => setShowRecap((v) => !v)}
            aria-expanded={showRecap}
            className="min-h-11 text-xs tracking-[0.14em] text-ink-dim hover:text-ink"
          >
            {showRecap ? "HIDE RECAP ▴" : "RECAP ▾"}
          </button>
          {showRecap && (
            <ol className="mt-1 flex flex-col text-left text-sm animate-rise">
              {result.recap.map((r, i) => (
                <li key={i} className="flex min-h-10 items-center gap-3 border-b border-line last:border-b-0">
                  <span className="w-14 shrink-0 font-display text-[22px] leading-none text-ink-dim">{r.left}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{r.mid}</span>
                  <span className={`font-display text-[22px] leading-none tabular ${r.good ? "text-pitch" : "text-ink"}`}>{r.right}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 transition-opacity ${
          toast ? "opacity-100" : "opacity-0"
        }`}
      >
        {toast && <span className="border border-pitch bg-bg px-3 py-2 text-sm text-pitch">&gt; {toast}</span>}
      </div>
    </div>
  );
}
