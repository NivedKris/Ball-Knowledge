"use client";

import { useEffect, useMemo, useState } from "react";
import { clubLabel, playerById, type Player } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { EntityImage } from "@/components/EntityImage";
import { CountUp } from "@/components/Roll";
import { Hud } from "@/components/game/Hud";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { useCountdown } from "@/components/game/Timer";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { surnameInitial } from "@/modes/grid";
import {
  AZ_LETTERS, AZ_SECONDS, EMOJI_GUESSES, KING_PICKS, LEGEND_NAMES, LEGEND_QUIZ, SEASON_SLOTS,
  emojiRounds, findByName, kingOptions, kingSetup, legendFromAnswers, playSeason, ratherRounds, ratherSplit, seasonOptions,
} from "@/modes/extra";
import type { Cell, GameProps } from "@/modes/types";
import { playerView } from "./view";

export default function Extra(props: GameProps) {
  switch (props.modeId) {
    case "stat-king":
      return <StatKing {...props} />;
    case "season-sim":
      return <SeasonSim {...props} />;
    case "which-legend":
      return <WhichLegend {...props} />;
    case "would-rather":
      return <WouldRather {...props} />;
    case "emoji-player":
      return <EmojiPlayer {...props} />;
    default:
      return <AtoZ {...props} />;
  }
}

const full = (p: SamplePlayer) => (playerById(p.id) ?? p) as Player;
const Wrap = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={`mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-8 ${className ?? ""}`}>{children}</div>
);

function Choice({ p, onPick, sub, disabled, delay = 0 }: { p: Player; onPick: () => void; sub?: React.ReactNode; disabled?: boolean; delay?: number }) {
  const v = playerView(p.id);
  return (
    <button type="button" disabled={disabled} onClick={onPick} style={{ animationDelay: `${delay}ms` }} className="flex flex-col items-center gap-1.5 border-2 border-line bg-surface p-3 text-center animate-land hover:border-pitch active:translate-y-px disabled:opacity-50">
      <EntityImage view={v} size={60} />
      <span className="line-clamp-2 text-sm leading-tight font-bold">{v.short}</span>
      {sub}
    </button>
  );
}

// ── A to Z

function AtoZ({ onFinish, onQuit }: GameProps) {
  const [got, setGot] = useState<Record<string, Player>>({});
  const [started, setStarted] = useState(false);
  const [over, setOver] = useState(false);
  const [miss, setMiss] = useState<string | null>(null);
  const count = Object.keys(got).length;
  const left = useCountdown(AZ_SECONDS, started && !over, () => {
    setOver(true);
    sfx.bust();
    crowd(count >= 15 ? "cheer" : "groan");
  }, started);
  const exclude = useMemo(() => new Set(Object.values(got).map((p) => p.id)), [got]);

  const guess = (sp: SamplePlayer) => {
    const p = full(sp);
    const letter = surnameInitial(p);
    if (!started) setStarted(true);
    if (got[letter]) {
      setMiss(`${letter} is done already`);
      sfx.wrong();
      return;
    }
    setMiss(null);
    const next = { ...got, [letter]: p };
    setGot(next);
    sfx.correct();
    haptics.success();
    if (Object.keys(next).length === AZ_LETTERS.length) {
      setOver(true);
      sfx.roar();
      crowd("cheer");
    }
  };

  const finish = () =>
    onFinish({
      score: count,
      suffix: "/26",
      win: count >= 18,
      headline: count === 26 ? "ALPHABET GOD" : count >= 18 ? "WALKING WIKI" : count >= 10 ? "DECENT" : "ABC",
      subline: `${AZ_SECONDS / 60} minutes, one player per letter`,
      cells: AZ_LETTERS.map((l): Cell => (got[l] ? "g" : "k")),
      recap: AZ_LETTERS.filter((l) => got[l]).map((l) => ({ left: l, mid: playerView(got[l].id).short, right: "", good: true })),
      tierRatio: count / 18,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "LETTERS", value: `${count}/26`, tone: "pitch" }} right={{ label: "TIME", value: started ? Math.ceil(left) : AZ_SECONDS, tone: left <= 20 ? "red" : undefined }} onQuit={onQuit} />
      <Wrap>
        <div className="grid grid-cols-7 gap-1 sm:grid-cols-9">
          {AZ_LETTERS.map((l) => (
            <span key={l} title={got[l]?.name} className={`flex aspect-square items-center justify-center border-2 font-display text-[22px] ${got[l] ? "border-pitch bg-pitch text-on-accent animate-land" : "border-line text-ink-dim"}`}>
              {l}
            </span>
          ))}
        </div>
        {over ? (
          <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
        ) : (
          <>
            <PlayerSearch onPick={guess} exclude={exclude} placeholder={started ? "Any player, any surname letter…" : "Type a player to start the clock…"} />
            {miss && <p className="text-center text-xs text-red">{miss}</p>}
          </>
        )}
        <p className="text-center text-[11px] text-ink-dim">Surname counts: Lionel Messi fills M.</p>
      </Wrap>
    </div>
  );
}

