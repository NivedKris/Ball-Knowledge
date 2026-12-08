"use client";
/* eslint-disable @next/next/no-img-element -- API-Football photos, logos and stadium images via the optimiser */

import { use, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { useLot } from "@/components/Lot";
import { CountUp } from "@/components/Roll";
import { Hud } from "@/components/game/Hud";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { img } from "@/lib/img";
import { sfx } from "@/lib/sfx";
import {
  CABINET_PICKS, CABINET_TARGET, CAREER_STEPS, GUESS_ROUNDS, STADIUM_ROUNDS,
  cabinetOptions, clubHLRound, clubWinner, guessPoints, guessRound, jobsInOrder, managerCareer, mhlRound, stadiumRound,
  type ClubFacts, type Manager,
} from "@/modes/managers";
import type { Cell, GameProps } from "@/modes/types";

const cache = new Map<string, Promise<unknown>>();
function loadJson<T>(url: string): Promise<T> {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : [])).catch(() => []));
  return cache.get(url) as Promise<T>;
}

export default function ManagerGames(props: GameProps) {
  const managers = use(loadJson<Manager[]>("/data/managers.json"));
  const clubs = use(loadJson<ClubFacts[]>("/data/club-facts.json"));
  const needsClubs = ["stadium-guess", "club-hl", "manager-career"].includes(props.modeId);
  if ((needsClubs ? clubs : managers).length < 6)
    return (
      <div className="flex flex-1 flex-col">
        <Hud left={{ label: "COMING SOON", value: "" }} onQuit={props.onQuit} />
        <p className="p-8 text-center text-sm text-ink-dim">This mode&apos;s data hasn&apos;t been collected yet.</p>
      </div>
    );
  switch (props.modeId) {
    case "manager-hl":
      return <ManagerHL {...props} managers={managers} />;
    case "trophy-cabinet":
      return <TrophyCabinet {...props} managers={managers} />;
    case "stadium-guess":
      return <StadiumGuess {...props} clubs={clubs} />;
    case "club-hl":
      return <ClubHL {...props} clubs={clubs} />;
    case "manager-career":
      return <ManagerCareer {...props} clubs={clubs} />;
    default:
      return <GuessManager {...props} managers={managers} />;
  }
}

const Wrap = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={`mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-8 ${className ?? ""}`}>{children}</div>
);
const Face = ({ m, size = 64, ring = "border-line" }: { m: Manager; size?: number; ring?: string }) => (
  <span className={`inline-flex shrink-0 overflow-hidden rounded-full border-2 bg-bg ${ring}`} style={{ width: size, height: size }}>
    <img src={img(m.photo, size)!} alt={m.name} width={size} height={size} className="size-full object-cover object-top" />
  </span>
);
const Logo = ({ src, size = 28 }: { src: string; size?: number }) => <img src={img(src, size)!} alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
const year = (d: string | null) => (d ? d.slice(0, 4) : "now");

// ── Guess the Manager

