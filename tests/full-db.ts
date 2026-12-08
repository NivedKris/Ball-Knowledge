import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadDB } from "@/data/db";

/** Load the real built dataset (public/data) into the db module, by serving fetch from disk. */
export async function loadFullDB() {
  const dir = join(__dirname, "..", "public");
  globalThis.fetch = (async (url: string) => {
    const body = await readFile(join(dir, String(url))).catch(() => null);
    return body
      ? ({ ok: true, json: async () => JSON.parse(body.toString()) } as Response)
      : ({ ok: false, status: 404 } as Response);
  }) as typeof fetch;
  const db = await loadDB();
  if (db.source !== "full") throw new Error("full dataset not loaded");
  return db;
}
