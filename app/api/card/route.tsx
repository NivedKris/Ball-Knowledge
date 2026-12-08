/* eslint-disable @next/next/no-img-element -- Satori renders plain <img>; next/image doesn't apply here. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LOGO_MARK, SPRITES, TIERS, TOKEN_HEX_DARK as C, pixelText, rowsToRects } from "@/assets/pixels";
import { rectsToSvg, svgDataUri } from "@/assets/svg";
import { SITE_HOST } from "@/config";
import { dailyNumber } from "@/engine/seed";

/**
 * Share card, 1080×1920 (Instagram Story / WhatsApp status), for any mode.
 * Spoiler-free: never shows player names. All data comes from the query.
 */
const clean = (v: string | null, max: number, re = /[^A-Za-z0-9 '/,.·+-]/g) => (v ?? "").replace(re, "").slice(0, max);

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const title = clean(q.get("t"), 40).toUpperCase() || "BALL KNOWLEDGE";
  const score = Math.max(-99999, Math.min(999999, Number(q.get("s")) || 0));
  const suffix = clean(q.get("u"), 10).toUpperCase();
  const headlineText = clean(q.get("h"), 12, /[^A-Za-z0-9 !?'.]/g).toUpperCase() || "FULL TIME";
  const subline = clean(q.get("x"), 40).toUpperCase();
  const cells = clean(q.get("c"), 30, /[^gyrk]/g).split("") as ("g" | "y" | "r" | "k")[];
  const win = q.get("w") === "1";
  const tier = TIERS.find((t) => t.id === q.get("tier"));
  const daily = q.get("d");
  const seed = clean(q.get("seed"), 16, /[^a-z0-9]/gi);

  const font = await readFile(join(process.cwd(), "assets/fonts/VT323-Regular.ttf"));

  const logo = svgDataUri(rectsToSvg(LOGO_MARK.rects, LOGO_MARK.width, LOGO_MARK.height));
  const word = pixelText("BALL KNOWLEDGE", "k");
  const wordmark = svgDataUri(rectsToSvg(word.rects, word.width, word.height));
  const headline = pixelText(headlineText, win ? "y" : "k");
  const headlineSvg = svgDataUri(rectsToSvg(headline.rects, headline.width, headline.height));
  const headlineScale = Math.min(13, Math.floor(780 / Math.max(1, headline.width)));
  const tierSprite = tier ? svgDataUri(rectsToSvg(rowsToRects(SPRITES[tier.sprite]), 16, 16)) : null;

  const label = daily ? `DAILY #${String(dailyNumber(daily)).padStart(3, "0")}` : seed ? `SEED ${seed.toUpperCase()}` : "FREE PLAY";
  const cellColor = { g: C.g, y: C.y, r: C.r, k: C.w };
  const cellSize = cells.length > 10 ? 52 : 64;
  const scoreSize = String(score).length > 4 ? 280 : 400;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: C.w,
          color: C.k,
          fontFamily: "VT323",
          padding: "110px 90px 90px",
          backgroundImage: `radial-gradient(${C.l} 2px, transparent 2px)`,
          backgroundSize: "48px 48px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <img src={logo} width={LOGO_MARK.width * 8} height={LOGO_MARK.height * 8} alt="" />
          <img src={wordmark} width={word.width * 7} height={word.height * 7} alt="" />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 90,
            border: `4px solid ${win ? C.y : C.l}`,
            background: C.s,
            padding: "56px 56px 64px",
            flex: 1,
          }}
        >
          <div style={{ display: "flex", fontSize: 52, color: C.d }}>{label}</div>
          <div style={{ display: "flex", fontSize: 92, marginTop: 8, color: C.k }}>{title}</div>

          <div style={{ display: "flex", marginTop: 70 }}>
            <img src={headlineSvg} width={headline.width * headlineScale} height={headline.height * headlineScale} alt="" />
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginTop: 40 }}>
            <span style={{ fontSize: scoreSize, lineHeight: 0.8, color: win ? C.y : C.k }}>{score}</span>
            <span style={{ fontSize: 64, color: C.d, marginTop: 24 }}>{[suffix, subline].filter(Boolean).join("  -  ")}</span>
          </div>

          {cells.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 60 }}>
              {cells.map((c, i) => (
                <div
                  key={i}
                  style={{
                    width: cellSize,
                    height: cellSize,
                    background: cellColor[c],
                    border: `4px solid ${c === "k" ? C.l : cellColor[c]}`,
                  }}
                />
              ))}
            </div>
          )}

          {tier && tierSprite && (
            <div style={{ display: "flex", alignItems: "center", gap: 32, marginTop: "auto" }}>
              <div style={{ display: "flex", padding: 16, border: `4px solid ${C.y}`, background: C.w }}>
                <img src={tierSprite} width={128} height={128} alt="" />
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 44, color: C.d }}>TIER</span>
                <span style={{ fontSize: 84, color: C.y }}>{tier.name.toUpperCase()}</span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 48, fontSize: 48, color: C.d }}>
          <span style={{ color: C.g }}>&gt; {SITE_HOST}</span>
          <span>CAN YOU BEAT IT?</span>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      fonts: [{ name: "VT323", data: font, style: "normal", weight: 400 }],
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
