/**
 * Player photos: downloads each player's Wikipedia lead image (500px) into a
 * local cache, then crops a head-and-shoulders square for circular frames.
 *
 *   npx tsx scripts/data/photos.ts            download missing originals, re-crop all
 *   npx tsx scripts/data/photos.ts --crop     re-crop from the cache only (no network)
 *
 * Crop rule: find the face (SSD MobileNet via face-api, running locally on
 * WebAssembly), then frame head-and-shoulders for a circular frame: the face
 * takes about a third of the height, with room above the hair. With no face
 * found, portrait photos keep their top square. Output: public/players/<id>.webp, 384×384.
 */
import { access, mkdir, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { SAMPLE_PLAYERS } from "../../src/data/players.sample";
import { createRequire } from "node:module";
import { TITLES } from "./titles";

const require = createRequire(import.meta.url);
const tf = require("@tensorflow/tfjs");
const wasm = require("@tensorflow/tfjs-backend-wasm");
const faceapi = require("@vladmandic/face-api/dist/face-api.node-wasm.js");

const ROOT = join(import.meta.dirname, "../..");
const CACHE = join(ROOT, "scripts/.cache/photos");
const OUT = join(ROOT, "public/players");
const UA = "BallKnowledgeDataBot/0.1 (private fan project; non-commercial)";
const SIZE = 384;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const exists = (p: string) => access(p).then(() => true, () => false);

async function get(url: string): Promise<Response> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
    if (res.status !== 429 && res.status < 500) return res;
    await sleep((Number(res.headers.get("retry-after")) || 5 * 2 ** attempt) * 1000);
  }
  throw new Error(`failed ${url}`);
}

async function download(id: string): Promise<boolean> {
  const file = join(CACHE, `${id}.img`);
  if (await exists(file)) return true;
  const title = TITLES[id];
  if (!title) return false;
  const summary = (await (await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)).json()) as {
    thumbnail?: { source: string; width: number };
    originalimage?: { source: string; width: number };
  };
  await sleep(700);
  const thumb = summary.thumbnail?.source;
  if (!thumb) return false;
  // 500px is one of Wikimedia's standard thumbnail widths; fall back to what the API gave.
  const candidates = [thumb.replace(/\/\d+px-/, "/500px-"), thumb];
  for (const url of candidates) {
    const res = await get(url);
    if (res.ok) {
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      await sleep(400);
      return true;
    }
  }
  return false;
}

type Box = { x: number; y: number; width: number; height: number };

let detectorReady: Promise<void> | null = null;
function loadDetector() {
  detectorReady ??= (async () => {
    wasm.setWasmPaths(join(ROOT, "node_modules/@tensorflow/tfjs-backend-wasm/dist/"));
    await tf.setBackend("wasm");
    await tf.ready();
    await faceapi.nets.ssdMobilenetv1.loadFromDisk(join(ROOT, "node_modules/@vladmandic/face-api/model"));
  })();
  return detectorReady;
}

/** The most prominent face: biggest box, weighted by confidence. */
async function findFace(file: string): Promise<{ box: Box; width: number; height: number } | null> {
  await loadDetector();
  const { data, info } = await sharp(file).rotate().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const t = tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3], "int32");
  const faces: { score: number; box: Box }[] = await faceapi.detectAllFaces(t, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.45 }));
  t.dispose();
  if (faces.length === 0) return null;
  const best = faces.sort((a, b) => b.box.width * b.box.height * b.score - a.box.width * a.box.height * a.score)[0];
  return { box: best.box, width: info.width, height: info.height };
}

async function crop(id: string): Promise<"face" | "fallback"> {
  const src = join(CACHE, `${id}.img`);
  const face = await findFace(src);
  const img = sharp(src).rotate();
  let pipeline: ReturnType<typeof sharp>;
  let how: "face" | "fallback" = "face";
  if (face) {
    const { box, width: W, height: H } = face;
    // The detector's box runs roughly brow to chin; hair sits ~35% of that above.
    const side = Math.round(Math.min(W, H, box.height * 2.9));
    const headTop = box.y - box.height * 0.35;
    let top = Math.round(headTop - side * 0.1);
    let left = Math.round(box.x + box.width / 2 - side / 2);
    top = Math.max(0, Math.min(H - side, top));
    left = Math.max(0, Math.min(W - side, left));
    pipeline = img.extract({ left, top, width: side, height: side }).resize(SIZE, SIZE);
  } else {
    how = "fallback";
    const { width = 0, height = 0 } = await img.metadata();
    if (height > width * 1.05) {
      pipeline = img.extract({ left: 0, top: 0, width, height: width }).resize(SIZE, SIZE);
    } else {
      pipeline = img.resize(SIZE, SIZE, { fit: "cover", position: sharp.strategy.attention });
    }
  }
  await pipeline.webp({ quality: 80 }).toFile(join(OUT, `${id}.webp`));
  return how;
}

async function main() {
  const cropOnly = process.argv.includes("--crop");
  await mkdir(CACHE, { recursive: true });
  await mkdir(OUT, { recursive: true });
  const missing: string[] = [];
  const noFace: string[] = [];
  for (const p of SAMPLE_PLAYERS) {
    const ok = cropOnly ? await exists(join(CACHE, `${p.id}.img`)) : await download(p.id);
    if (!ok) {
      missing.push(p.id);
      continue;
    }
    if ((await crop(p.id)) === "fallback") noFace.push(p.id);
  }
  const have = (await readdir(OUT)).filter((f) => f.endsWith(".webp")).length;
  console.log(`photos: ${have}. No face found (top crop used): ${noFace.join(", ") || "none"}. Missing: ${missing.join(", ") || "none"}`);
}

main();
