"use client";
/* eslint-disable @next/next/no-img-element -- pixelated photos and crests */

import { useEffect, useMemo, useState } from "react";
import { clubInfo, clubLabel, playerById, type Player } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { Sprite } from "@/components/Pixel";
import { Hud } from "@/components/game/Hud";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { useCountdown } from "@/components/game/Timer";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { img } from "@/lib/img";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { matches, teammates } from "@/modes/grid";
import {
  BADGE_ROUNDS, BID_SECONDS, BINGO_LINES, BINGO_SPINS, HEADS_UP_SECONDS, LINK_MAX, PIXEL_GUESSES, PIXEL_STEPS,
  badgeRound, biddingAnswers, biddingCrit, bingoCard, ceremony, bingoLines, bingoSpin, clubXI, derbyPair, headsUpDeck, imposterRound, linkPuzzle, pixelTarget, simulateMatch,
} from "@/modes/party";
import type { Cell, GameProps } from "@/modes/types";
import { HeaderTile, critLabel } from "./grid";
import { playerView } from "./view";

export default function Party(props: GameProps) {
  switch (props.modeId) {
    case "badge-guess":
      return <BadgeGuess {...props} />;
    case "bingo":
      return <Bingo {...props} />;
    case "heads-up":
      return <HeadsUp {...props} />;
    case "imposter-party":
      return <ImposterParty {...props} />;
    case "bidding-war":
      return <BiddingWar {...props} />;
    case "link-chain":
      return <LinkChain {...props} />;
    case "derby-day":
      return <DerbyDay {...props} />;
    case "ceremony":
      return <Ceremony {...props} />;
    default:
      return <PixelFace {...props} />;
  }
}

const full = (p: SamplePlayer) => (playerById(p.id) ?? p) as Player;
const Wrap = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={`mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-8 ${className ?? ""}`}>{children}</div>
);

// ── Pixel Face

function PixelFace({ seed, onFinish, onQuit }: GameProps) {
  const target = useMemo(() => pixelTarget(seed), [seed]);
  const [guesses, setGuesses] = useState<Player[]>([]);
  const won = guesses.some((g) => g.id === target.id);
  const done = won || guesses.length >= PIXEL_GUESSES;
  const step = done ? PIXEL_STEPS.length - 1 : Math.min(guesses.length, PIXEL_STEPS.length - 2);
  const w = PIXEL_STEPS[step];
  const v = playerView(target.id);
  const exclude = useMemo(() => new Set(guesses.map((g) => g.id)), [guesses]);

  const guess = (p: SamplePlayer) => {
    if (done) return;
    const pl = full(p);
    setGuesses((g) => [...g, pl]);
    if (pl.id === target.id) {
      sfx.correct();
      sfx.roar();
      crowd("cheer");
      meme.player(pl.name);
    } else {
      sfx.wrong();
      if (guesses.length + 1 >= PIXEL_GUESSES) crowd("groan");
    }
  };

  const finish = () =>
    onFinish({
      score: won ? PIXEL_GUESSES + 1 - guesses.length : 0,
      suffix: `/${PIXEL_GUESSES}`,
      win: won,
      headline: won ? (guesses.length <= 2 ? "EAGLE EYE" : "GOT HIM") : "NO IDEA",
      subline: v.short,
      cells: guesses.map((g): Cell => (g.id === target.id ? "g" : "r")),
      tierRatio: won ? (PIXEL_GUESSES + 1 - guesses.length) / 3 : 0,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "GUESS", value: `${Math.min(guesses.length + 1, PIXEL_GUESSES)}/${PIXEL_GUESSES}` }} onQuit={onQuit} />
      <Wrap>
        <div className="mx-auto size-60 overflow-hidden border-4 border-line bg-bg lg:size-72">
          {target.photoUrl && (
            <img
              key={w}
              src={done ? img(target.photoUrl, 384)! : img(target.photoUrl, 32)!}
              alt=""
              className="size-full object-cover object-top"
              style={done ? undefined : { imageRendering: "pixelated", filter: `blur(${Math.max(0, 10 - w / 3)}px)`, transform: `scale(${1 + (48 - Math.min(w, 48)) / 120})` }}
            />
          )}
        </div>
        {done ? (
          <div className="flex flex-col items-center gap-3 animate-land">
            <span className="text-lg font-bold">{v.short}</span>
            <Button variant="primary" block className="min-h-14" onClick={finish}>
              RESULT ▶
            </Button>
          </div>
        ) : (
          <>
            <p className="text-center text-xs tracking-[0.14em] text-ink-dim">THE FACE SHARPENS WITH EVERY GUESS</p>
            <PlayerSearch onPick={guess} exclude={exclude} placeholder="Who is it?" />
          </>
        )}
        <div className="flex flex-wrap justify-center gap-1">
          {guesses.filter((g) => g.id !== target.id).map((g) => (
            <span key={g.id} className="border border-red px-1.5 text-[11px] text-red line-through">
              {playerView(g.id).short}
            </span>
          ))}
        </div>
      </Wrap>
    </div>
  );
}

