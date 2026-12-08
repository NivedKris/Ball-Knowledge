/** Shared JSON handling for /api/live/* routes: errors become a short message, never the key. */
export async function liveJson<T>(load: () => Promise<T>): Promise<Response> {
  try {
    return Response.json({ ok: true, data: await load() });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Live data unavailable";
    return Response.json({ ok: false, error: message.replace(/[a-f0-9]{24,}/gi, "…") }, { status: 502 });
  }
}
