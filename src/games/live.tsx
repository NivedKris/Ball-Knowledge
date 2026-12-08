"use client";
/* eslint-disable @next/next/no-img-element -- API-Football logos and photos via the optimiser */

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/Button";
import { Hud } from "@/components/game/Hud";
import { crowd } from "@/lib/crowd";
import { haptics } from "@/lib/haptics";
import { img } from "@/lib/img";
import { usePredictions } from "@/lib/predictions";
import { sfx } from "@/lib/sfx";
import { FINISHED, LIVE, TABLE_SIZE, classicSeason, dateKey, gridRows, nameMatches, predictionPoints, seasonLabel, tablePoints } from "@/modes/live";
import type { Cell, GameProps } from "@/modes/types";
import type { LineupPlayer, LiveFixture, Lineup, SquadPlayer, TableRow } from "@/server/api-football";

export default function LiveGame(props: GameProps) {
  switch (props.modeId) {
    case "last-night-xi":
      return <LastNightXI {...props} />;
    case "name-squad":
      return <NameSquad {...props} />;
    case "classic-table":
      return <ClassicTable {...props} />;
    default:
      return <Predict {...props} />;
  }
}

// ── data

type Loaded<T> = { state: "loading" } | { state: "error"; error: string } | { state: "ok"; data: T };

function useLive<T>(url: string | null): Loaded<T> {
  const [res, setRes] = useState<{ url: string | null; value: Loaded<T> }>({ url: null, value: { state: "loading" } });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetch(url)
      .then((r) => r.json() as Promise<{ ok: boolean; data?: T; error?: string }>)
      .then((j) => alive && setRes({ url, value: j.ok ? { state: "ok", data: j.data as T } : { state: "error", error: j.error ?? "Live data unavailable" } }))
      .catch(() => alive && setRes({ url, value: { state: "error", error: "Offline?" } }));
    return () => {
      alive = false;
    };
  }, [url]);
  return res.url === url ? res.value : { state: "loading" };
}

const Logo = ({ src, size = 24 }: { src: string; size?: number }) => <img src={img(src, size)!} alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />;

function Status<T>({ data, children }: { data: Loaded<T>; children: (d: T) => React.ReactNode }) {
  if (data.state === "loading") return <p className="animate-pulse text-center text-xs tracking-[0.14em] text-ink-dim">LOADING LIVE DATA…</p>;
  if (data.state === "error") return <p className="text-center text-sm text-red">Live data unavailable: {data.error}</p>;
  return <>{children(data.data)}</>;
}

const Wrap = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pt-8">{children}</div>
);

const kickoffTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// ── Predict the Scores

const DAYS = [
  { label: "YESTERDAY", offset: -1 },
  { label: "TODAY", offset: 0 },
  { label: "TOMORROW", offset: 1 },
];