// ── Badge Guess

function BadgeGuess({ seed, onFinish, onQuit }: GameProps) {
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const round = useMemo(() => badgeRound(seed, n), [seed, n]);
  const crest = clubInfo(round.club)?.crest;
  const done = results.length >= BADGE_ROUNDS;

  const pick = (c: string) => {
    if (picked) return;
    sfx.unlock();
    setPicked(c);
    const ok = c === round.club;
    setResults((r) => [...r, ok]);
    if (ok) sfx.correct();
    else sfx.wrong();
    window.setTimeout(() => {
      if (results.length + 1 < BADGE_ROUNDS) {
        setPicked(null);
        setN((x) => x + 1);
      }
    }, 1300);
  };

  const score = results.filter(Boolean).length;
  const finish = () =>
    onFinish({
      score,
      suffix: `/${BADGE_ROUNDS}`,
      win: score >= 7,
      headline: score === BADGE_ROUNDS ? "KIT MAN" : score >= 7 ? "KNOWS HIS BADGES" : "BLURRY",
      subline: "Pixelated crests",
      cells: results.map((r): Cell => (r ? "g" : "r")),
      tierRatio: score / 7,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "BADGE", value: `${Math.min(n + 1, BADGE_ROUNDS)}/${BADGE_ROUNDS}` }} right={{ label: "RIGHT", value: score, tone: "pitch" }} onQuit={onQuit} />
      <Wrap>
        <div className="mx-auto flex size-48 items-center justify-center bg-[#E8F5E9] p-4">
          {crest && <img key={n} src={img(crest, picked ? 192 : 32)!} alt="" className="size-full object-contain" style={picked ? undefined : { imageRendering: "pixelated", filter: "blur(1.5px)" }} />}
        </div>
        {done && picked ? (
          <Button variant="primary" block className="min-h-14" onClick={finish}>
            RESULT ▶
          </Button>
        ) : (
          <div key={n} className="grid grid-cols-2 gap-2">
            {round.options.map((c, i) => (
              <button
                key={c}
                type="button"
                onClick={() => pick(c)}
                disabled={!!picked}
                style={{ animationDelay: `${i * 80}ms` }}
                className={`min-h-14 border-2 px-2 text-sm font-bold animate-land ${picked ? (c === round.club ? "border-pitch text-pitch" : c === picked ? "border-red text-red" : "border-line opacity-50") : "border-line bg-surface hover:border-pitch"}`}
              >
                {clubLabel(c)}
              </button>
            ))}
          </div>
        )}
      </Wrap>
    </div>
  );
}

// ── Bingo

const BINGO_FACTS: LotFact[] = ["nation", "pos"];