// ── Stat King

function StatKing({ seed, onFinish, onQuit }: GameProps) {
  const { stat, target } = useMemo(() => kingSetup(seed), [seed]);
  const [picks, setPicks] = useState<Player[]>([]);
  const [revealing, setRevealing] = useState<Player | null>(null);
  const used = useMemo(() => new Set(picks.map((p) => p.id)), [picks]);
  const done = picks.length >= KING_PICKS;
  const options = useMemo(() => (done ? [] : kingOptions(seed, picks.length, stat, used)), [seed, picks.length, stat, used, done]);
  const total = picks.reduce((s, p) => s + stat.value(p), 0);

  const choose = (p: Player) => {
    if (revealing) return;
    sfx.unlock();
    sfx.lock();
    setRevealing(p);
    window.setTimeout(() => {
      setPicks((x) => [...x, p]);
      setRevealing(null);
      if (picks.length + 1 >= KING_PICKS) {
        const t = total + stat.value(p);
        sfx.roar();
        crowd(t >= target ? "cheer" : "groan");
      }
    }, 1200);
  };

  const finish = () =>
    onFinish({
      score: total,
      suffix: `/${target}`,
      win: total >= target,
      headline: total >= target * 1.2 ? "STAT KING" : total >= target ? "CROWNED" : "DETHRONED",
      subline: `${stat.label} · ${KING_PICKS} picks`,
      cells: picks.map((p): Cell => (stat.value(p) * KING_PICKS >= target ? "g" : "k")),
      recap: picks.map((p, i) => ({ left: `${i + 1}`, mid: playerView(p.id).short, right: `${stat.value(p)}`, good: stat.value(p) * KING_PICKS >= target })),
      tierRatio: total / target,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: stat.unit, value: <CountUp key={total} to={total} duration={600} onTick={sfx.count} />, tone: total >= target ? "gold" : undefined }} right={{ label: "TARGET", value: target }} progress={Math.min(1, total / target)} onQuit={onQuit} />
      <Wrap>
        <p className="text-center font-pixel text-[15px] text-pitch">TODAY&apos;S STAT: {stat.label}</p>
        {done ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>RESULT ▶</Button>
        ) : (
          <>
            <p className="text-center text-xs tracking-[0.14em] text-ink-dim">PICK {picks.length + 1} OF {KING_PICKS}: WHO HAS THE MOST?</p>
            <div key={picks.length} className="grid grid-cols-3 gap-2">
              {options.map((p, i) => (
                <Choice
                  key={p.id}
                  p={p}
                  delay={i * 100}
                  disabled={!!revealing && revealing.id !== p.id}
                  onPick={() => choose(p)}
                  sub={revealing?.id === p.id ? <span className="font-display text-[28px] text-gold"><CountUp to={stat.value(p)} duration={900} onTick={sfx.count} /></span> : undefined}
                />
              ))}
            </div>
          </>
        )}
      </Wrap>
    </div>
  );
}

// ── Season Sim