function Predict({ onFinish, onQuit }: GameProps) {
  const [now] = useState(() => new Date());
  const [day, setDay] = useState(1);
  const date = dateKey(now, DAYS[day].offset);
  const data = useLive<LiveFixture[]>(`/api/live/fixtures?date=${date}`);
  const picks = usePredictions((s) => s.picks);
  const setPick = usePredictions((s) => s.set);
  // Points for finished matches you predicted on the day you're looking at.
  const results: Record<string, number> = {};
  if (data.state === "ok")
    for (const f of data.data) {
      const p = picks[f.id];
      if (p && FINISHED.has(f.status) && f.goals.home !== null && f.goals.away !== null) results[f.id] = predictionPoints(p, { home: f.goals.home, away: f.goals.away });
    }

  const total = Object.values(results).reduce((s, x) => s + x, 0);
  const finish = () => {
    const mine = Object.entries(picks).filter(([, p]) => p.date === date);
    onFinish({
      score: total,
      suffix: " PTS",
      win: total >= 5,
      headline: "MY PREDICTIONS",
      subline: `${DAYS[day].label.toLowerCase()} · ${mine.length} predictions · 3 for exact, 1 for the result`,
      cells: mine.map(([id]): Cell => (results[id] === 3 ? "y" : results[id] === 1 ? "g" : results[id] === 0 ? "r" : "k")),
      recap: mine.map(([id, p]) => ({ left: results[id] !== undefined ? `+${results[id]}` : "·", mid: `${p.home_name} ${p.home}–${p.away} ${p.away_name}`, right: "", good: (results[id] ?? 0) > 0 })),
    });
  };

  const bump = (f: LiveFixture, side: "home" | "away", d: number) => {
    const cur = picks[f.id] ?? { home: 0, away: 0, date, home_name: f.home.name, away_name: f.away.name };
    const next = { ...cur, [side]: Math.max(0, Math.min(9, cur[side] + d)) };
    sfx.unlock();
    sfx.tick();
    setPick(f.id, next);
  };

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: `POINTS ${DAYS[day].label}`, value: total, tone: "gold" }} right={{ label: "PICKS", value: Object.values(picks).filter((p) => p.date === date).length }} onQuit={onQuit} />
      <Wrap>
        <div className="grid grid-cols-3 gap-1">
          {DAYS.map((d, i) => (
            <button key={d.label} type="button" onClick={() => { sfx.tap(); setDay(i); }} className={`min-h-11 border-2 text-xs font-bold tracking-[0.12em] ${i === day ? "border-pitch text-pitch" : "border-line text-ink-dim"}`}>
              {d.label}
            </button>
          ))}
        </div>
        <Status data={data}>
          {(fixtures) =>
            fixtures.length === 0 ? (
              <p className="text-center text-sm text-ink-dim">No big games on this day.</p>
            ) : (
              <ol className="flex flex-col gap-1.5">
                {fixtures.map((f, i) => {
                  const p = picks[f.id];
                  const open = f.status === "NS" && new Date(f.kickoff) > now;
                  const done = FINISHED.has(f.status);
                  const live = LIVE.has(f.status);
                  const pts = results[f.id];
                  return (
                    <li key={f.id} className="flex flex-col gap-1 border border-line bg-surface p-2">
                      {(i === 0 || fixtures[i - 1].league.id !== f.league.id) && <span className="text-[10px] font-bold tracking-[0.14em] text-pitch">{f.league.name.toUpperCase()}</span>}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <span className="flex min-w-0 items-center justify-end gap-1.5 text-right text-sm font-bold">
                          <span className="truncate">{f.home.name}</span>
                          <Logo src={f.home.logo} />
                        </span>
                        <span className="flex flex-col items-center">
                          {open ? (
                            <span className="flex items-center gap-1">
                              <Stepper value={p?.home} onUp={() => bump(f, "home", 1)} onDown={() => bump(f, "home", -1)} />
                              <span className="text-ink-dim">–</span>
                              <Stepper value={p?.away} onUp={() => bump(f, "away", 1)} onDown={() => bump(f, "away", -1)} />
                            </span>
                          ) : (
                            <span className={`font-display text-[26px] leading-none ${live ? "text-red" : ""}`}>
                              {f.goals.home ?? "-"}–{f.goals.away ?? "-"}
                            </span>
                          )}
                          <span className="text-[10px] text-ink-dim">
                            {open ? kickoffTime(f.kickoff) : live ? `LIVE ${f.minute ?? ""}'` : done ? "FT" : f.status}
                            {!open && p ? ` · you ${p.home}–${p.away}` : ""}
                            {pts !== undefined ? ` · +${pts}` : ""}
                          </span>
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold">
                          <Logo src={f.away.logo} />
                          <span className="truncate">{f.away.name}</span>
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )
          }
        </Status>
        <p className="text-center text-[11px] text-ink-dim">Picks lock at kick-off. 3 points for the exact score, 1 for the result. Share your card with the group.</p>
        <Button variant="primary" block className="min-h-14" onClick={finish}>
          MY CARD ▶
        </Button>
      </Wrap>
    </div>
  );
}

function Stepper({ value, onUp, onDown }: { value?: number; onUp: () => void; onDown: () => void }) {
  return (
    <span className="flex flex-col items-center">
      <button type="button" onClick={onUp} aria-label="More goals" className="h-6 w-9 text-xs text-ink-dim hover:text-pitch">▲</button>
      <span className={`font-display text-[24px] leading-none ${value === undefined ? "text-line" : "text-gold"}`}>{value ?? "?"}</span>
      <button type="button" onClick={onDown} aria-label="Fewer goals" className="h-6 w-9 text-xs text-ink-dim hover:text-pitch">▼</button>
    </span>
  );
}

// ── Pick a recent match (finished)

function usePlayedMatches() {
  const [now] = useState(() => new Date());
  const y = useLive<LiveFixture[]>(`/api/live/fixtures?date=${dateKey(now, -1)}`);
  const t = useLive<LiveFixture[]>(`/api/live/fixtures?date=${dateKey(now, 0)}`);
  if (y.state === "loading" || t.state === "loading") return { state: "loading" } as Loaded<LiveFixture[]>;
  const list = [...(y.state === "ok" ? y.data : []), ...(t.state === "ok" ? t.data : [])].filter((f) => FINISHED.has(f.status) || LIVE.has(f.status));
  if (!list.length && (y.state === "error" || t.state === "error")) return { state: "error", error: y.state === "error" ? y.error : (t as { error: string }).error } as Loaded<LiveFixture[]>;
  return { state: "ok", data: list } as Loaded<LiveFixture[]>;
}

function MatchPicker({ title, onPick, teams }: { title: string; onPick: (f: LiveFixture, side: "home" | "away") => void; teams?: boolean }) {
  const data = usePlayedMatches();
  return (
    <Wrap>
      <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">{title}</p>
      <Status data={data}>
        {(list) =>
          list.length === 0 ? (
            <p className="text-center text-sm text-ink-dim">No big games finished in the last day. Try again after tonight&apos;s matches.</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {list.map((f) => (
                <li key={f.id} className="grid grid-cols-2 gap-1.5">
                  {(["home", "away"] as const).map((side) => (
                    <button key={side} type="button" onClick={() => { sfx.unlock(); sfx.tap(); onPick(f, side); }} className="flex min-h-14 items-center gap-2 border-2 border-line bg-surface px-2 text-left hover:border-pitch">
                      <Logo src={f[side].logo} size={28} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-bold">{f[side].name}</span>
                        {!teams && <span className="text-[10px] text-ink-dim">{f.home.name.split(" ")[0]} {f.goals.home}–{f.goals.away} {f.away.name.split(" ")[0]}</span>}
                      </span>
                    </button>
                  ))}
                </li>
              ))}
            </ol>
          )
        }
      </Status>
    </Wrap>
  );
}

function NameInput({ onGuess, placeholder }: { onGuess: (s: string) => boolean; placeholder: string }) {
  const [v, setV] = useState("");
  const [bad, setBad] = useState(0);
  return (
    <form
      key={bad}
      className={bad ? "animate-shake" : ""}
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        if (onGuess(v)) setV("");
        else setBad((b) => b + 1);
      }}
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        autoFocus
        placeholder={placeholder}
        className="min-h-14 w-full border-2 border-pitch bg-bg px-4 text-base outline-none"
      />
    </form>
  );
}