function Bingo({ seed, onFinish, onQuit }: GameProps) {
  const card = useMemo(() => bingoCard(seed), [seed]);
  const [marked, setMarked] = useState<(Player | null)[]>(() => Array(16).fill(null));
  const [n, setN] = useState(0);
  const [miss, setMiss] = useState<number | null>(null);
  const current = useMemo(() => (n < BINGO_SPINS ? bingoSpin(seed, n, card) : null), [seed, n, card]);
  const [stage, land] = useLot(lotSteps(BINGO_FACTS), n, { first: 300, gap: 360, active: !!current });
  const arrived = stage >= lotSteps(BINGO_FACTS);
  const lines = bingoLines(marked.map(Boolean));
  const done = !current || marked.every(Boolean);

  const tap = (i: number) => {
    if (!current || !arrived || marked[i]) return;
    sfx.unlock();
    if (matches(current, card[i])) {
      const next = marked.map((m, j) => (j === i ? current : m));
      setMarked(next);
      sfx.correct();
      if (bingoLines(next.map(Boolean)) > lines) {
        sfx.roar();
        crowd("cheer");
      }
    } else {
      setMiss(i);
      sfx.wrong();
      window.setTimeout(() => setMiss(null), 600);
    }
    setN((x) => x + 1);
  };

  const finish = () =>
    onFinish({
      score: lines,
      suffix: lines === 1 ? " LINE" : " LINES",
      win: lines >= 1,
      headline: marked.every(Boolean) ? "FULL HOUSE" : lines >= 2 ? "BINGO ×" + lines : lines === 1 ? "BINGO" : "NO BINGO",
      subline: `${marked.filter(Boolean).length}/16 squares in ${BINGO_SPINS} spins`,
      cells: marked.map((m): Cell => (m ? "g" : "k")),
      tierRatio: lines / 2,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "LINES", value: lines, tone: "gold" }} right={{ label: "SPINS LEFT", value: Math.max(0, BINGO_SPINS - n) }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8">
        <div className="grid grid-cols-4 gap-1">
          {card.map((c, i) => {
            const m = marked[i];
            const inLine = BINGO_LINES.some((l) => l.includes(i) && l.every((j) => marked[j]));
            return (
              <button key={i} type="button" onClick={() => tap(i)} disabled={!arrived || !!m || done} className={`relative ${miss === i ? "animate-shake" : ""}`}>
                {m ? (
                  <span className={`flex aspect-square flex-col items-center justify-center gap-0.5 border-2 bg-surface p-1 animate-land ${inLine ? "border-gold" : "border-pitch"}`}>
                    <EntityImage view={playerView(m.id)} size={36} ring={inLine ? "gold" : "pitch"} />
                    <span className="line-clamp-1 text-[8px] font-bold">{playerView(m.id).short}</span>
                  </span>
                ) : (
                  <HeaderTile crit={c} spinning={false} />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-3" onPointerDown={() => current && !arrived && land()}>
          {done ? (
            <Button variant="primary" block className="min-h-14" onClick={finish}>
              RESULT ▶
            </Button>
          ) : current ? (
            <>
              <div className={`border-2 bg-surface p-3 ${arrived ? "border-pitch" : "border-line"}`}>
                <LotCard key={n} view={playerView(current.id)} pos={current.pos} facts={BINGO_FACTS} stage={stage} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <p className="self-center text-xs font-bold tracking-[0.12em] text-pitch">{arrived ? "TAP A SQUARE HE FITS" : "…"}</p>
                <Button variant="ghost" className="min-h-12" disabled={!arrived} onClick={() => { sfx.tap(); setN((x) => x + 1); }}>
                  SKIP
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ── Heads Up

function HeadsUp({ seed, onFinish, onQuit }: GameProps) {
  const deck = useMemo(() => headsUpDeck(seed), [seed]);
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(0);
  const [log, setLog] = useState<boolean[]>([]);
  const [over, setOver] = useState(false);
  const left = useCountdown(HEADS_UP_SECONDS, started && !over, () => {
    setOver(true);
    sfx.bust();
    crowd("cheer");
  }, seed);
  const card = deck[i % deck.length];

  const mark = (ok: boolean) => {
    if (over) return;
    if (ok) {
      sfx.correct();
      haptics.success();
    } else sfx.tap();
    setLog((l) => [...l, ok]);
    setI((x) => x + 1);
  };

  const score = log.filter(Boolean).length;
  const finish = () =>
    onFinish({
      score,
      suffix: " GOT",
      win: score >= 8,
      headline: score >= 12 ? "ON FIRE" : score >= 8 ? "GREAT TEAM" : "WARMING UP",
      subline: `${HEADS_UP_SECONDS} seconds of Heads Up`,
      cells: log.map((ok): Cell => (ok ? "g" : "k")),
      recap: log.map((ok, k) => ({ left: ok ? "✓" : "↷", mid: playerView(deck[k % deck.length].id).short, right: "", good: ok })),
    });

  if (!started)
    return (
      <div className="flex flex-1 flex-col">
        <Hud left={{ label: "HEADS UP", value: "" }} onQuit={onQuit} />
        <Wrap className="items-center justify-center text-center">
          <Sprite name="whistle" scale={4} />
          <p className="text-sm text-ink-dim">Hold the phone on your forehead. Mates describe the player. Tap ✓ if you get it, PASS if you don&apos;t.</p>
          <Button variant="gold" block className="min-h-16 text-lg" onClick={() => { sfx.unlock(); setStarted(true); }}>
            START ▶
          </Button>
        </Wrap>
      </div>
    );

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "GOT", value: score, tone: "pitch" }} right={{ label: "TIME", value: Math.ceil(left), tone: left <= 10 ? "red" : undefined }} onQuit={onQuit} />
      {over ? (
        <Wrap className="items-center justify-center">
          <span className="font-pixel text-[28px] text-gold">{score} GOT!</span>
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
            RESULT ▶
          </Button>
        </Wrap>
      ) : (
        <div className="flex flex-1 flex-col">
          <div key={i} className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center animate-land">
            <EntityImage view={playerView(card.id)} size={120} ring="gold" />
            <span className="font-pixel text-[28px] leading-tight lg:text-[44px]">{playerView(card.id).short}</span>
          </div>
          <div className="grid grid-cols-2">
            <button type="button" onClick={() => mark(false)} className="min-h-28 bg-red text-xl font-bold text-on-accent active:opacity-80">PASS</button>
            <button type="button" onClick={() => mark(true)} className="min-h-28 bg-pitch text-xl font-bold text-on-accent active:opacity-80">✓ GOT IT</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Imposter Party

function ImposterParty({ seed, onFinish, onQuit }: GameProps) {
  const [count, setCount] = useState(4);
  const [phase, setPhase] = useState<"setup" | "pass" | "show" | "talk" | "reveal">("setup");
  const [viewer, setViewer] = useState(0);
  const round = useMemo(() => imposterRound(seed, 0, count), [seed, count]);
  const v = playerView(round.player.id);

  const finish = () =>
    onFinish({
      score: count,
      suffix: " PLAYERS",
      win: true,
      headline: "IMPOSTER!",
      subline: `It was ${v.short}. Player ${round.imposter + 1} was the imposter.`,
      cells: Array.from({ length: count }, (_, k): Cell => (k === round.imposter ? "r" : "g")),
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "IMPOSTER PARTY", value: "" }} onQuit={onQuit} />
      <Wrap className="items-center justify-center text-center">
        {phase === "setup" && (
          <>
            <p className="text-sm text-ink-dim">Everyone sees the same player, except one imposter. Take turns saying one clue. Find the imposter.</p>
            <div className="flex items-center gap-4">
              <Button variant="ghost" className="size-14" onClick={() => setCount((c) => Math.max(3, c - 1))}>−</Button>
              <span className="font-display text-[56px]">{count}</span>
              <Button variant="ghost" className="size-14" onClick={() => setCount((c) => Math.min(10, c + 1))}>+</Button>
            </div>
            <span className="text-xs tracking-[0.14em] text-ink-dim">PLAYERS</span>
            <Button variant="gold" block className="min-h-16 text-lg" onClick={() => { sfx.unlock(); setPhase("pass"); }}>
              DEAL ▶
            </Button>
          </>
        )}
        {phase === "pass" && (
          <>
            <span className="font-pixel text-[22px] text-pitch">PLAYER {viewer + 1}</span>
            <p className="text-sm text-ink-dim">Pass the phone. Nobody else looks.</p>
            <Button variant="primary" block className="min-h-16 text-lg" onClick={() => { sfx.tap(); setPhase("show"); }}>
              SHOW ME
            </Button>
          </>
        )}
        {phase === "show" && (
          <>
            {viewer === round.imposter ? (
              <span className="font-pixel text-[30px] text-red animate-land">YOU&apos;RE THE IMPOSTER</span>
            ) : (
              <div className="flex flex-col items-center gap-3 animate-land">
                <EntityImage view={v} size={120} ring="gold" />
                <span className="font-pixel text-[22px]">{v.short}</span>
              </div>
            )}
            <Button
              variant="ghost"
              block
              className="min-h-14"
              onClick={() => {
                sfx.tap();
                if (viewer + 1 < count) {
                  setViewer((x) => x + 1);
                  setPhase("pass");
                } else setPhase("talk");
              }}
            >
              HIDE & PASS ON
            </Button>
          </>
        )}
        {phase === "talk" && (
          <>
            <span className="font-pixel text-[20px] text-gold">PLAYER {round.starter + 1} STARTS</span>
            <p className="text-sm text-ink-dim">One clue each, round the room. Then vote.</p>
            <Button variant="primary" block className="min-h-16 text-lg" onClick={() => { sfx.roar(); crowd("cheer"); setPhase("reveal"); }}>
              REVEAL
            </Button>
          </>
        )}
        {phase === "reveal" && (
          <>
            <span className="font-pixel text-[22px] text-red animate-land">PLAYER {round.imposter + 1} WAS THE IMPOSTER</span>
            <EntityImage view={v} size={96} ring="gold" />
            <span className="font-bold">{v.short}</span>
            <Button variant="primary" block className="min-h-14" onClick={finish}>
              DONE ▶
            </Button>
          </>
        )}
      </Wrap>
    </div>
  );
}

// ── Bidding War

function BiddingWar({ seed, onFinish, onQuit }: GameProps) {
  const crit = useMemo(() => biddingCrit(seed, 0), [seed]);
  const answers = useMemo(() => biddingAnswers(crit), [crit]);
  const [bids, setBids] = useState<[number, number]>([0, 0]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [phase, setPhase] = useState<"bid" | "prove" | "done">("bid");
  const [named, setNamed] = useState<Player[]>([]);
  const [wrong, setWrong] = useState(0);
  const bidder = bids[0] >= bids[1] ? 0 : 1;
  const target = Math.max(...bids);
  const left = useCountdown(BID_SECONDS, phase === "prove", () => {
    setPhase("done");
    sfx.bust();
  }, phase);
  const exclude = useMemo(() => new Set(named.map((p) => p.id)), [named]);
  const success = named.length >= target && target > 0;


  const raise = () => {
    sfx.tap();
    const next: [number, number] = [...bids];
    next[turn] = Math.max(...bids) + 1;
    setBids(next);
    setTurn(turn === 0 ? 1 : 0);
  };
  const call = () => {
    sfx.lock();
    setPhase("prove");
  };
  const guess = (p: SamplePlayer) => {
    const pl = full(p);
    if (matches(pl, crit)) {
      setNamed((n) => [...n, pl]);
      sfx.correct();
      if (named.length + 1 >= target) {
        setPhase("done");
        sfx.roar();
        crowd("cheer");
      }
    } else {
      setWrong((w) => w + 1);
      sfx.wrong();
    }
  };

  const winner = success ? bidder : bidder === 0 ? 1 : 0;
  const finish = () =>
    onFinish({
      score: named.length,
      suffix: `/${target}`,
      win: true,
      headline: `P${winner + 1} WINS`,
      subline: `${critLabel(crit)}: P${bidder + 1} bid ${target}, named ${named.length}`,
      cells: Array.from({ length: target }, (_, k): Cell => (named[k] ? "g" : "r")),
      recap: named.map((p, k) => ({ left: `${k + 1}`, mid: playerView(p.id).short, right: "", good: true })),
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "P1 BID", value: bids[0], tone: "pitch" }} right={{ label: "P2 BID", value: bids[1], tone: "gold" }} onQuit={onQuit} />
      <Wrap>
        <div className="flex items-center gap-4">
          <div className="w-24 shrink-0">
            <HeaderTile crit={crit} spinning={false} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] tracking-[0.14em] text-ink-dim">HOW MANY CAN YOU NAME WHO PLAYED FOR</span>
            <span className="text-lg font-bold uppercase">{critLabel(crit)}?</span>
          </div>
        </div>
        {phase === "bid" ? (
          <>
            <p className={`text-center font-pixel text-[16px] ${turn === 0 ? "text-pitch" : "text-gold"}`}>P{turn + 1}: RAISE OR CALL</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant={turn === 0 ? "primary" : "gold"} className="min-h-16 text-base" onClick={raise}>
                &quot;I CAN NAME {target + 1}&quot;
              </Button>
              <Button variant="ghost" className="min-h-16 text-base" disabled={target === 0} onClick={call}>
                &quot;GO ON THEN&quot;
              </Button>
            </div>
            <p className="text-center text-[11px] text-ink-dim">{answers.length}+ famous answers exist</p>
          </>
        ) : phase === "prove" ? (
          <>
            <p className="text-center text-sm font-bold">
              P{bidder + 1}: NAME {target} · <span className={left <= 10 ? "text-red" : "text-pitch"}>{Math.ceil(left)}s</span>
            </p>
            <PlayerSearch onPick={guess} exclude={exclude} placeholder={`${named.length}/${target}…`} />
            {wrong > 0 && <p className="text-center text-xs text-red">{wrong} wrong</p>}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <span className={`font-pixel text-[22px] animate-land ${success ? "text-pitch" : "text-red"}`}>{success ? `P${bidder + 1} DID IT!` : `P${bidder + 1} FAILED. P${winner + 1} WINS!`}</span>
            <Button variant="primary" block className="min-h-14" onClick={finish}>
              RESULT ▶
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-1">
          {named.map((p) => (
            <span key={p.id} className="border border-pitch px-1.5 text-[11px] text-pitch">{playerView(p.id).short}</span>
          ))}
        </div>
      </Wrap>
    </div>
  );
}

// ── Link Chain

function LinkChain({ seed, onFinish, onQuit }: GameProps) {
  const puzzle = useMemo(() => linkPuzzle(seed), [seed]);
  const [chain, setChain] = useState<Player[]>([puzzle.from]);
  const [bad, setBad] = useState<string | null>(null);
  const last = chain[chain.length - 1];
  const done = teammates(last, puzzle.to) || chain.length > LINK_MAX;
  const solved = teammates(last, puzzle.to);
  const exclude = useMemo(() => new Set(chain.map((p) => p.id)), [chain]);

  const guess = (p: SamplePlayer) => {
    if (done) return;
    const pl = full(p);
    if (teammates(last, pl)) {
      const next = [...chain, pl];
      setChain(next);
      setBad(null);
      if (teammates(pl, puzzle.to)) {
        sfx.correct();
        sfx.roar();
        crowd("cheer");
      } else sfx.lock();
    } else {
      setBad(`${playerView(pl.id).short} never played with ${playerView(last.id).short}`);
      sfx.wrong();
    }
  };

  const links = chain.length; // steps including the final hop to the target
  const finish = () =>
    onFinish({
      score: solved ? links : 0,
      suffix: solved ? " LINKS" : "",
      win: solved,
      headline: solved ? (links <= puzzle.links ? "SHORTEST" : "LINKED") : "BROKEN CHAIN",
      subline: `${playerView(puzzle.from.id).short} → ${playerView(puzzle.to.id).short} (best: ${puzzle.links})`,
      cells: [...chain.slice(1).map((): Cell => "g"), solved ? "y" : "r"],
      recap: [...chain, puzzle.to].map((p, k) => ({ left: `${k}`, mid: playerView(p.id).short, right: "", good: true })),
      tierRatio: solved ? puzzle.links / links : 0,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "LINKS", value: chain.length - 1 }} right={{ label: "BEST", value: puzzle.links, tone: "gold" }} onQuit={onQuit} />
      <Wrap>
        <p className="text-center text-xs tracking-[0.14em] text-ink-dim">NAME TEAM-MATES TO CONNECT THEM (CLUB OR COUNTRY)</p>
        <div className="flex flex-col gap-2">
          {chain.map((p, k) => (
            <div key={p.id} className="flex flex-col gap-2">
              <Node p={p} tone={k === 0 ? "gold" : "pitch"} />
              <span className="pl-5 text-ink-dim">│</span>
            </div>
          ))}
          {!done && <PlayerSearch onPick={guess} exclude={exclude} placeholder={`A team-mate of ${playerView(last.id).short}…`} />}
          {bad && <p className="text-xs text-red">{bad}</p>}
          {!done && <span className="pl-5 text-ink-dim">┆</span>}
          <Node p={puzzle.to} tone={solved ? "pitch" : "gold"} />
        </div>
        {done && (
          <Button variant="primary" block className="min-h-14" onClick={finish}>
            RESULT ▶
          </Button>
        )}
      </Wrap>
    </div>
  );
}

function Node({ p, tone }: { p: Player; tone: "gold" | "pitch" | "line" }) {
  return (
    <div className="flex items-center gap-3 animate-land">
      <EntityImage view={playerView(p.id)} size={44} ring={tone} />
      <span className="font-bold">{playerView(p.id).short}</span>
    </div>
  );
}

// ── Derby Day

function DerbyDay({ seed, onFinish, onQuit }: GameProps) {
  const [a, b] = useMemo(() => derbyPair(seed), [seed]);
  const xa = useMemo(() => clubXI(a), [a]);
  const xb = useMemo(() => clubXI(b), [b]);
  const match = useMemo(() => simulateMatch(seed, xa, xb), [seed, xa, xb]);
  const [backed, setBacked] = useState<0 | 1 | null>(null);
  const [shown, setShown] = useState(0);
  const playing = backed !== null && shown < match.events.length;
  const ft = backed !== null && shown >= match.events.length;
  const live = match.events.slice(0, shown);
  const score: [number, number] = [live.filter((e) => e.kind === "goal" && e.side === 0).length, live.filter((e) => e.kind === "goal" && e.side === 1).length];

  useEffect(() => {
    if (!playing) return;
    const e = match.events[shown];
    const t = window.setTimeout(() => {
      setShown((s) => s + 1);
      if (e.kind === "goal") {
        sfx.roar();
        crowd(e.side === backed ? "cheer" : "groan");
      } else sfx.tick();
    }, e.kind === "goal" ? 1400 : 700);
    return () => clearTimeout(t);
  }, [playing, shown, match.events, backed]);

  const won = ft && backed !== null && match.score[backed] > match.score[1 - backed];
  const draw = match.score[0] === match.score[1];
  const finish = () =>
    onFinish({
      score: match.score[backed ?? 0],
      suffix: `–${match.score[1 - (backed ?? 0)]}`,
      win: won,
      headline: draw ? "HONOURS EVEN" : won ? "DERBY DAY!" : "BRAGGING LOST",
      subline: `${clubLabel(a)} ${match.score[0]}–${match.score[1]} ${clubLabel(b)} · all-time XIs`,
      cells: match.events.filter((e) => e.kind === "goal").map((e): Cell => (e.side === backed ? "g" : "r")),
      recap: match.events.filter((e) => e.kind === "goal").map((e) => ({ left: `${e.minute}'`, mid: playerView(e.player.id).short, right: e.side === 0 ? clubLabel(a).slice(0, 10) : clubLabel(b).slice(0, 10), good: e.side === backed })),
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: clubLabel(a).slice(0, 12).toUpperCase(), value: score[0] }} right={{ label: clubLabel(b).slice(0, 12).toUpperCase(), value: score[1] }} onQuit={onQuit} />
      <Wrap>
        <p className="text-center text-xs tracking-[0.14em] text-ink-dim">ALL-TIME XI VS ALL-TIME XI</p>
        <div className="grid grid-cols-2 gap-3">
          {([0, 1] as const).map((side) => {
            const club = side === 0 ? a : b;
            const xi = side === 0 ? xa : xb;
            return (
              <button
                key={side}
                type="button"
                disabled={backed !== null}
                onClick={() => { sfx.unlock(); sfx.lock(); setBacked(side); }}
                className={`flex flex-col items-center gap-2 border-2 bg-surface p-3 ${backed === side ? "border-gold" : "border-line hover:border-pitch"}`}
              >
                <ClubBadge code={club} size={48} />
                <span className="text-sm font-bold">{clubLabel(club)}</span>
                <span className="text-[10px] leading-tight text-ink-dim">{xi.map((p) => playerView(p.id).short.split(" ").pop()).join(", ")}</span>
              </button>
            );
          })}
        </div>
        {backed === null ? (
          <p className="text-center text-sm font-bold text-pitch">WHO ARE YOU BACKING? TAP A TEAM.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {live.map((e, k) => (
              <li key={k} className={`flex items-center gap-2 border-b border-line py-1 text-sm animate-rise ${e.kind === "goal" ? "font-bold" : ""}`}>
                <span className="w-9 font-display text-[18px] text-ink-dim">{e.minute}&apos;</span>
                <ClubBadge code={e.side === 0 ? a : b} size={18} />
                <span className={e.kind === "goal" ? (e.side === backed ? "text-pitch" : "text-red") : ""}>
                  {e.kind === "goal" ? "⚽ GOAL! " : e.kind === "card" ? "🟨 " : ""}
                  {playerView(e.player.id).short} {e.text}
                </span>
              </li>
            ))}
            {playing && <li className="animate-pulse text-xs text-ink-dim">…</li>}
          </ol>
        )}
        {ft && (
          <Button variant="primary" block className="min-h-14" onClick={finish}>
            FULL TIME ▶
          </Button>
        )}
      </Wrap>
    </div>
  );
}

// ── Ballon d'Or Ceremony

function Ceremony({ seed, onFinish, onQuit }: GameProps) {
  const [name, setName] = useState("");
  const [go, setGo] = useState(false);
  const { rivals, youWin } = useMemo(() => ceremony(seed), [seed]);
  const [stage, land] = useLot(4, `c:${go}`, { first: 1200, gap: 1500, active: go });
  const podium = youWin ? [rivals[1], rivals[0]] : [rivals[1], null];
  const winnerName = youWin ? name.trim() || "YOU" : playerView(rivals[0].id).short;

  useEffect(() => {
    if (stage < 4) return;
    sfx.win();
    sfx.roar();
    crowd(youWin ? "cheer" : "groan");
    if (youWin) meme.moment("hype", 1);
  }, [stage, youWin]);

  const finish = () =>
    onFinish({
      score: youWin ? 1 : 2,
      suffix: youWin ? "ST" : "ND",
      win: youWin,
      headline: youWin ? "BALLON D'OR" : "ROBBED",
      subline: youWin ? `${name.trim() || "You"} beat ${playerView(rivals[0].id).short} and ${playerView(rivals[1].id).short}` : `${playerView(rivals[0].id).short} beat ${name.trim() || "you"}`,
      cells: youWin ? ["y", "g", "g"] : ["g", "y", "g"],
    });

  if (!go)
    return (
      <div className="flex flex-1 flex-col">
        <Hud left={{ label: "BALLON D'OR GALA", value: "" }} onQuit={onQuit} />
        <Wrap className="items-center justify-center text-center">
          <Sprite name="goldball" scale={5} />
          <p className="text-sm text-ink-dim">You&apos;re nominated. Who are you?</p>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 18))}
            placeholder="Your name"
            className="min-h-14 w-full border-2 border-pitch bg-bg px-4 text-center text-lg font-bold uppercase outline-none"
          />
          <Button variant="gold" block className="min-h-16 text-lg" onClick={() => { sfx.unlock(); setGo(true); }}>
            WALK THE RED CARPET ▶
          </Button>
        </Wrap>
      </div>
    );

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "BALLON D'OR", value: "" }} onQuit={onQuit} />
      <Wrap className="items-center" >
        <div className="flex w-full flex-col items-center gap-4 text-center" onPointerDown={() => stage < 4 && land()}>
          <span className="text-xs tracking-[0.16em] text-ink-dim">THE NOMINEES</span>
          <div className="flex items-center gap-3">
            <EntityImage view={playerView(rivals[0].id)} size={56} />
            <span className="flex size-14 items-center justify-center rounded-full border-2 border-gold font-pixel text-[12px] text-gold">{(name.trim() || "YOU").slice(0, 3).toUpperCase()}</span>
            <EntityImage view={playerView(rivals[1].id)} size={56} />
          </div>
          {stage >= 1 && <p className="animate-land text-sm">3rd place: <b>{playerView(rivals[2].id).short}</b></p>}
          {stage >= 2 && <p className="animate-land text-sm">2nd place: <b>{podium[1] ? playerView(podium[1].id).short : (name.trim() || "You").toUpperCase()}</b></p>}
          {stage >= 3 && stage < 4 && <p className="animate-pulse font-pixel text-[16px] text-gold">AND THE WINNER IS…</p>}
          {stage >= 4 && (
            <div className="flex flex-col items-center gap-2 animate-land">
              <Sprite name="goldball" scale={5} />
              <span className="font-pixel text-[26px] text-gold">{winnerName.toUpperCase()}</span>
            </div>
          )}
        </div>
        {stage >= 4 && (
          <Button variant="primary" block className="min-h-14" onClick={finish}>
            RESULT ▶
          </Button>
        )}
      </Wrap>
    </div>
  );
}