function GuessManager({ seed, onFinish, onQuit, managers }: GameProps & { managers: Manager[] }) {
  const [n, setN] = useState(0);
  const [shown, setShown] = useState(1);
  const [picked, setPicked] = useState<number | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const round = useMemo(() => guessRound(seed, n, managers), [seed, n, managers]);
  const jobs = jobsInOrder(round.manager);
  const done = scores.length >= GUESS_ROUNDS;

  const pick = (m: Manager) => {
    if (picked !== null) return;
    sfx.unlock();
    setPicked(m.id);
    const ok = m.id === round.manager.id;
    setScores((s) => [...s, ok ? guessPoints(shown) : 0]);
    if (ok) {
      sfx.correct();
      haptics.success();
      if (shown <= 2) crowd("cheer");
    } else sfx.wrong();
  };
  const next = () => {
    setPicked(null);
    setShown(1);
    setN((x) => x + 1);
  };

  const total = scores.reduce((s, x) => s + x, 0);
  const finish = () =>
    onFinish({
      score: total,
      suffix: `/${GUESS_ROUNDS * 5}`,
      win: total >= 15,
      headline: total >= 20 ? "DIRECTOR OF FOOTBALL" : total >= 15 ? "KNOWS HIS GAFFERS" : "WHO'S THE GAFFER?",
      subline: "Managers from their clubs",
      cells: scores.map((s): Cell => (s >= 4 ? "y" : s > 0 ? "g" : "r")),
      tierRatio: total / 15,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "MANAGER", value: `${Math.min(n + 1, GUESS_ROUNDS)}/${GUESS_ROUNDS}` }} right={{ label: "POINTS", value: total, tone: "gold" }} onQuit={onQuit} />
      <Wrap>
        <ol className="flex flex-col gap-1.5">
          {jobs.slice(0, picked !== null ? jobs.length : shown).map((j, i) => (
            <li key={`${j.team}-${i}`} className="flex min-h-11 items-center gap-3 border-2 border-line bg-surface px-3 animate-land">
              <Logo src={j.logo} />
              <span className="flex-1 text-sm font-bold">{j.team}</span>
              <span className="text-xs text-ink-dim">{year(j.start)}–{year(j.end)}</span>
            </li>
          ))}
        </ol>
        {picked === null && shown < jobs.length && (
          <Button variant="ghost" className="min-h-11" onClick={() => { sfx.tap(); setShown((s) => s + 1); }}>
            NEXT CLUB (−1 POINT)
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          {round.options.map((m) => {
            const state = picked === null ? "" : m.id === round.manager.id ? "border-pitch" : m.id === picked ? "border-red" : "opacity-50";
            return (
              <button key={m.id} type="button" disabled={picked !== null} onClick={() => pick(m)} className={`flex items-center gap-2 border-2 border-line bg-surface p-2 text-left hover:border-pitch ${state}`}>
                <Face m={m} size={44} />
                <span className="text-sm leading-tight font-bold">{m.name}</span>
              </button>
            );
          })}
        </div>
        {picked !== null &&
          (done ? (
            <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
          ) : (
            <Button variant="primary" block className="min-h-14" onClick={next}>NEXT ▶</Button>
          ))}
      </Wrap>
    </div>
  );
}

// ── Manager Higher or Lower (trophies)

function ManagerHL({ seed, onFinish, onQuit, managers }: GameProps & { managers: Manager[] }) {
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<0 | 1 | null>(null);
  const [log, setLog] = useState<boolean[]>([]);
  const pair = useMemo(() => mhlRound(seed, n, managers), [seed, n, managers]);
  const winner: 0 | 1 = pair[0].trophies.length >= pair[1].trophies.length ? 0 : 1;
  const streak = log.filter(Boolean).length;

  const pick = (side: 0 | 1) => {
    if (picked !== null) return;
    sfx.unlock();
    setPicked(side);
    const ok = side === winner;
    const next = [...log, ok];
    setLog(next);
    if (ok) {
      sfx.correct();
      if ((streak + 1) % 5 === 0) crowd("cheer");
      window.setTimeout(() => { setPicked(null); setN((x) => x + 1); }, 1400);
    } else {
      sfx.wrong();
      crowd("groan");
      window.setTimeout(
        () =>
          onFinish({
            score: streak,
            suffix: " IN A ROW",
            win: streak >= 6,
            headline: streak >= 10 ? "TROPHY HUNTER" : streak >= 6 ? "SILVERWARE" : "EMPTY CABINET",
            subline: "Which manager won more trophies?",
            cells: next.map((x): Cell => (x ? "g" : "r")),
            tierRatio: streak / 6,
          }),
        1800,
      );
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "STREAK", value: streak, tone: streak >= 5 ? "gold" : undefined }} onQuit={onQuit} />
      <Wrap>
        <p className="text-center font-pixel text-[15px] text-pitch">MORE TROPHIES?</p>
        <div key={n} className="grid grid-cols-2 gap-3 animate-rise">
          {pair.map((m, i) => (
            <button key={m.id} type="button" disabled={picked !== null} onClick={() => pick(i as 0 | 1)} className={`flex flex-col items-center gap-2 border-2 bg-surface p-4 text-center ${picked === null ? "border-line hover:border-pitch" : i === winner ? "border-pitch" : "border-red animate-shake"}`}>
              <Face m={m} size={96} ring={picked !== null && i === winner ? "border-pitch" : "border-line"} />
              <span className="font-bold">{m.name}</span>
              <span className="font-display text-[40px] leading-none">{picked !== null ? <CountUp to={m.trophies.length} duration={700} onTick={sfx.count} /> : <span className="text-line">?</span>}</span>
            </button>
          ))}
        </div>
      </Wrap>
    </div>
  );
}