// ── Last Night's XI

function LastNightXI({ onFinish, onQuit }: GameProps) {
  const [pick, setPick] = useState<{ f: LiveFixture; side: "home" | "away" } | null>(null);
  const data = useLive<Lineup[]>(pick ? `/api/live/lineups?fixture=${pick.f.id}` : null);
  const [named, setNamed] = useState<Set<number>>(() => new Set());
  const [gaveUp, setGaveUp] = useState(false);
  const lineup = data.state === "ok" ? data.data.find((l) => l.team.id === pick?.f[pick.side].id) : undefined;
  const done = !!lineup && (gaveUp || named.size === lineup.xi.length);

  useEffect(() => {
    if (lineup && named.size === lineup.xi.length) {
      sfx.roar();
      crowd("cheer");
    }
  }, [named.size, lineup]);

  if (!pick) return <Shell title="LAST NIGHT'S XI" onQuit={onQuit}><MatchPicker title="PICK A TEAM FROM A RECENT BIG GAME" onPick={(f, side) => setPick({ f, side })} /></Shell>;

  const guess = (s: string) => {
    const hit = lineup?.xi.find((p) => !named.has(p.id) && nameMatches(s, p.name));
    if (hit) {
      setNamed((n) => new Set(n).add(hit.id));
      sfx.correct();
      haptics.success();
      return true;
    }
    sfx.wrong();
    return false;
  };

  const finish = () =>
    onFinish({
      score: named.size,
      suffix: "/11",
      win: named.size >= 8,
      headline: named.size === 11 ? "FULL XI" : named.size >= 8 ? "WATCHED IT" : "DIDN'T WATCH",
      subline: `${pick.f[pick.side].name} vs ${pick.f[pick.side === "home" ? "away" : "home"].name}`,
      cells: (lineup?.xi ?? []).map((p): Cell => (named.has(p.id) ? "g" : "r")),
      recap: (lineup?.xi ?? []).map((p) => ({ left: `${p.number}`, mid: p.name, right: p.pos, good: named.has(p.id) })),
      tierRatio: named.size / 8,
    });

  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "NAMED", value: `${named.size}/11`, tone: "pitch" }} right={{ label: lineup?.formation ?? "", value: "" }} onQuit={onQuit} />
      <Wrap>
        <div className="flex items-center justify-center gap-2">
          <Logo src={pick.f[pick.side].logo} size={32} />
          <span className="font-bold">{pick.f[pick.side].name}</span>
        </div>
        <Status data={data}>
          {() =>
            !lineup ? (
              <p className="text-center text-sm text-ink-dim">No line-up for this one yet.</p>
            ) : (
              <>
                <div className="flex flex-col gap-3 border border-line bg-surface p-3">
                  {gridRows(lineup.xi).map((row, ri) => (
                    <div key={ri} className="flex justify-around gap-1">
                      {row.map((p) => (
                        <XiSpot key={p.id} p={p} shown={named.has(p.id) || done} got={named.has(p.id)} />
                      ))}
                    </div>
                  ))}
                </div>
                {done ? (
                  <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
                ) : (
                  <>
                    <NameInput onGuess={guess} placeholder="Type a surname…" />
                    <Button variant="ghost" className="min-h-11" onClick={() => setGaveUp(true)}>GIVE UP · SHOW THE XI</Button>
                  </>
                )}
              </>
            )
          }
        </Status>
      </Wrap>
    </div>
  );
}

