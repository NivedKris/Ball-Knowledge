"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clubLabel, playerById, type Player } from "@/data/db";
import type { SamplePlayer } from "@/data/players.sample";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { Hud } from "@/components/game/Hud";
import { PlayerSearch } from "@/components/game/PlayerSearch";
import { useCountdown } from "@/components/game/Timer";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { matches, rarityPoints, type Crit } from "@/modes/grid";
import {
  BOTH_ROUNDS, BOTH_SECONDS, CONNECTIONS_MISTAKES, NAME5_SECONDS, NAME5_TARGET, TIMELINE_ROUNDS, WORDLE_GUESSES,
  bothRound, connectionsPuzzle, markGuess, name5Round, surnameOf, timelinePoints, timelineRound, wordleTarget, type LetterMark,
} from "@/modes/know-more";
import type { Cell, GameProps } from "@/modes/types";
import { POSITION_NAMES } from "@/modes/career";
import { HeaderTile, critLabel } from "./grid";
import { playerView } from "./view";

export default function KnowMore(props: GameProps) {
  switch (props.modeId) {
    case "wordle":
      return <Wordle {...props} />;
    case "connections":
      return <Connections {...props} />;
    case "timeline":
      return <Timeline {...props} />;
    case "name-five":
      return <Name5 {...props} />;
    default:
      return <PlayedForBoth {...props} />;
  }
}

const full = (p: SamplePlayer) => (playerById(p.id) ?? p) as Player;

function TimeBar({ left, total }: { left: number; total: number }) {
  return (
    <div aria-hidden className="h-2 w-full border border-line">
      <div className={`h-full transition-[width] duration-100 ${left <= 5 ? "bg-red" : "bg-pitch"}`} style={{ width: `${(left / total) * 100}%` }} />
    </div>
  );
}

// ── Played for Both

function PlayedForBoth({ seed, onFinish, onQuit }: GameProps) {
  const [n, setN] = useState(0);
  const [results, setResults] = useState<({ player: Player; points: number } | null)[]>([]);
  const [a, b] = useMemo(() => bothRound(seed, n), [seed, n]);
  const [landed, land] = useLot(2, n, { first: 500, gap: 500 });
  const ready = landed >= 2;
  const answered = results.length > n;
  const done = results.length >= BOTH_ROUNDS;
  const used = useMemo(() => new Set(results.filter(Boolean).map((r) => r!.player.id)), [results]);

  const next = useCallback((r: { player: Player; points: number } | null) => {
    setResults((x) => (x.length > n ? x : [...x, r]));
    window.setTimeout(() => setN((x) => (x + 1 < BOTH_ROUNDS ? x + 1 : x)), 1400);
  }, [n]);

  const left = useCountdown(BOTH_SECONDS, ready && !answered && !done, () => {
    sfx.bust();
    next(null);
  }, n);

  const guess = (p: SamplePlayer) => {
    if (answered) return;
    const pl = full(p);
    if (matches(pl, a) && matches(pl, b)) {
      const points = rarityPoints(pl);
      sfx.correct();
      haptics.success();
      meme.player(pl.name);
      next({ player: pl, points });
    } else {
      sfx.wrong();
      haptics.error();
      next(null);
    }
  };

  const score = results.reduce((s, r) => s + (r?.points ?? 0), 0);
  const finish = () =>
    onFinish({
      score,
      suffix: `/${BOTH_ROUNDS * 100}`,
      win: results.filter(Boolean).length >= 4,
      headline: results.every(Boolean) ? "CROSSED OVER" : results.filter(Boolean).length >= 3 ? "WELL TRAVELLED" : "STAY LOYAL",
      subline: `${results.filter(Boolean).length}/${BOTH_ROUNDS} rounds · rarer answers score more`,
      cells: results.map((r): Cell => (r ? (r.points >= 70 ? "y" : "g") : "r")),
      recap: results.map((r, i) => {
        const [ca, cb] = bothRound(seed, i);
        return { left: `${i + 1}`, mid: `${critLabel(ca)} + ${critLabel(cb)}: ${r ? playerView(r.player.id).short : "—"}`, right: r ? `+${r.points}` : "", good: !!r };
      }),
      tierRatio: results.filter(Boolean).length / 4,
    });

  const last = results[n];
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "ROUND", value: `${Math.min(n + 1, BOTH_ROUNDS)}/${BOTH_ROUNDS}` }} right={{ label: "POINTS", value: score, tone: "gold" }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-10" onPointerDown={() => !ready && land()}>
        <div key={n} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <HeaderTile crit={a} spinning={landed < 1} />
          <span className="font-display text-[36px] text-gold">+</span>
          <HeaderTile crit={b} spinning={landed < 2} />
        </div>
        {ready && !done && !answered && <TimeBar left={left} total={BOTH_SECONDS} />}
        {done && answered ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
            RESULT ▶
          </Button>
        ) : answered ? (
          <div className={`flex items-center justify-center gap-3 border-2 p-3 animate-land ${last ? "border-pitch" : "border-red"}`}>
            {last ? (
              <>
                <EntityImage view={playerView(last.player.id)} size={48} ring="pitch" />
                <span className="font-bold">{playerView(last.player.id).short}</span>
                <span className="font-display text-[24px] text-gold">+{last.points}</span>
              </>
            ) : (
              <span className="text-sm text-red">No. Moving on…</span>
            )}
          </div>
        ) : ready ? (
          <PlayerSearch onPick={guess} exclude={used} placeholder="Played for both…" />
        ) : null}
      </div>
    </div>
  );
}

