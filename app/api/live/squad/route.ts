import type { NextRequest } from "next/server";
import { squad } from "@/server/api-football";
import { liveJson } from "@/server/live-route";

/** GET /api/live/squad?team=ID: the current squad with photos. */
export async function GET(request: NextRequest) {
  const id = Number(request.nextUrl.searchParams.get("team"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ ok: false, error: "team must be a number" }, { status: 400 });
  return liveJson(() => squad(id));
}