// ── Trophy Cabinet

function TrophyCabinet({ seed, onFinish, onQuit, managers }: GameProps & { managers: Manager[] }) {
  const [picks, setPicks] = useState<Manager[]>([]);
  const [revealing, setRevealing] = useState<Manager | null>(null);
  const [banked, setBanked] = useState(false);
  const used = useMemo(() => new Set(picks.map((m) => m.id)), [picks]);
  const total = picks.reduce((s, m) => s + m.trophies.length, 0);
  const bust = total > CABINET_TARGET;
  const done = bust || banked || picks.length >= CABINET_PICKS;
  const options = useMemo(() => (done ? [] : cabinetOptions(seed, picks.length, managers, used)), [seed, picks.length, managers, used, done]);

  const choose = (m: Manager) => {
    if (revealing) return;
    sfx.unlock();
    sfx.lock();
    setRevealing(m);
    window.setTimeout(() => {
      setPicks((p) => [...p, m]);
      setRevealing(null);
      if (total + m.trophies.length > CABINET_TARGET) {
        sfx.bust();
        crowd("groan");
      }
    }, 1200);
  };

  const finish = () =>
    onFinish({
      score: bust ? 0 : total,
      suffix: `/${CABINET_TARGET}`,
      win: !bust && total >= CABINET_TARGET * 0.85,
      headline: bust ? "BUST" : total === CABINET_TARGET ? "PERFECT" : total >= CABINET_TARGET * 0.85 ? "FULL CABINET" : "PLAYED SAFE",
      subline: "Managers' trophies, don't go over",
      cells: picks.map((): Cell => "g").concat(bust ? ["r"] : []),
      recap: picks.map((m, i) => ({ left: `${i + 1}`, mid: m.name, right: `${m.trophies.length}`, good: true })),
      tierRatio: bust ? 0 : total / (CABINET_TARGET * 0.85),
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "TROPHIES", value: total, tone: bust ? "red" : "gold" }} right={{ label: "TARGET", value: CABINET_TARGET }} progress={Math.min(1, total / CABINET_TARGET)} onQuit={onQuit} />
      <Wrap>
        {done ? (
          <>
            <span className={`text-center font-pixel text-[24px] animate-land ${bust ? "text-red" : "text-gold"}`}>{bust ? "BUST!" : total}</span>
            <Button variant="primary" block className="min-h-16 text-lg" onClick={finish}>RESULT ▶</Button>
          </>
        ) : (
          <>
            <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">PICK A MANAGER. HIS TROPHIES ADD UP. OVER {CABINET_TARGET} IS A BUST.</p>
            <div key={picks.length} className="grid grid-cols-3 gap-2">
              {options.map((m) => (
                <button key={m.id} type="button" disabled={!!revealing && revealing.id !== m.id} onClick={() => choose(m)} className="flex flex-col items-center gap-1.5 border-2 border-line bg-surface p-3 text-center animate-land hover:border-pitch disabled:opacity-50">
                  <Face m={m} size={56} />
                  <span className="text-xs leading-tight font-bold">{m.name}</span>
                  {revealing?.id === m.id && <span className="font-display text-[26px] text-gold"><CountUp to={m.trophies.length} duration={900} onTick={sfx.count} /></span>}
                </button>
              ))}
            </div>
            {picks.length > 0 && <Button variant="ghost" className="min-h-12" onClick={() => setBanked(true)}>BANK {total} ✋</Button>}
          </>
        )}
      </Wrap>
    </div>
  );
}

// ── Stadium Guess