function XiSpot({ p, shown, got }: { p: LineupPlayer; shown: boolean; got: boolean }) {
  return (
    <div className="flex w-16 flex-col items-center gap-0.5 text-center">
      <span className={`flex size-9 items-center justify-center rounded-full border-2 font-display text-[18px] ${got ? "border-pitch text-pitch" : shown ? "border-red text-red" : "border-line text-ink-dim"}`}>{p.number}</span>
      <span className={`line-clamp-2 text-[9px] leading-tight font-bold ${shown ? (got ? "" : "text-red") : "text-line"}`}>{shown ? p.name : "?"}</span>
    </div>
  );
}

function Shell({ title, onQuit, children }: { title: string; onQuit: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: title, value: "" }} onQuit={onQuit} />
      {children}
    </div>
  );
}

// ── Name the Squad

function NameSquad({ onFinish, onQuit }: GameProps) {
  const [team, setTeam] = useState<{ id: number; name: string; logo: string } | null>(null);
  const data = useLive<SquadPlayer[]>(team ? `/api/live/squad?team=${team.id}` : null);
  const [named, setNamed] = useState<Set<number>>(() => new Set());
  const [gaveUp, setGaveUp] = useState(false);
  const players = data.state === "ok" ? data.data : [];
  const done = players.length > 0 && (gaveUp || named.size === players.length);

  if (!team) return <Shell title="NAME THE SQUAD" onQuit={onQuit}><MatchPicker teams title="PICK A CLUB THAT PLAYED IN THE LAST DAY" onPick={(f, side) => setTeam(f[side])} /></Shell>;

  const guess = (s: string) => {
    const hit = players.find((p) => !named.has(p.id) && nameMatches(s, p.name));
    if (hit) {
      setNamed((n) => new Set(n).add(hit.id));
      sfx.correct();
      return true;
    }
    sfx.wrong();
    return false;
  };

  const finish = () =>
    onFinish({
      score: named.size,
      suffix: `/${players.length}`,
      win: named.size >= players.length * 0.6,
      headline: named.size === players.length ? "KIT MAN" : named.size >= players.length * 0.6 ? "SEASON TICKET" : "PLASTIC",
      subline: `${team.name} squad`,
      cells: players.map((p): Cell => (named.has(p.id) ? "g" : "k")),
      tierRatio: named.size / Math.max(1, players.length * 0.6),
    });

  const groups = ["Goalkeeper", "Defender", "Midfielder", "Attacker"];
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: "NAMED", value: `${named.size}/${players.length || "?"}`, tone: "pitch" }} onQuit={onQuit} />
      <Wrap>
        <div className="flex items-center justify-center gap-2">
          <Logo src={team.logo} size={32} />
          <span className="font-bold">{team.name}</span>
        </div>
        {!done && <NameInput onGuess={guess} placeholder="Type a surname…" />}
        <Status data={data}>
          {() => (
            <div className="flex flex-col gap-3">
              {groups.map((g) => (
                <div key={g} className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold tracking-[0.14em] text-ink-dim">{g.toUpperCase()}S</span>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                    {players.filter((p) => p.position === g).map((p) => {
                      const shown = named.has(p.id) || done;
                      return (
                        <div key={p.id} className={`flex flex-col items-center gap-0.5 border p-1 text-center ${named.has(p.id) ? "border-pitch" : "border-line"}`}>
                          <span className="relative size-10 overflow-hidden rounded-full bg-bg">
                            <img src={img(p.photo, 48)!} alt="" className="size-full object-cover" style={shown ? undefined : { filter: "blur(6px) grayscale(1)" }} />
                          </span>
                          <span className={`line-clamp-2 text-[9px] leading-tight font-bold ${shown ? "" : "text-line"}`}>{shown ? p.name : `#${p.number ?? "?"}`}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Status>
        {done ? (
          <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
        ) : (
          players.length > 0 && <Button variant="ghost" className="min-h-11" onClick={() => setGaveUp(true)}>GIVE UP · SHOW THEM</Button>
        )}
      </Wrap>
    </div>
  );
}

// ── Classic Table

const LEAGUE_NAME: Record<number, string> = { 39: "Premier League", 140: "La Liga", 135: "Serie A", 78: "Bundesliga", 61: "Ligue 1" };

function ClassicTable({ seed, onFinish, onQuit }: GameProps) {
  const { league, season } = useMemo(() => classicSeason(seed), [seed]);
  const data = useLive<TableRow[]>(`/api/live/standings?league=${league}&season=${season}`);
  const top = data.state === "ok" ? data.data.slice(0, TABLE_SIZE) : [];
  const shuffled = (() => {
    const arr = [...top];
    let h = 7;
    for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    for (let i = arr.length - 1; i > 0; i--) {
      h = (h * 1103515245 + 12345) >>> 0;
      const j = h % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  })();
  const [order, setOrder] = useState<number[]>([]);
  const checked = top.length > 0 && order.length === top.length;
  const truth = top.map((t) => t.team.id);
  const points = checked ? tablePoints(order, truth) : 0;

  const tap = (id: number) => {
    sfx.unlock();
    const next = [...order, id];
    setOrder(next);
    if (next.length === top.length) {
      const pts = tablePoints(next, truth);
      if (pts === top.length) {
        sfx.roar();
        crowd("cheer");
      } else sfx.lock();
    } else sfx.tap();
  };

  const finish = () =>
    onFinish({
      score: points,
      suffix: `/${TABLE_SIZE}`,
      win: points >= 4,
      headline: points === TABLE_SIZE ? "PERFECT TABLE" : points >= 4 ? "REMEMBERS IT" : "FOGGY",
      subline: `${LEAGUE_NAME[league]} ${seasonLabel(season)}: top ${TABLE_SIZE}`,
      cells: order.map((id, i): Cell => (truth[i] === id ? "g" : "r")),
      recap: top.map((t) => ({ left: `${t.rank}`, mid: t.team.name, right: `${t.points} pts`, good: order[t.rank - 1] === t.team.id })),
      tierRatio: points / 4,
    });

  const teamOf = (id: number) => top.find((t) => t.team.id === id)!;
  return (
    <div className="flex flex-1 flex-col">
      <Hud left={{ label: `${LEAGUE_NAME[league].toUpperCase()} ${seasonLabel(season)}`, value: "" }} onQuit={onQuit} />
      <Wrap>
        <p className="text-center text-xs font-bold tracking-[0.14em] text-pitch">PUT THE TOP {TABLE_SIZE} IN ORDER: TAP 1ST, THEN 2ND…</p>
        <Status data={data}>
          {() => (
            <>
              <ol className="flex flex-col gap-1.5">
                {top.map((_, i) => {
                  const id = order[i];
                  const t = id ? teamOf(id) : null;
                  const ok = checked && truth[i] === id;
                  return (
                    <li key={i} className={`flex min-h-12 items-center gap-3 border-2 px-3 ${t ? (checked ? (ok ? "border-pitch" : "border-red") : "border-ink-dim") : "border-dashed border-line"}`}>
                      <span className="w-6 font-display text-[22px] text-ink-dim">{i + 1}</span>
                      {t && (
                        <span className="flex flex-1 items-center gap-2 animate-land">
                          <Logo src={t.team.logo} />
                          <span className="text-sm font-bold">{t.team.name}</span>
                        </span>
                      )}
                      {checked && <span className="text-xs text-ink-dim">{ok ? `${t!.points} pts` : `→ ${top[i].team.name}`}</span>}
                    </li>
                  );
                })}
              </ol>
              {!checked ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {shuffled.filter((t) => !order.includes(t.team.id)).map((t) => (
                    <button key={t.team.id} type="button" onClick={() => tap(t.team.id)} className="flex min-h-12 items-center gap-2 border-2 border-line bg-surface px-3 hover:border-pitch">
                      <Logo src={t.team.logo} />
                      <span className="text-sm font-bold">{t.team.name}</span>
                    </button>
                  ))}
                  {order.length > 0 && <Button variant="ghost" className="min-h-12" onClick={() => setOrder((o) => o.slice(0, -1))}>UNDO</Button>}
                </div>
              ) : (
                <Button variant="primary" block className="min-h-14" onClick={finish}>RESULT ▶</Button>
              )}
            </>
          )}
        </Status>
      </Wrap>
    </div>
  );
}
