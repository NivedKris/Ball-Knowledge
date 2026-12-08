"use client";

import { useEffect, useMemo, useState } from "react";
import { clubLabel, type Player } from "@/data/db";
import { Button } from "@/components/Button";
import { ClubBadge } from "@/components/ClubBadge";
import { EntityImage } from "@/components/EntityImage";
import { useLot } from "@/components/Lot";
import { CountUp } from "@/components/Roll";
import { Hud } from "@/components/game/Hud";
import { LotCard, lotSteps, type LotFact } from "@/components/game/LotCard";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { meme } from "@/lib/meme";
import { sfx } from "@/lib/sfx";
import { ratingOf } from "@/modes/best-xi";
import {
  DIRS, GOALS_MAX_PICKS, GOALS_TARGET, PACKS, PEN_KICKS, SBS_ROUNDS, TIERS,
  bkTier, bracketField, goalOptions, keeperOptions, kick, opponent, pull, sbsPoints, sbsRound, shootoutScore, takerOptions, theirShot, tierPlayers, tierPoints,
  type Dir, type Fate, type Rarity, type Tier,
} from "@/modes/fun-more";
import type { Cell, GameProps } from "@/modes/types";
import { playerView } from "./view";

export default function FunMore(props: GameProps) {
  switch (props.modeId) {
    case "pack-opening":
      return <PackOpening {...props} />;
    case "goals-target":
      return <GoalsTo2000 {...props} />;
    case "bracket":
      return <Bracket {...props} />;
    case "tier-list":
      return <TierList {...props} />;
    case "start-bench-sell":
      return <StartBenchSell {...props} />;
    default:
      return <Shootout {...props} />;
  }
}

function PickCard({ p, onPick, sub, disabled, delay = 0 }: { p: Player; onPick: () => void; sub?: React.ReactNode; disabled?: boolean; delay?: number }) {
  const v = playerView(p.id);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      style={{ animationDelay: `${delay}ms` }}
      className="flex flex-col items-center gap-1.5 border-2 border-line bg-surface p-3 text-center transition-colors animate-land hover:border-pitch active:translate-y-px disabled:opacity-50"
    >
      <EntityImage view={v} size={64} />
      <span className="line-clamp-2 text-sm leading-tight font-bold">{v.short}</span>
      {sub}
    </button>
  );
}

// ── Penalty Shootout

const DIR_LABEL: Record<Dir, string> = { L: "◀ LEFT", C: "▲ MIDDLE", R: "RIGHT ▶" };
const DIR_X: Record<Dir, string> = { L: "-110%", C: "0%", R: "110%" };

function Goal({ keeper, dive, ball, result }: { keeper: Player; dive: Dir | null; ball: Dir | null; result: string | null }) {
  return (
    <div className="relative mx-auto h-36 w-full max-w-sm border-x-4 border-t-4 border-ink bg-[repeating-linear-gradient(90deg,transparent_0_14px,rgb(255_255_255/0.06)_14px_15px),repeating-linear-gradient(0deg,transparent_0_14px,rgb(255_255_255/0.06)_14px_15px)] lg:h-48">
      <div className="absolute bottom-0 left-1/2 transition-transform duration-500 ease-out" style={{ transform: `translateX(-50%) translateX(${dive ? DIR_X[dive] : "0%"}) ${dive && dive !== "C" ? `rotate(${dive === "L" ? -40 : 40}deg)` : ""}` }}>
        <EntityImage view={playerView(keeper.id)} size={56} ring="gold" />
      </div>
      {ball && (
        <span
          className="absolute size-6 rounded-full border-2 border-ink bg-ink transition-all duration-500 ease-out"
          style={{ left: ball === "L" ? "15%" : ball === "C" ? "47%" : "78%", top: result === "MISSED" ? "-30%" : "30%" }}
        />
      )}
      {result && <span className={`absolute inset-x-0 -bottom-10 text-center font-pixel text-[20px] animate-land ${result === "GOAL!" ? "text-pitch" : "text-red"}`}>{result}</span>}
    </div>
  );
}

