import type { NextRequest } from "next/server";
import { fixturesOn } from "@/server/api-football";
import { liveJson } from "@/server/live-route";

/** GET /api/live/fixtures?date=YYYY-MM-DD: big-league fixtures that day. */
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ ok: false, error: "date must be YYYY-MM-DD" }, { status: 400 });
  return liveJson(() => fixturesOn(date));
}
