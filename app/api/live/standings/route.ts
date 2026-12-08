import type { NextRequest } from "next/server";
import { BIG_LEAGUES, standings } from "@/server/api-football";
import { liveJson } from "@/server/live-route";

/** GET /api/live/standings?league=39&season=2023: a finished season's table (2022–2024). */
export async function GET(request: NextRequest) {
  const league = Number(request.nextUrl.searchParams.get("league"));
  const season = Number(request.nextUrl.searchParams.get("season"));
  if (!BIG_LEAGUES[league] || season < 2022 || season > 2024) return Response.json({ ok: false, error: "league or season not allowed" }, { status: 400 });
  return liveJson(() => standings(league, season));
}