function Shootout({ seed, onFinish, onQuit }: GameProps) {
  const opp = useMemo(() => opponent(seed), [seed]);
  const keepers = useMemo(() => keeperOptions(seed), [seed]);
  const [myKeeper, setMyKeeper] = useState<Player | null>(null);
  const [kicks, setKicks] = useState<boolean[]>([]);
  const [taker, setTaker] = useState<Player | null>(null);
  const [anim, setAnim] = useState<{ dive: Dir; ball: Dir; result: string } | null>(null);
  const [usedTakers, setUsedTakers] = useState<string[]>([]);
  const n = kicks.length;
  const yourKick = n % 2 === 0;
  const state = shootoutScore(kicks);
  const options = useMemo(() => (yourKick && !state.over ? takerOptions(seed, n, new Set(usedTakers)) : []), [seed, n, yourKick, state.over, usedTakers]);
  const theirTaker = opp.takers[Math.floor(n / 2) % PEN_KICKS];

  const shoot = (dir: Dir) => {
    if (anim || state.over || !myKeeper) return;
    sfx.unlock();
    sfx.tap();
    const r = yourKick ? kick(seed, n, dir, taker!, opp.keeper) : kick(seed, n, theirShot(seed, n), theirTaker, myKeeper, dir);
    const ballDir = yourKick ? dir : theirShot(seed, n);
    setAnim({ dive: r.dive, ball: ballDir, result: r.goal ? "GOAL!" : r.missed ? "MISSED" : "SAVED" });
    window.setTimeout(() => {
      const good = yourKick ? r.goal : !r.goal;
      if (good) {
        sfx.correct();
        haptics.success();
        crowd("cheer");
      } else {
        sfx.wrong();
        haptics.error();
        crowd("groan");
      }
    }, 450);
    window.setTimeout(() => {
      setKicks((k) => [...k, r.goal]);
      setAnim(null);
      if (yourKick) {
        setUsedTakers((u) => [...u, taker!.id]);
        setTaker(null);
      }
    }, 1900);
  };

  const finish = () =>
    onFinish({
      score: state.you,
      suffix: `–${state.them}`,
      win: !!state.won,
      headline: state.won ? (kicks.length > PEN_KICKS * 2 ? "ICE COLD" : "CHAMPIONS") : "HEARTBREAK",
      subline: `vs ${clubLabel(opp.club)} on penalties`,
      cells: kicks.map((g, i): Cell => (i % 2 === 0 ? (g ? "g" : "r") : g ? "k" : "y")),
    });

  const dots = (side: 0 | 1) => kicks.filter((_, i) => i % 2 === side).map((g, i) => <span key={i} className={g ? "text-pitch" : "text-red"}>{g ? "●" : "✕"}</span>);

  if (!myKeeper) {
    return (
      <div className="flex flex-1 flex-col">
        <Hud left={{ label: "PENALTIES", value: "" }} onQuit={onQuit} />
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-6">
          <div className="flex items-center justify-center gap-3 text-sm">
            <span className="text-ink-dim">VS</span>
            <ClubBadge code={opp.club} size={32} />
            <span className="font-bold">{clubLabel(opp.club)}</span>
          </div>
          <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">PICK YOUR KEEPER</p>
          <div className="grid grid-cols-3 gap-2">
            {keepers.map((k, i) => (
              <PickCard key={k.id} p={k} delay={i * 120} onPick={() => { sfx.unlock(); sfx.lock(); setMyKeeper(k); }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "YOU", value: <span className="flex gap-1 text-[16px]">{dots(0)}</span>, tone: "pitch" }} right={{ label: clubLabel(opp.club).slice(0, 12).toUpperCase(), value: <span className="flex gap-1 text-[16px]">{dots(1)}</span> }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <p className="text-center font-display text-[40px] leading-none">
          {state.you} – {state.them}
        </p>
        {state.over ? (
          <div className="flex flex-col items-center gap-4">
            <span className={`font-pixel text-[22px] animate-land ${state.won ? "text-gold" : "text-red"}`}>{state.won ? "YOU WIN!" : "YOU LOSE"}</span>
            <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
              RESULT ▶
            </Button>
          </div>
        ) : yourKick && !taker ? (
          <>
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">KICK {Math.floor(n / 2) + 1}: WHO TAKES IT?</p>
            <div key={n} className="grid grid-cols-3 gap-2">
              {options.map((p, i) => (
                <PickCard key={p.id} p={p} delay={i * 120} onPick={() => { sfx.tap(); setTaker(p); }} />
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">
              {yourKick ? `${playerView(taker!.id).short} STEPS UP. PICK YOUR SPOT.` : `${playerView(theirTaker.id).short} STEPS UP. DIVE!`}
            </p>
            <Goal keeper={yourKick ? opp.keeper : myKeeper} dive={anim?.dive ?? null} ball={anim?.ball ?? null} result={anim?.result ?? null} />
            <div className="mt-10 grid grid-cols-3 gap-2">
              {DIRS.map((d) => (
                <Button key={d} variant={yourKick ? "gold" : "secondary"} className="min-h-14 text-xs" disabled={!!anim} onClick={() => shoot(d)}>
                  {DIR_LABEL[d]}
                </Button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Pack Opening

const RARITY_BORDER: Record<Rarity, string> = { bronze: "border-red/70", silver: "border-ink-dim", gold: "border-gold", rare: "border-gold", icon: "border-pitch" };
const RARITY_TEXT: Record<Rarity, string> = { bronze: "text-red", silver: "text-ink", gold: "text-gold", rare: "text-gold", icon: "text-pitch" };
const PACK_FACTS: LotFact[] = ["nation", "pos", "club"];

function PackOpening({ seed, onFinish, onQuit }: GameProps) {
  const [pulls, setPulls] = useState<{ player: Player; rarity: Rarity }[]>([]);
  const [opening, setOpening] = useState(false);
  const used = useMemo(() => new Set(pulls.map((p) => p.player.id)), [pulls]);
  const next = useMemo(() => (pulls.length < PACKS ? pull(seed, pulls.length, used) : null), [seed, pulls.length, used]);
  const big = next && (next.rarity === "rare" || next.rarity === "icon");
  const steps = lotSteps(PACK_FACTS);
  const [stage, land] = useLot(steps, pulls.length, { first: big ? 900 : 350, gap: big ? 900 : 380, active: opening });
  const landed = opening && stage >= steps;
  const done = pulls.length >= PACKS && !opening;

  useEffect(() => {
    if (!landed || !next) return;
    if (big) {
      sfx.roar();
      haptics.win();
      crowd("cheer");
      if (!meme.player(next.player.name)) meme.moment("hype", 1);
    }
  }, [landed]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = () => {
    if (opening || !next) return;
    sfx.unlock();
    sfx.tap();
    setOpening(true);
  };
  const keep = () => {
    if (!landed || !next) return;
    setPulls((p) => [...p, next]);
    setOpening(false);
  };

  const best = [...pulls].sort((a, b) => b.player.rating - a.player.rating)[0];
  const finish = () =>
    onFinish({
      score: best?.player.rating ?? 0,
      suffix: " BEST",
      win: pulls.some((p) => p.rarity === "rare" || p.rarity === "icon"),
      headline: pulls.some((p) => p.rarity === "icon") ? "ICON PULLED" : pulls.some((p) => p.rarity === "rare") ? "WALKOUT" : "ALL FODDER",
      subline: `Best pull: ${best ? playerView(best.player.id).short : "—"}`,
      cells: pulls.map((p): Cell => (p.rarity === "icon" || p.rarity === "rare" ? "y" : p.rarity === "gold" ? "g" : "k")),
      recap: [...pulls].sort((a, b) => b.player.rating - a.player.rating).map((p) => ({ left: `${p.player.rating}`, mid: playerView(p.player.id).short, right: p.rarity.toUpperCase(), good: p.rarity === "rare" || p.rarity === "icon" })),
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "PACKS", value: `${pulls.length}/${PACKS}` }} right={{ label: "BEST", value: best?.player.rating ?? "–", tone: "gold" }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {opening && next ? (
          <div className={`flex flex-col gap-3 border-4 bg-surface p-5 ${landed ? `${RARITY_BORDER[next.rarity]} ${big ? "animate-pulse" : ""}` : "border-line"}`} onPointerDown={() => !landed && land()}>
            <div className="flex items-baseline justify-between">
              <span className={`font-display text-[56px] leading-none ${landed ? RARITY_TEXT[next.rarity] : "text-line"}`}>{landed ? next.player.rating : "??"}</span>
              <span className={`font-pixel text-[13px] ${landed ? RARITY_TEXT[next.rarity] : "text-ink-dim"}`}>{landed ? next.rarity.toUpperCase() : big ? "✦ WALKOUT ✦" : "…"}</span>
            </div>
            <LotCard view={playerView(next.player.id)} pos={next.player.pos} facts={PACK_FACTS} stage={stage} size={88} ring={landed && big ? "gold" : "pitch"} />
            {landed && (
              <Button variant="primary" block className="min-h-14" onClick={keep}>
                {pulls.length + 1 < PACKS ? "NEXT PACK ▶" : "DONE ▶"}
              </Button>
            )}
          </div>
        ) : done ? (
          <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
            RESULT ▶
          </Button>
        ) : (
          <button type="button" onClick={open} className="flex min-h-48 flex-col items-center justify-center gap-2 border-4 border-gold bg-surface text-gold hover:bg-gold hover:text-on-accent active:translate-y-px">
            <span className="font-pixel text-[22px]">OPEN PACK</span>
            <span className="text-xs tracking-[0.14em]">{PACKS - pulls.length} LEFT</span>
          </button>
        )}
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
          {pulls.map((p) => (
            <div key={p.player.id} className={`flex flex-col items-center gap-0.5 border-2 bg-surface p-1 text-center ${RARITY_BORDER[p.rarity]}`}>
              <span className={`font-display text-[16px] leading-none ${RARITY_TEXT[p.rarity]}`}>{p.player.rating}</span>
              <EntityImage view={playerView(p.player.id)} size={32} />
              <span className="line-clamp-2 text-[8px] leading-tight font-bold">{playerView(p.player.id).short}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Goals to 2000

function GoalsTo2000({ seed, onFinish, onQuit }: GameProps) {
  const [picks, setPicks] = useState<Player[]>([]);
  const [revealing, setRevealing] = useState<Player | null>(null);
  const [banked, setBanked] = useState(false);
  const used = useMemo(() => new Set(picks.map((p) => p.id)), [picks]);
  const total = picks.reduce((s, p) => s + p.goals, 0);
  const bust = total > GOALS_TARGET;
  const done = bust || banked || picks.length >= GOALS_MAX_PICKS;
  const options = useMemo(() => (done ? [] : goalOptions(seed, picks.length, used)), [seed, picks.length, used, done]);

  const choose = (p: Player) => {
    if (revealing) return;
    sfx.unlock();
    sfx.lock();
    setRevealing(p);
    window.setTimeout(() => {
      setPicks((x) => [...x, p]);
      setRevealing(null);
      const t = total + p.goals;
      if (t > GOALS_TARGET) {
        sfx.bust();
        crowd("groan");
      } else if (p.goals >= 500) {
        sfx.correct();
        crowd("cheer");
      }
    }, 1300);
  };

  const finish = () =>
    onFinish({
      score: bust ? 0 : total,
      suffix: `/${GOALS_TARGET}`,
      win: !bust && total >= 1800,
      headline: bust ? "BUST" : total === GOALS_TARGET ? "PERFECT" : total >= 1900 ? "SO CLOSE" : total >= 1800 ? "BANKED IT" : "PLAYED SAFE",
      subline: `${picks.length} players${bust ? ` · went to ${total}` : ""}`,
      cells: picks.map((p): Cell => (p.goals >= 500 ? "y" : "g")).concat(bust ? ["r"] : []),
      recap: picks.map((p, i) => ({ left: `${i + 1}`, mid: playerView(p.id).short, right: `${p.goals}`, good: true })),
      tierRatio: bust ? 0 : total / 1800,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "GOALS", value: <CountUp key={total} from={Math.max(0, total - (picks.at(-1)?.goals ?? 0))} to={total} duration={700} onTick={sfx.count} />, tone: bust ? "red" : "gold" }} right={{ label: "TARGET", value: GOALS_TARGET }} progress={Math.min(1, total / GOALS_TARGET)} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {done ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className={`font-pixel text-[24px] animate-land ${bust ? "text-red" : "text-gold"}`}>{bust ? "BUST!" : `${total}`}</span>
            <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
              RESULT ▶
            </Button>
          </div>
        ) : (
          <>
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">PICK ONE. CAREER GOALS ADD UP. OVER {GOALS_TARGET} IS A BUST.</p>
            <div key={picks.length} className="grid grid-cols-3 gap-2">
              {options.map((p, i) => (
                <PickCard
                  key={p.id}
                  p={p}
                  delay={i * 120}
                  disabled={!!revealing && revealing.id !== p.id}
                  onPick={() => choose(p)}
                  sub={revealing?.id === p.id ? <span className="font-display text-[28px] leading-none text-gold"><CountUp to={p.goals} duration={1000} onTick={sfx.count} /></span> : <span className="text-[10px] text-ink-dim">{p.pos}</span>}
                />
              ))}
            </div>
            {picks.length > 0 && (
              <Button variant="ghost" className="min-h-12" disabled={!!revealing} onClick={() => { sfx.lock(); setBanked(true); }}>
                BANK {total} ✋
              </Button>
            )}
          </>
        )}
        <ol className="flex flex-col gap-1">
          {picks.map((p) => (
            <li key={p.id} className="flex items-center gap-2 border-b border-line py-1 text-sm">
              <EntityImage view={playerView(p.id)} size={24} />
              <span className="flex-1 font-bold">{playerView(p.id).short}</span>
              <span className="font-display text-[18px] text-gold">+{p.goals}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// ── Knockout Bracket

const ROUND_NAMES = ["ROUND OF 16", "QUARTER-FINALS", "SEMI-FINALS", "FINAL"];

function Bracket({ seed, onFinish, onQuit }: GameProps) {
  const field = useMemo(() => bracketField(seed), [seed]);
  const [rounds, setRounds] = useState<Player[][]>(() => [field]);
  const [winners, setWinners] = useState<Player[]>([]);
  const [agree, setAgree] = useState(0);
  const current = rounds[rounds.length - 1];
  const tie = winners.length;
  const champion = current.length === 1 ? current[0] : null;
  const a = current[tie * 2];
  const b = current[tie * 2 + 1];

  const pick = (w: Player) => {
    sfx.unlock();
    sfx.lock();
    haptics.lock();
    const other = w === a ? b : a;
    if (ratingOf(w) >= ratingOf(other)) setAgree((x) => x + 1);
    const next = [...winners, w];
    if (next.length * 2 >= current.length) {
      setRounds((r) => [...r, next]);
      setWinners([]);
      if (next.length === 1) {
        sfx.roar();
        crowd("cheer");
        meme.player(w.name);
      }
    } else setWinners(next);
  };

  const finish = () =>
    onFinish({
      score: agree,
      suffix: "/15",
      win: true,
      headline: "CHAMPION",
      subline: `${playerView(champion!.id).short} wins it all · ${agree}/15 ties agree with BK ratings`,
      cells: rounds.slice(1).map((r): Cell => (r.length === 1 ? "y" : "g")),
      recap: rounds.slice(1).map((r, i) => ({ left: ROUND_NAMES[i].split(" ")[0], mid: r.map((p) => playerView(p.id).short).join(", "), right: "", good: true })),
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: champion ? "CHAMPION" : ROUND_NAMES[rounds.length - 1], value: champion ? "🏆" : `${tie + 1}/${current.length / 2}` }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {champion ? (
          <div className="flex flex-col items-center gap-4 text-center animate-land">
            <EntityImage view={playerView(champion.id)} size={140} ring="gold" />
            <span className="font-pixel text-[22px] text-gold">{playerView(champion.id).short}</span>
            <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>
              RESULT ▶
            </Button>
          </div>
        ) : (
          <>
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">WHO GOES THROUGH?</p>
            <div key={`${rounds.length}-${tie}`} className="relative grid grid-cols-2 gap-3">
              <PickCard p={a} onPick={() => pick(a)} />
              <PickCard p={b} delay={120} onPick={() => pick(b)} />
              <span className="pointer-events-none absolute top-1/2 left-1/2 flex size-10 -translate-1/2 items-center justify-center border-2 border-gold bg-bg font-display text-[20px] text-gold">VS</span>
            </div>
          </>
        )}
        <div className="flex flex-wrap justify-center gap-1">
          {(rounds[rounds.length - 2] ?? []).map((p) => (
            <span key={p.id} className={`text-[10px] ${current.includes(p) ? "text-pitch" : "text-ink-dim line-through"}`}>
              {playerView(p.id).short}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Tier List

const TIER_BG: Record<Tier, string> = { S: "bg-gold", A: "bg-pitch", B: "bg-blue", C: "bg-ink-dim", D: "bg-red" };

function TierList({ seed, onFinish, onQuit }: GameProps) {
  const players = useMemo(() => tierPlayers(seed), [seed]);
  const [placed, setPlaced] = useState<Record<string, Tier>>({});
  const i = Object.keys(placed).length;
  const current = players[i];
  const done = i >= players.length;
  const [reveal, landReveal] = useLot(players.length, `rev:${done}`, { first: 400, gap: 250, active: done });
  const points = players.reduce((s, p) => s + (placed[p.id] ? tierPoints(placed[p.id], bkTier(ratingOf(p))) : 0), 0);

  const place = (t: Tier) => {
    if (!current) return;
    sfx.unlock();
    sfx.lock();
    setPlaced((x) => ({ ...x, [current.id]: t }));
  };

  const finish = () =>
    onFinish({
      score: points,
      suffix: "/100",
      win: points >= 60,
      headline: points >= 80 ? "SCOUT" : points >= 60 ? "GOOD EYE" : "HOT TAKES",
      subline: "Your tiers vs BK ratings",
      cells: players.map((p): Cell => (placed[p.id] === bkTier(ratingOf(p)) ? "g" : tierPoints(placed[p.id], bkTier(ratingOf(p))) ? "y" : "r")),
      recap: players.map((p) => ({ left: placed[p.id], mid: playerView(p.id).short, right: `BK ${bkTier(ratingOf(p))}`, good: placed[p.id] === bkTier(ratingOf(p)) })),
      tierRatio: points / 60,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "PLAYER", value: `${Math.min(i + 1, players.length)}/${players.length}` }} right={done ? { label: "POINTS", value: points, tone: "gold" } : undefined} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))]" onPointerDown={() => done && reveal < players.length && landReveal()}>
        {TIERS.map((t) => (
          <div key={t} className="flex min-h-14 items-center gap-2 border border-line">
            <span className={`flex w-12 shrink-0 self-stretch items-center justify-center font-display text-[28px] text-on-accent ${TIER_BG[t]}`}>{t}</span>
            <div className="flex flex-wrap gap-1 py-1">
              {players.filter((p) => placed[p.id] === t).map((p) => {
                const k = players.indexOf(p);
                const shown = done && reveal > k;
                const right = bkTier(ratingOf(p)) === t;
                return (
                  <span key={p.id} className="relative animate-land" title={playerView(p.id).name}>
                    <EntityImage view={playerView(p.id)} size={40} ring={shown ? (right ? "pitch" : "red") : "line"} />
                    {shown && !right && <span className="absolute -right-1 -bottom-1 bg-bg px-0.5 text-[9px] font-bold text-red">{bkTier(ratingOf(p))}</span>}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
        {current ? (
          <div key={current.id} className="flex flex-col items-center gap-3 border-2 border-pitch bg-surface p-4 animate-land">
            <div className="flex items-center gap-3">
              <EntityImage view={playerView(current.id)} size={56} ring="pitch" />
              <span className="text-lg font-bold">{playerView(current.id).short}</span>
            </div>
            <div className="grid w-full grid-cols-5 gap-1.5">
              {TIERS.map((t) => (
                <button key={t} type="button" onClick={() => place(t)} className={`min-h-12 font-display text-[26px] text-on-accent active:translate-y-px ${TIER_BG[t]}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : (
          reveal >= players.length && (
            <Button variant="primary" block className="min-h-14 text-base" onClick={finish}>
              RESULT ▶
            </Button>
          )
        )}
      </div>
    </div>
  );
}

// ── Start, Bench, Sell

const FATES: Fate[] = ["start", "bench", "sell"];
const FATE_STYLE: Record<Fate, string> = { start: "border-pitch text-pitch", bench: "border-gold text-gold", sell: "border-red text-red" };

function StartBenchSell({ seed, onFinish, onQuit }: GameProps) {
  const [n, setN] = useState(0);
  const [fates, setFates] = useState<Record<string, Fate>>({});
  const [scores, setScores] = useState<number[]>([]);
  const players = useMemo(() => sbsRound(seed, n), [seed, n]);
  const assigned = players.filter((p) => fates[p.id]).length;
  const nextFate = FATES[assigned];
  const roundDone = assigned === 3;
  const done = scores.length >= SBS_ROUNDS;

  const tap = (p: Player) => {
    if (fates[p.id] || roundDone) return;
    sfx.unlock();
    sfx.lock();
    const next = { ...fates, [p.id]: nextFate };
    // The last one gets the last fate automatically.
    const left = players.filter((x) => !next[x.id]);
    if (left.length === 1) next[left[0].id] = FATES[2];
    setFates(next);
    if (left.length <= 1) {
      const pts = sbsPoints(players, next);
      setScores((s) => [...s, pts]);
      if (pts === 3) {
        sfx.correct();
        crowd("cheer");
      }
    }
  };

  const total = scores.reduce((s, x) => s + x, 0);
  const finish = () =>
    onFinish({
      score: total,
      suffix: `/${SBS_ROUNDS * 3}`,
      win: total >= 10,
      headline: total >= 13 ? "SPORTING DIRECTOR" : total >= 10 ? "GOOD CALLS" : "SACKED",
      subline: "Start the best, sell the worst (BK ratings)",
      cells: scores.map((s): Cell => (s === 3 ? "g" : s >= 1 ? "y" : "r")),
      tierRatio: total / 10,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "ROUND", value: `${Math.min(n + 1, SBS_ROUNDS)}/${SBS_ROUNDS}` }} right={{ label: "POINTS", value: total, tone: "gold" }} onQuit={onQuit} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <p className={`text-center text-sm font-bold tracking-[0.14em] ${roundDone ? "text-ink-dim" : FATE_STYLE[nextFate].split(" ")[1]}`}>
          {roundDone ? "BK'S CALL: BEST STARTS, WORST IS SOLD" : `TAP WHO YOU ${nextFate.toUpperCase()}`}
        </p>
        <div key={n} className="grid grid-cols-3 gap-2">
          {players.map((p, i) => {
            const f = fates[p.id];
            const bkRank = [...players].sort((x, y) => ratingOf(y) - ratingOf(x)).indexOf(p);
            return (
              <button key={p.id} type="button" onClick={() => tap(p)} disabled={!!f} style={{ animationDelay: `${i * 120}ms` }} className={`flex flex-col items-center gap-1.5 border-2 bg-surface p-3 text-center animate-land ${f ? FATE_STYLE[f] : "border-line hover:border-pitch"}`}>
                <EntityImage view={playerView(p.id)} size={60} />
                <span className="line-clamp-2 text-sm leading-tight font-bold text-ink">{playerView(p.id).short}</span>
                {f && <span className="text-xs font-bold tracking-[0.12em]">{f.toUpperCase()}</span>}
                {roundDone && <span className={`text-[10px] ${FATES[bkRank] === f ? "text-pitch" : "text-red"}`}>BK: {FATES[bkRank].toUpperCase()}</span>}
              </button>
            );
          })}
        </div>
        {roundDone &&
          (done ? (
            <Button variant="primary" block className="min-h-14" onClick={finish}>
              RESULT ▶
            </Button>
          ) : (
            <Button variant="primary" block className="min-h-14" onClick={() => { setFates({}); setN((x) => x + 1); }}>
              NEXT ▶
            </Button>
          ))}
      </div>
    </div>
  );
}