function StadiumGuess({ seed, onFinish, onQuit, clubs }: GameProps & { clubs: ClubFacts[] }) {
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [log, setLog] = useState<boolean[]>([]);
  const round = useMemo(() => stadiumRound(seed, n, clubs), [seed, n, clubs]);
  const done = log.length >= STADIUM_ROUNDS;

  const pick = (c: ClubFacts) => {
    if (picked !== null) return;
    sfx.unlock();
    setPicked(c.id);
    const ok = c.id === round.club.id;
    setLog((l) => [...l, ok]);
    if (ok) sfx.correct();
    else sfx.wrong();
  };

  const score = log.filter(Boolean).length;
  const finish = () =>
    onFinish({
      score,
      suffix: `/${STADIUM_ROUNDS}`,
      win: score >= 6,
      headline: score === STADIUM_ROUNDS ? "GROUNDHOPPER" : score >= 6 ? "BEEN THERE" : "LOST",
      subline: "Name the club from its stadium",
      cells: log.map((x): Cell => (x ? "g" : "r")),
      tierRatio: score / 6,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "STADIUM", value: `${Math.min(n + 1, STADIUM_ROUNDS)}/${STADIUM_ROUNDS}` }} right={{ label: "RIGHT", value: score, tone: "pitch" }} onQuit={onQuit} />
      <Wrap>
        <div className="relative aspect-video w-full overflow-hidden border-2 border-line bg-surface">
          <img key={n} src={img(round.club.venue.image, 384)!} alt="" className="size-full object-cover animate-land" />
          {picked !== null && (
            <span className="absolute inset-x-0 bottom-0 bg-bg/85 p-2 text-center text-sm font-bold">
              {round.club.venue.name} · {round.club.venue.city} · {round.club.venue.capacity.toLocaleString("en-GB")}
            </span>
          )}
        </div>
        <div key={n} className="grid grid-cols-2 gap-2">
          {round.options.map((c) => (
            <button key={c.id} type="button" disabled={picked !== null} onClick={() => pick(c)} className={`flex min-h-14 items-center gap-2 border-2 bg-surface px-2 text-left text-sm font-bold ${picked === null ? "border-line hover:border-pitch" : c.id === round.club.id ? "border-pitch" : c.id === picked ? "border-red" : "border-line opacity-50"}`}>
              <Logo src={c.logo} />
              {c.name}
            </button>
          ))}
        </div>
        {picked !== null &&
          (done ? (
            <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
          ) : (
            <Button variant="primary" block className="min-h-14" onClick={() => { setPicked(null); setN((x) => x + 1); }}>NEXT ▶</Button>
          ))}
      </Wrap>
    </div>
  );
}

// ── Club Higher or Lower (capacity / founded)

function ClubHL({ seed, onFinish, onQuit, clubs }: GameProps & { clubs: ClubFacts[] }) {
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [log, setLog] = useState<boolean[]>([]);
  const r = useMemo(() => clubHLRound(seed, n, clubs), [seed, n, clubs]);
  const win = clubWinner(r);
  const streak = log.filter(Boolean).length;

  const pick = (side: "a" | "b") => {
    if (picked) return;
    sfx.unlock();
    setPicked(side);
    const ok = side === win;
    const next = [...log, ok];
    setLog(next);
    if (ok) {
      sfx.correct();
      window.setTimeout(() => { setPicked(null); setN((x) => x + 1); }, 1400);
    } else {
      sfx.wrong();
      crowd("groan");
      window.setTimeout(() => onFinish({ score: streak, suffix: " IN A ROW", win: streak >= 6, headline: streak >= 10 ? "CLUB HISTORIAN" : streak >= 6 ? "KNOWS GROUNDS" : "AWAY DAY", subline: "Bigger stadium, older club", cells: next.map((x): Cell => (x ? "g" : "r")), tierRatio: streak / 6 }), 1800);
    }
  };

  const value = (c: ClubFacts) => (r.stat === "capacity" ? c.venue.capacity.toLocaleString("en-GB") : String(c.founded));
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "STREAK", value: streak, tone: streak >= 5 ? "gold" : undefined }} onQuit={onQuit} />
      <Wrap>
        <p className="text-center font-pixel text-[15px] text-pitch">{r.stat === "capacity" ? "BIGGER STADIUM?" : "FOUNDED FIRST?"}</p>
        <div key={n} className="grid grid-cols-2 gap-3 animate-rise">
          {(["a", "b"] as const).map((side) => {
            const c = r[side];
            return (
              <button key={side} type="button" disabled={!!picked} onClick={() => pick(side)} className={`flex flex-col items-center gap-2 border-2 bg-surface p-4 text-center ${!picked ? "border-line hover:border-pitch" : side === win ? "border-pitch" : "border-red animate-shake"}`}>
                <Logo src={c.logo} size={72} />
                <span className="font-bold">{c.name}</span>
                <span className="text-[11px] text-ink-dim">{c.venue.name}</span>
                <span className="font-display text-[30px] leading-none">{picked ? value(c) : <span className="text-line">?</span>}</span>
              </button>
            );
          })}
        </div>
      </Wrap>
    </div>
  );
}