function SeasonSim({ seed, onFinish, onQuit }: GameProps) {
  const [xi, setXi] = useState<Player[]>([]);
  const used = useMemo(() => new Set(xi.map((p) => p.id)), [xi]);
  const drafting = xi.length < SEASON_SLOTS.length;
  const options = useMemo(() => (drafting ? seasonOptions(seed, xi.length, used) : []), [seed, xi.length, used, drafting]);
  const season = useMemo(() => (drafting ? null : playSeason(seed, xi)), [drafting, seed, xi]);
  const [week, setWeek] = useState(0);
  const playing = !!season && week < season.results.length;

  useEffect(() => {
    if (!playing || !season) return;
    const t = window.setTimeout(() => {
      const r = season.results[week];
      if (r.gf > r.ga) sfx.correct();
      else if (r.gf < r.ga) sfx.wrong();
      else sfx.tick();
      setWeek((w) => w + 1);
      if (week + 1 === season.results.length) {
        sfx.roar();
        crowd(season.table.findIndex((t) => t.club === null) < 4 ? "cheer" : "groan");
      }
    }, 140);
    return () => clearTimeout(t);
  }, [playing, season, week]);

  const pos = season ? season.table.findIndex((t) => t.club === null) + 1 : 0;
  const me = season?.table.find((t) => t.club === null);
  const finish = () =>
    onFinish({
      score: pos,
      suffix: pos === 1 ? "ST" : pos === 2 ? "ND" : pos === 3 ? "RD" : "TH",
      win: pos <= 4,
      headline: pos === 1 ? "CHAMPIONS" : pos <= 4 ? "TOP FOUR" : pos <= 10 ? "MID TABLE" : pos <= 17 ? "SURVIVED" : "RELEGATED",
      subline: `${me!.pts} pts · W${me!.w} D${me!.d} L${me!.l} · vs all-time XIs`,
      cells: season!.results.map((r): Cell => (r.gf > r.ga ? "g" : r.gf === r.ga ? "y" : "r")),
      recap: season!.table.slice(0, 20).map((t, i) => ({ left: `${i + 1}`, mid: t.club ? clubLabel(t.club) : "YOUR XI", right: `${t.pts}`, good: t.club === null })),
      tierRatio: (21 - pos) / 17,
    });

  if (drafting)
    return (
      <div className="flex flex-1 flex-col">
        <Hud left={{ label: "DRAFT", value: `${xi.length + 1}/11` }} right={{ label: "POSITION", value: SEASON_SLOTS[xi.length].label, tone: "pitch" }} onQuit={onQuit} />
        <Wrap>
          <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">PICK YOUR {SEASON_SLOTS[xi.length].label}. THEN 38 GAMES VS ALL-TIME CLUB XIs.</p>
          <div key={xi.length} className="grid grid-cols-3 gap-2">
            {options.map((p, i) => (
              <Choice key={p.id} p={p} delay={i * 100} onPick={() => { sfx.unlock(); sfx.lock(); setXi((x) => [...x, p]); }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {xi.map((p) => <span key={p.id} className="border border-pitch px-1.5 text-[11px] text-pitch">{playerView(p.id).short}</span>)}
          </div>
        </Wrap>
      </div>
    );

  const shownTable = season?.table ?? [];

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "WEEK", value: `${Math.min(week, 38)}/38` }} right={{ label: "POSITION", value: playing ? "…" : pos, tone: "gold" }} onQuit={onQuit} />
      <Wrap>
        <div className="flex flex-wrap gap-0.5">
          {season!.results.slice(0, week).map((r, i) => (
            <span key={i} title={`${clubLabel(r.opp)} ${r.gf}–${r.ga}`} className={`size-4 ${r.gf > r.ga ? "bg-pitch" : r.gf === r.ga ? "bg-gold" : "bg-red"}`} />
          ))}
        </div>
        {!playing && (
          <>
            <ol className="flex flex-col text-sm">
              {shownTable.map((t, i) => (
                <li key={t.club ?? "me"} className={`flex min-h-8 items-center gap-2 border-b border-line ${t.club === null ? "font-bold text-pitch" : ""}`}>
                  <span className="w-6 text-ink-dim">{i + 1}</span>
                  {t.club ? <ClubBadge code={t.club} size={18} /> : <span className="size-[18px]" />}
                  <span className="flex-1 truncate">{t.club ? clubLabel(t.club) : "YOUR XI"}</span>
                  <span className="w-10 text-right text-ink-dim">{t.gf - t.ga > 0 ? "+" : ""}{t.gf - t.ga}</span>
                  <span className="w-8 text-right font-display text-[18px]">{t.pts}</span>
                </li>
              ))}
            </ol>
            <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
          </>
        )}
      </Wrap>
    </div>
  );
}

// ── Which Legend Are You

function WhichLegend({ onFinish, onQuit }: GameProps) {
  const [answers, setAnswers] = useState<number[]>([]);
  const done = answers.length >= LEGEND_QUIZ.length;
  const key = done ? legendFromAnswers(answers) : null;
  const legend = key ? findByName(LEGEND_NAMES[key].name) : null;

  useEffect(() => {
    if (!legend) return;
    sfx.roar();
    crowd("cheer");
    meme.player(legend.name);
  }, [legend]);

  const finish = () =>
    onFinish({
      score: 1,
      suffix: "",
      win: true,
      headline: "I AM",
      subline: `${LEGEND_NAMES[key!].name}: ${LEGEND_NAMES[key!].line}`,
      cells: answers.map((): Cell => "y"),
    });

  const q = LEGEND_QUIZ[answers.length];
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "QUESTION", value: `${Math.min(answers.length + 1, LEGEND_QUIZ.length)}/${LEGEND_QUIZ.length}` }} onQuit={onQuit} />
      <Wrap className="justify-center">
        {!done ? (
          <div key={answers.length} className="flex flex-col gap-3 animate-rise">
            <p className="text-center font-pixel text-[16px] leading-relaxed text-pitch">{q.q}</p>
            {q.a.map(([text], i) => (
              <Button key={text} variant="secondary" className="min-h-14 text-sm" onClick={() => { sfx.unlock(); sfx.tap(); setAnswers((a) => [...a, i]); }}>
                {text}
              </Button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center animate-land">
            <span className="text-xs tracking-[0.16em] text-ink-dim">YOU ARE</span>
            {legend && <EntityImage view={playerView(legend.id)} size={140} ring="gold" />}
            <span className="font-pixel text-[22px] text-gold">{LEGEND_NAMES[key!].name.toUpperCase()}</span>
            <p className="text-sm text-ink-dim">{LEGEND_NAMES[key!].line}</p>
            <Button variant="primary" block className="min-h-14" onClick={finish}>SHARE IT ▶</Button>
          </div>
        )}
      </Wrap>
    </div>
  );
}

// ── Would You Rather

function WouldRather({ seed, onFinish, onQuit }: GameProps) {
  const rounds = useMemo(() => ratherRounds(seed), [seed]);
  const [picks, setPicks] = useState<(0 | 1)[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const i = picks.length;
  const done = i >= rounds.length && shown === null;

  const pick = (side: 0 | 1) => {
    if (shown !== null) return;
    sfx.unlock();
    sfx.lock();
    setPicks((p) => [...p, side]);
    setShown(i);
    window.setTimeout(() => setShown(null), 1600);
  };

  const finish = () => {
    const withCrowd = picks.filter((p, k) => (ratherSplit(seed, k) >= 50 ? 0 : 1) === p).length;
    onFinish({
      score: withCrowd,
      suffix: `/${rounds.length}`,
      win: true,
      headline: withCrowd >= rounds.length - 2 ? "ONE OF US" : withCrowd <= 2 ? "CONTRARIAN" : "BALANCED",
      subline: "Your calls vs the group",
      cells: picks.map((p, k): Cell => ((ratherSplit(seed, k) >= 50 ? 0 : 1) === p ? "g" : "y")),
      recap: rounds.map((r, k) => ({ left: `${k + 1}`, mid: r[picks[k]], right: "", good: true })),
    });
  };

  const showing = shown !== null ? shown : i;
  const split = ratherSplit(seed, showing);
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "QUESTION", value: `${Math.min(i + (shown !== null ? 0 : 1), rounds.length)}/${rounds.length}` }} onQuit={onQuit} />
      <Wrap className="justify-center">
        {done ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>RESULT ▶</Button>
        ) : (
          <div key={showing} className="flex flex-col gap-3 animate-rise">
            <p className="text-center font-pixel text-[16px] text-pitch">WOULD YOU RATHER…</p>
            {([0, 1] as const).map((side) => {
              const pct = side === 0 ? split : 100 - split;
              const mine = shown !== null && picks[showing] === side;
              return (
                <button key={side} type="button" onClick={() => pick(side)} disabled={shown !== null} className={`relative min-h-20 overflow-hidden border-2 p-4 text-left font-bold ${mine ? "border-gold" : "border-line bg-surface hover:border-pitch"}`}>
                  {shown !== null && <span className="absolute inset-y-0 left-0 bg-pitch/20 transition-[width] duration-700" style={{ width: `${pct}%` }} />}
                  <span className="relative flex items-center justify-between gap-3">
                    <span>{rounds[showing][side]}</span>
                    {shown !== null && <span className="font-display text-[24px] text-gold">{pct}%</span>}
                  </span>
                </button>
              );
            })}
            {i === 0 && shown === null && <p className="text-center text-[11px] text-ink-dim">No right answers. Argue in the group chat.</p>}
          </div>
        )}
      </Wrap>
    </div>
  );
}