// ── Football Wordle

const KEYS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const MARK_BG: Record<LetterMark, string> = { hit: "bg-pitch text-on-accent border-pitch", near: "bg-gold text-on-accent border-gold", miss: "bg-surface text-ink-dim border-line" };

function Wordle({ seed, onFinish, onQuit }: GameProps) {
  const target = useMemo(() => wordleTarget(seed), [seed]);
  const answer = surnameOf(target);
  const len = answer.length;
  const [rows, setRows] = useState<string[]>([]);
  const [typing, setTyping] = useState("");
  const [shake, setShake] = useState(0);
  const won = rows.includes(answer);
  const done = won || rows.length >= WORDLE_GUESSES;
  const v = playerView(target.id);

  const keyMarks = new Map<string, LetterMark>();
  const rank = { hit: 3, near: 2, miss: 1 } as const;
  for (const r of rows) {
    const marks = markGuess(r, answer);
    for (let i = 0; i < r.length; i++) {
      const prev = keyMarks.get(r[i]);
      if (!prev || rank[marks[i]] > rank[prev]) keyMarks.set(r[i], marks[i]);
    }
  }

  const press = (k: string) => {
    if (done) return;
    sfx.unlock();
    if (k === "⌫") return setTyping((t) => t.slice(0, -1));
    if (k === "↵") {
      if (typing.length !== len) {
        setShake((s) => s + 1);
        sfx.wrong();
        return;
      }
      const next = [...rows, typing];
      setRows(next);
      setTyping("");
      if (typing === answer) {
        sfx.correct();
        sfx.roar();
        crowd("cheer");
        meme.player(target.name);
      } else if (next.length >= WORDLE_GUESSES) {
        sfx.bust();
        crowd("groan");
      } else sfx.lock();
      return;
    }
    sfx.tick();
    setTyping((t) => (t.length < len ? t + k : t));
  };

  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") pressRef.current("↵");
      else if (e.key === "Backspace") pressRef.current("⌫");
      else if (/^[a-z]$/i.test(e.key)) pressRef.current(e.key.toUpperCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const finish = () =>
    onFinish({
      score: won ? WORDLE_GUESSES + 1 - rows.length : 0,
      suffix: `/${WORDLE_GUESSES}`,
      win: won,
      headline: won ? (rows.length <= 2 ? "GENIUS" : rows.length <= 4 ? "GOT HIM" : "PHEW") : "NO IDEA",
      subline: `${v.short}${won ? ` in ${rows.length}` : ""}`,
      cells: rows.map((r): Cell => (r === answer ? "g" : markGuess(r, answer).some((m) => m !== "miss") ? "y" : "k")),
      tierRatio: won ? (WORDLE_GUESSES + 1 - rows.length) / 3 : 0,
    });

  const hint = rows.length >= 4 ? `${POSITION_NAMES[target.pos]} · ${v.nation.name}` : rows.length >= 2 ? POSITION_NAMES[target.pos] : `${len} letters · a famous surname`;
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "GUESS", value: `${Math.min(rows.length + 1, WORDLE_GUESSES)}/${WORDLE_GUESSES}` }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-4 px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <p className="text-center text-xs tracking-[0.14em] text-ink-dim">{done ? "" : hint.toUpperCase()}</p>
        <div className="flex flex-col gap-1.5">
          {Array.from({ length: WORDLE_GUESSES }, (_, r) => {
            const word = rows[r] ?? (r === rows.length ? typing : "");
            const marks = rows[r] ? markGuess(rows[r], answer) : null;
            return (
              <div key={`${r}-${r === rows.length ? shake : 0}`} className={`flex gap-1.5 ${r === rows.length && shake ? "animate-shake" : ""}`}>
                {Array.from({ length: len }, (_, i) => (
                  <span
                    key={i}
                    style={marks ? { animationDelay: `${i * 90}ms` } : undefined}
                    className={`flex size-11 items-center justify-center border-2 font-display text-[28px] leading-none ${marks ? `${MARK_BG[marks[i]]} animate-land` : word[i] ? "border-ink-dim" : "border-line"}`}
                  >
                    {word[i] ?? ""}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
        {done ? (
          <div className="flex w-full flex-col items-center gap-3 animate-rise">
            <div className="flex items-center gap-3">
              <EntityImage view={v} size={56} ring={won ? "pitch" : "red"} />
              <span className="text-lg font-bold">{v.short}</span>
            </div>
            <Button variant="primary" block className="min-h-14 text-base" onClick={finish}>
              RESULT ▶
            </Button>
          </div>
        ) : (
          <div className="mt-auto flex w-full flex-col gap-1.5">
            {KEYS.map((row, ri) => (
              <div key={row} className="flex justify-center gap-1">
                {ri === 2 && <Key label="↵" wide onPress={press} />}
                {row.split("").map((k) => (
                  <Key key={k} label={k} mark={keyMarks.get(k)} onPress={press} />
                ))}
                {ri === 2 && <Key label="⌫" wide onPress={press} />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Key({ label, mark, wide, onPress }: { label: string; mark?: LetterMark; wide?: boolean; onPress: (k: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPress(label)}
      className={`flex h-12 items-center justify-center border text-sm font-bold active:translate-y-px ${wide ? "w-12" : "w-[8.4%] min-w-7"} ${mark ? MARK_BG[mark] : "border-line bg-surface"}`}
    >
      {label}
    </button>
  );
}

// ── Connections

const GROUP_BG = ["bg-gold", "bg-pitch", "bg-blue", "bg-red"];

function Connections({ seed, onFinish, onQuit }: GameProps) {
  const groups = useMemo(() => connectionsPuzzle(seed), [seed]);
  const tiles = useMemo(() => {
    const all = groups.flatMap((g) => g.players);
    // Decorative order would be fine, but keep it seeded so a daily looks the same for everyone.
    let h = 0;
    for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return all.map((p, i) => ({ p, k: (h ^ (i * 2654435761)) >>> 0 })).sort((x, y) => x.k - y.k).map((x) => x.p);
  }, [groups, seed]);
  const [solved, setSolved] = useState<number[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [shake, setShake] = useState(0);
  const [oneAway, setOneAway] = useState(false);
  const done = solved.length === 4 || mistakes >= CONNECTIONS_MISTAKES;
  const shown = done ? [0, 1, 2, 3].filter((i) => !solved.includes(i)) : [];

  const toggle = (id: string) => {
    sfx.unlock();
    sfx.tap();
    setOneAway(false);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 4 ? [...p, id] : p));
  };

  const submit = () => {
    const gi = groups.findIndex((g) => picked.every((id) => g.players.some((p) => p.id === id)));
    if (gi >= 0) {
      setSolved((s) => [...s, gi]);
      setPicked([]);
      sfx.correct();
      haptics.success();
      if (solved.length === 3) crowd("cheer");
    } else {
      const best = Math.max(...groups.map((g) => picked.filter((id) => g.players.some((p) => p.id === id)).length));
      setOneAway(best === 3);
      setMistakes((m) => m + 1);
      setShake((s) => s + 1);
      sfx.wrong();
      haptics.error();
      if (mistakes + 1 >= CONNECTIONS_MISTAKES) crowd("groan");
    }
  };

  const finish = () =>
    onFinish({
      score: solved.length,
      suffix: "/4",
      win: solved.length === 4,
      headline: solved.length === 4 ? (mistakes === 0 ? "FLAWLESS" : "CONNECTED") : solved.length >= 2 ? "HALFWAY" : "DISCONNECTED",
      subline: `${mistakes} mistake${mistakes === 1 ? "" : "s"}`,
      cells: [0, 1, 2, 3].map((i): Cell => (solved.includes(i) ? "g" : "r")),
      recap: groups.map((g, i) => ({ left: `${i + 1}`, mid: critLabel(g.crit), right: solved.includes(i) ? "✓" : "✗", good: solved.includes(i) })),
      tierRatio: solved.length / 4,
    });

  const rest = tiles.filter((p) => !solved.some((gi) => groups[gi].players.includes(p)) && !shown.some((gi) => groups[gi].players.includes(p)));
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "GROUPS", value: `${solved.length}/4`, tone: "pitch" }} right={{ label: "MISTAKES", value: "●".repeat(CONNECTIONS_MISTAKES - mistakes) || "–", tone: "red" }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-2 px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <p className="text-center text-xs tracking-[0.14em] text-ink-dim">FIND FOUR GROUPS OF FOUR: SAME CLUB OR COUNTRY</p>
        {[...solved, ...shown].map((gi) => (
          <div key={gi} className={`flex flex-col items-center gap-1 p-2 text-on-accent animate-land ${solved.includes(gi) ? GROUP_BG[gi] : "bg-red/70"}`}>
            <span className="text-xs font-bold tracking-[0.12em] uppercase">{critLabel(groups[gi].crit)}</span>
            <span className="text-center text-[11px] leading-tight font-bold">{groups[gi].players.map((p) => playerView(p.id).short).join(" · ")}</span>
          </div>
        ))}
        <div key={shake} className={`grid grid-cols-4 gap-1.5 ${shake ? "animate-shake" : ""}`}>
          {rest.map((p) => {
            const v = playerView(p.id);
            const on = picked.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                disabled={done}
                onClick={() => toggle(p.id)}
                className={`flex aspect-square flex-col items-center justify-center gap-1 border-2 p-1 text-center transition-colors ${on ? "border-gold bg-gold/20" : "border-line bg-surface hover:border-pitch"}`}
              >
                <EntityImage view={v} size={40} ring={on ? "gold" : "line"} />
                <span className="line-clamp-2 text-[9px] leading-tight font-bold lg:text-xs">{v.short}</span>
              </button>
            );
          })}
        </div>
        {oneAway && <p className="text-center text-xs font-bold text-gold animate-rise">ONE AWAY…</p>}
        {done ? (
          <Button variant="primary" block className="min-h-14 text-base" onClick={finish}>
            RESULT ▶
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" className="min-h-12" disabled={!picked.length} onClick={() => setPicked([])}>
              CLEAR
            </Button>
            <Button variant="primary" className="min-h-12" disabled={picked.length !== 4} onClick={submit}>
              SUBMIT
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Timeline

function Timeline({ seed, onFinish, onQuit }: GameProps) {
  const [n, setN] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const round = useMemo(() => timelineRound(seed, n), [seed, n]);
  const truth = round.clubs.map((c) => c.club);
  const shuffled = useMemo(() => {
    // Seeded shuffle that never starts already solved.
    const truth = round.clubs.map((c) => c.club);
    const arr = [...truth];
    let h = n + 7;
    for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    for (let i = arr.length - 1; i > 0; i--) {
      h = (h * 1103515245 + 12345) >>> 0;
      const j = h % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.every((c, i) => c === truth[i])) arr.reverse();
    return arr;
  }, [round, seed, n]);
  const [order, setOrder] = useState<string[]>([]);
  const checked = order.length === truth.length;
  const done = scores.length >= TIMELINE_ROUNDS;
  const v = playerView(round.player.id);

  const tap = (club: string) => {
    if (checked) return;
    sfx.unlock();
    const next = [...order, club];
    setOrder(next);
    if (next.length === truth.length) {
      const pts = timelinePoints(next, truth);
      setScores((s) => [...s, pts]);
      if (pts === truth.length) {
        sfx.correct();
        haptics.success();
        crowd("cheer");
      } else sfx.wrong();
    } else sfx.tap();
  };

  const nextRound = () => {
    setOrder([]);
    setN((x) => x + 1);
  };

  const finish = () => {
    const perfect = scores.filter((s, i) => s === timelineRound(seed, i).clubs.length).length;
    onFinish({
      score: perfect,
      suffix: `/${TIMELINE_ROUNDS}`,
      win: perfect >= 3,
      headline: perfect === TIMELINE_ROUNDS ? "HISTORIAN" : perfect >= 3 ? "KNOWS HIS STUFF" : "TIME TRAVEL",
      subline: "Careers in the right order",
      cells: scores.map((s, i): Cell => (s === timelineRound(seed, i).clubs.length ? "g" : s >= 2 ? "y" : "r")),
      recap: scores.map((s, i) => ({ left: `${i + 1}`, mid: playerView(timelineRound(seed, i).player.id).short, right: `${s}/${timelineRound(seed, i).clubs.length}`, good: s === timelineRound(seed, i).clubs.length })),
      tierRatio: perfect / 3,
    });
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "PLAYER", value: `${Math.min(n + 1, TIMELINE_ROUNDS)}/${TIMELINE_ROUNDS}` }} right={{ label: "PERFECT", value: scores.filter((s, i) => s === timelineRound(seed, i).clubs.length).length, tone: "gold" }} onQuit={onQuit} />
      <div key={n} className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-rise lg:pt-10">
        <div className="flex items-center gap-3">
          <EntityImage view={v} size={56} ring="pitch" />
          <div className="flex flex-col">
            <span className="text-lg font-bold">{v.short}</span>
            <span className="text-xs text-ink-dim">TAP HIS CLUBS IN ORDER, FIRST TO LAST</span>
          </div>
        </div>
        <ol className="flex flex-col gap-1.5">
          {truth.map((_, i) => {
            const club = order[i];
            const ok = checked && club === truth[i];
            return (
              <li key={i} className={`flex min-h-12 items-center gap-3 border-2 px-3 ${club ? (checked ? (ok ? "border-pitch" : "border-red") : "border-ink-dim") : "border-dashed border-line"}`}>
                <span className="w-6 font-display text-[22px] text-ink-dim">{i + 1}</span>
                {club ? (
                  <span className="flex flex-1 items-center gap-2 animate-land">
                    <ClubBadge code={club} size={24} />
                    <span className="text-sm font-bold">{clubLabel(club)}</span>
                  </span>
                ) : (
                  <span className="flex-1" />
                )}
                {checked && <span className="text-xs text-ink-dim">{round.clubs[truth.indexOf(club)].from}</span>}
                {checked && !ok && <span className="text-xs text-red">→ {clubLabel(truth[i])}</span>}
              </li>
            );
          })}
        </ol>
        {!checked ? (
          <div className="flex flex-wrap justify-center gap-2">
            {shuffled.filter((c) => !order.includes(c)).map((c) => (
              <button key={c} type="button" onClick={() => tap(c)} className="flex min-h-12 items-center gap-2 border-2 border-line bg-surface px-3 hover:border-pitch active:translate-y-px">
                <ClubBadge code={c} size={24} />
                <span className="text-sm font-bold">{clubLabel(c)}</span>
              </button>
            ))}
            {order.length > 0 && (
              <Button variant="ghost" className="min-h-12" onClick={() => setOrder((o) => o.slice(0, -1))}>
                UNDO
              </Button>
            )}
          </div>
        ) : done ? (
          <Button variant="primary" block className="min-h-14 text-base" onClick={finish}>
            RESULT ▶
          </Button>
        ) : (
          <Button variant="primary" block className="min-h-14 text-base" onClick={nextRound}>
            NEXT PLAYER ▶
          </Button>
        )}
      </div>
    </div>
  );
}

// ── Name 5

function Name5({ seed, onFinish, onQuit }: GameProps) {
  const crit = useMemo<Crit>(() => name5Round(seed), [seed]);
  const [found, setFound] = useState<Player[]>([]);
  const [wrong, setWrong] = useState(0);
  const [landed, land] = useLot(1, seed, { first: 1000 });
  const ready = landed >= 1;
  const [timeUp, setTimeUp] = useState(false);
  const done = found.length >= NAME5_TARGET || timeUp;
  const left = useCountdown(NAME5_SECONDS, ready && !done, () => {
    setTimeUp(true);
    sfx.bust();
  }, seed);
  const exclude = useMemo(() => new Set(found.map((p) => p.id)), [found]);

  useEffect(() => {
    if (found.length >= NAME5_TARGET) {
      sfx.roar();
      crowd("cheer");
    }
  }, [found.length]);

  const guess = (p: SamplePlayer) => {
    if (done) return;
    const pl = full(p);
    if (matches(pl, crit)) {
      setFound((f) => [...f, pl]);
      sfx.correct();
      haptics.success();
    } else {
      setWrong((w) => w + 1);
      sfx.wrong();
      haptics.error();
    }
  };

  const points = found.reduce((s, p) => s + rarityPoints(p), 0);
  const finish = () =>
    onFinish({
      score: found.length,
      suffix: `/${NAME5_TARGET}`,
      win: found.length >= NAME5_TARGET,
      headline: found.length >= NAME5_TARGET ? (NAME5_SECONDS - left < 20 ? "RAPID FIRE" : "NAMED FIVE") : found.length >= 3 ? "RAN OUT" : "BLANK",
      subline: `${critLabel(crit)} · ${points} rarity points`,
      cells: Array.from({ length: NAME5_TARGET }, (_, i): Cell => (found[i] ? (rarityPoints(found[i]) >= 70 ? "y" : "g") : "r")),
      recap: found.map((p, i) => ({ left: `${i + 1}`, mid: playerView(p.id).short, right: `+${rarityPoints(p)}`, good: true })),
      tierRatio: found.length / NAME5_TARGET,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "NAMED", value: `${found.length}/${NAME5_TARGET}`, tone: "pitch" }} right={{ label: "TIME", value: Math.ceil(left), tone: left <= 10 ? "red" : undefined }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-10" onPointerDown={() => !ready && land()}>
        <div className="flex items-center gap-4">
          <div className="w-24 shrink-0">
            <HeaderTile crit={crit} spinning={!ready} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] tracking-[0.14em] text-ink-dim">NAME {NAME5_TARGET} IN {NAME5_SECONDS} SECONDS</span>
            <span className="text-lg font-bold uppercase">{ready ? critLabel(crit) : "…"}</span>
            {wrong > 0 && <span className="text-xs text-red">{wrong} wrong</span>}
          </div>
        </div>
        {ready && !done && <TimeBar left={left} total={NAME5_SECONDS} />}
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: NAME5_TARGET }, (_, i) => (
            <div key={i} className={`flex aspect-[3/4] flex-col items-center justify-center gap-1 border-2 p-1 text-center ${found[i] ? "border-pitch animate-land" : "border-dashed border-line"}`}>
              {found[i] ? (
                <>
                  <EntityImage view={playerView(found[i].id)} size={36} ring="pitch" />
                  <span className="line-clamp-2 text-[8px] leading-tight font-bold">{playerView(found[i].id).short}</span>
                </>
              ) : (
                <span className="font-display text-[24px] text-line">{i + 1}</span>
              )}
            </div>
          ))}
        </div>
        {done ? (
          <Button variant="primary" block className="min-h-14 text-base" onClick={finish}>
            RESULT ▶
          </Button>
        ) : ready ? (
          <PlayerSearch onPick={guess} exclude={exclude} placeholder="Quick, name one…" />
        ) : null}
      </div>
    </div>
  );
}