// ── Manager Career sim

function ManagerCareer({ seed, onFinish, onQuit, clubs }: GameProps & { clubs: ClubFacts[] }) {
  const stages = useMemo(() => managerCareer(seed, clubs), [seed, clubs]);
  const [asked, setAsked] = useState(0);
  const [stage] = useLot(1, asked, { first: 900, active: asked > 0 });
  const landed = asked === 0 ? 0 : asked - 1 + (stage >= 1 ? 1 : 0);
  const spinning = asked > landed;
  const done = landed >= stages.length;
  const trophies = stages.slice(0, landed).reduce((s, x) => s + x.trophies, 0);
  const sackings = stages.slice(0, landed).filter((x) => x.sacked).length;

  useEffect(() => {
    if (landed === 0) return;
    const s = stages[landed - 1];
    if (s.sacked) {
      sfx.bust();
      crowd("groan");
    } else if (s.trophies >= 2) {
      sfx.roar();
      crowd("cheer");
    }
  }, [landed, stages]);

  const club = (name: string) => clubs.find((c) => c.name === name);
  const finish = () =>
    onFinish({
      score: trophies,
      suffix: " TROPHIES",
      win: trophies >= 5,
      headline: trophies >= 10 ? "SPECIAL ONE" : trophies >= 5 ? "SERIAL WINNER" : sackings >= 3 ? "SACK RACE" : "JOURNEYMAN",
      subline: `${stages.length} jobs · sacked ${sackings} time${sackings === 1 ? "" : "s"}`,
      cells: stages.map((s): Cell => (s.sacked ? "r" : s.trophies >= 2 ? "y" : "g")),
      recap: stages.map((s) => ({ left: s.label.split(" ")[0], mid: s.club, right: s.sacked ? "SACKED" : `${s.trophies} 🏆`, good: !s.sacked })),
      tierRatio: trophies / 5,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "TROPHIES", value: trophies, tone: "gold" }} right={{ label: "SACKED", value: sackings, tone: "red" }} onQuit={onQuit} />
      <Wrap>
        <ol className="flex flex-col gap-2">
          {stages.map((s, i) => {
            const shown = i < landed;
            const spin = spinning && i === landed;
            const c = club(s.club);
            return (
              <li key={i} className={`flex min-h-16 items-center gap-3 border-2 px-3 ${shown ? (s.sacked ? "border-red" : "border-pitch") : spin ? "border-gold" : "border-dashed border-line"}`}>
                <span className="w-20 text-[10px] font-bold tracking-[0.12em] text-ink-dim">{CAREER_STEPS[i]}</span>
                {shown ? (
                  <span className="flex flex-1 items-center gap-2 animate-land">
                    {c && <Logo src={c.logo} />}
                    <span className="flex flex-col">
                      <span className="text-sm font-bold">{s.club}</span>
                      <span className="text-xs text-ink-dim">{s.years} season{s.years === 1 ? "" : "s"} · {s.trophies} trophies{s.sacked ? " · SACKED" : ""}</span>
                    </span>
                  </span>
                ) : (
                  <span className="flex-1 text-ink-dim">{spin ? <span className="animate-pulse">ringing your agent…</span> : "?"}</span>
                )}
              </li>
            );
          })}
        </ol>
        {done ? (
          <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
        ) : (
          <Button variant="gold" block className="min-h-14 text-base" disabled={spinning} onClick={() => { sfx.unlock(); sfx.tap(); setAsked((a) => a + 1); }}>
            {spinning ? "…" : `${CAREER_STEPS[landed]} ▶`}
          </Button>
        )}
      </Wrap>
    </div>
  );
}