// ── Emoji Player

function EmojiPlayer({ seed, onFinish, onQuit }: GameProps) {
  const rounds = useMemo(() => emojiRounds(seed), [seed]);
  const [n, setN] = useState(0);
  const [tries, setTries] = useState(0);
  const [log, setLog] = useState<number[]>([]); // tries used per solved round, 0 = failed
  const [reveal, setReveal] = useState(false);
  const round = rounds[n];
  const done = log.length >= rounds.length;

  const advance = (result: number) => {
    setLog((l) => [...l, result]);
    setReveal(true);
    window.setTimeout(() => {
      setReveal(false);
      setTries(0);
      setN((x) => x + 1);
    }, 1800);
  };

  const guess = (sp: SamplePlayer) => {
    if (reveal || !round) return;
    if (sp.id === round.player.id) {
      sfx.correct();
      haptics.success();
      meme.player(round.player.name);
      advance(tries + 1);
    } else {
      sfx.wrong();
      if (tries + 1 >= EMOJI_GUESSES) advance(0);
      else setTries((t) => t + 1);
    }
  };

  const solved = log.filter((x) => x > 0).length;
  const finish = () =>
    onFinish({
      score: solved,
      suffix: `/${rounds.length}`,
      win: solved >= 4,
      headline: solved === rounds.length ? "FLUENT IN EMOJI" : solved >= 4 ? "GOT THE VIBES" : "😐",
      subline: "Guess the player from emojis",
      cells: log.map((x): Cell => (x === 1 ? "y" : x > 0 ? "g" : "r")),
      recap: rounds.map((r, k) => ({ left: r.clue, mid: playerView(r.player.id).short, right: log[k] ? "✓" : "✗", good: !!log[k] })),
      tierRatio: solved / 4,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "PLAYER", value: `${Math.min(n + 1, rounds.length)}/${rounds.length}` }} right={{ label: "GOT", value: solved, tone: "pitch" }} onQuit={onQuit} />
      <Wrap>
        {done ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>RESULT ▶</Button>
        ) : (
          <>
            <div key={n} className="flex min-h-36 items-center justify-center border-2 border-line bg-surface text-[52px] leading-none animate-land">{round.clue}</div>
            {reveal ? (
              <div className="flex items-center justify-center gap-3 animate-land">
                <EntityImage view={playerView(round.player.id)} size={48} ring={log[log.length - 1] ? "pitch" : "red"} />
                <span className="font-bold">{playerView(round.player.id).short}</span>
              </div>
            ) : (
              <>
                <p className="text-center text-xs text-ink-dim">{EMOJI_GUESSES - tries} guess{EMOJI_GUESSES - tries === 1 ? "" : "es"} left</p>
                <PlayerSearch onPick={guess} placeholder="Who is it?" />
              </>
            )}
          </>
        )}
      </Wrap>
    </div>
  );
}
