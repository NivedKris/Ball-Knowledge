/**
 * API-Football (v3), server only. The key never leaves the server.
 * Every call is cached so the free plan (100 requests/day) goes a long way:
 * one fetch serves every friend who asks for the same thing.
 */
import { cacheLife } from "next/cache";

const BASE = "https://v3.football.api-sports.io";

/** Leagues and cups we show, in this order. */
export const BIG_LEAGUES: Record<number, string> = {
  2: "Champions League",
  39: "Premier League",
  140: "La Liga",
  135: "Serie A",
  78: "Bundesliga",
  61: "Ligue 1",
  3: "Europa League",
  848: "Conference League",
  1: "World Cup",
  4: "Euro",
  9: "Copa América",
  94: "Primeira Liga",
  88: "Eredivisie",
};

export type LiveFixture = {
  id: number;
  kickoff: string;
  status: string; // NS, 1H, HT, 2H, FT, AET, PEN, PST, CANC…
  minute: number | null;
  league: { id: number; name: string };
  home: { id: number; name: string; logo: string };
  away: { id: number; name: string; logo: string };
  goals: { home: number | null; away: number | null };
};

export type LineupPlayer = { id: number; name: string; number: number; pos: string; grid: string | null };
export type Lineup = { team: { id: number; name: string; logo: string }; formation: string; xi: LineupPlayer[] };
export type SquadPlayer = { id: number; name: string; age: number; number: number | null; position: string; photo: string };
export type TableRow = { rank: number; team: { id: number; name: string; logo: string }; points: number };

type Raw = { errors: unknown; response: unknown[] };

async function call(path: string): Promise<Raw> {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) throw new Error("API_FOOTBALL_KEY is not set");
  const res = await fetch(`${BASE}/${path}`, { headers: { "x-apisports-key": key } });
  if (!res.ok) throw new Error(`API-Football ${res.status}`);
  const json = (await res.json()) as Raw;
  const errs = json.errors && typeof json.errors === "object" ? Object.values(json.errors as Record<string, string>) : [];
  if (errs.length) throw new Error(String(errs[0]));
  return json;
}

/** Big-league fixtures on a UTC date (the free plan allows yesterday to tomorrow). Refreshed every 10 minutes. */
export async function fixturesOn(date: string): Promise<LiveFixture[]> {
  "use cache";
  cacheLife({ stale: 120, revalidate: 600, expire: 3600 });
  const json = await call(`fixtures?date=${date}`);
  type F = {
    fixture: { id: number; date: string; status: { short: string; elapsed: number | null } };
    league: { id: number; name: string };
    teams: { home: { id: number; name: string; logo: string }; away: { id: number; name: string; logo: string } };
    goals: { home: number | null; away: number | null };
  };
  const order = Object.keys(BIG_LEAGUES).map(Number);
  return (json.response as F[])
    .filter((f) => BIG_LEAGUES[f.league.id])
    .map((f) => ({
      id: f.fixture.id,
      kickoff: f.fixture.date,
      status: f.fixture.status.short,
      minute: f.fixture.status.elapsed,
      league: { id: f.league.id, name: BIG_LEAGUES[f.league.id] },
      home: f.teams.home,
      away: f.teams.away,
      goals: f.goals,
    }))
    .sort((a, b) => order.indexOf(a.league.id) - order.indexOf(b.league.id) || a.kickoff.localeCompare(b.kickoff));
}

/** Starting XIs for a fixture. Line-ups don't change after kick-off: cached for days. */
export async function lineups(fixture: number): Promise<Lineup[]> {
  "use cache";
  cacheLife("days");
  const json = await call(`fixtures/lineups?fixture=${fixture}`);
  type L = { team: { id: number; name: string; logo: string }; formation: string; startXI: { player: LineupPlayer }[] };
  return (json.response as L[]).map((l) => ({ team: l.team, formation: l.formation, xi: l.startXI.map((s) => s.player) }));
}

/** A club's current squad. Cached for a week. */
export async function squad(team: number): Promise<SquadPlayer[]> {
  "use cache";
  cacheLife("weeks");
  const json = await call(`players/squads?team=${team}`);
  type S = { players: SquadPlayer[] };
  return (json.response as S[])[0]?.players ?? [];
}

/** A finished season's final table (the free plan has 2022–2024). Never changes. */
export async function standings(league: number, season: number): Promise<TableRow[]> {
  "use cache";
  cacheLife("max");
  const json = await call(`standings?league=${league}&season=${season}`);
  type S = { league: { standings: TableRow[][] } };
  return (json.response as S[])[0]?.league.standings[0]?.map((r) => ({ rank: r.rank, team: r.team, points: r.points })) ?? [];
}
