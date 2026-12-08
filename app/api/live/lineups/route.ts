import type { NextRequest } from "next/server";
import { lineups } from "@/server/api-football";
import { liveJson } from "@/server/live-route";

/** GET /api/live/lineups?fixture=ID: both starting XIs. */
export async function GET(request: NextRequest) {
  const id = Number(request.nextUrl.searchParams.get("fixture"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ ok: false, error: "fixture must be a number" }, { status: 400 });
  return liveJson(() => lineups(id));
}
