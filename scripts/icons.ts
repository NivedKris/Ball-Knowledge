/**
 * Generates app icons from the pixel logo. Run: npm run icons
 * Writes app/icon.svg (favicon), app/apple-icon.png and public/icons/*.png.
 * Pass --preview <dir> to also render a sprite sheet for visual review.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { ICON_MARK, LOGO_MARK, SPRITES, TOKEN_HEX_DARK, pixelText, rowsToRects } from "../src/assets/pixels";
import { rectsToSvg } from "../src/assets/svg";

const BG = TOKEN_HEX_DARK.w;
const root = join(import.meta.dirname, "..");

async function png(svg: string, size: number, out: string) {
  await sharp(Buffer.from(svg), { density: 72 })
    .resize(size, size, { kernel: "nearest", fit: "contain", background: BG })
    .flatten({ background: BG })
    .png()
    .toFile(out);
}

/** Square icon: the mark centred with `pad` grid units around it on the bg. */
function iconSvg(pad: number) {
  return rectsToSvg(ICON_MARK.rects, ICON_MARK.size, ICON_MARK.size, { bg: BG, pad });
}

async function main() {
  await mkdir(join(root, "public/icons"), { recursive: true });

  // Favicon: the mark, with a light-mode variant via media query.
  const fav = rectsToSvg(ICON_MARK.rects, 16, 16, { pad: 0 }).replace(
    "<svg ",
    `<svg width="32" height="32" `,
  );
  await writeFile(join(root, "app/icon.svg"), fav);

  await png(iconSvg(1), 192, join(root, "public/icons/icon-192.png"));
  await png(iconSvg(1), 512, join(root, "public/icons/icon-512.png"));
  // Maskable: keep the mark inside the central 80% safe zone.
  await png(iconSvg(3), 512, join(root, "public/icons/icon-maskable-512.png"));
  await png(iconSvg(2), 180, join(root, "app/apple-icon.png"));

  const i = process.argv.indexOf("--preview");
  if (i > -1) {
    const dir = process.argv[i + 1];
    const names = Object.keys(SPRITES) as (keyof typeof SPRITES)[];
    const rects = names.flatMap((n, k) =>
      rowsToRects(SPRITES[n]).map((r) => ({ ...r, x: r.x + (k % 6) * 18 + 1, y: r.y + Math.floor(k / 6) * 18 + 1 })),
    );
    const sheet = rectsToSvg(rects, 6 * 18, 2 * 18, { bg: BG });
    await sharp(Buffer.from(sheet)).resize(6 * 18 * 8, 2 * 18 * 8, { kernel: "nearest" }).png().toFile(join(dir, "sprites.png"));
    const word = pixelText("BALL KNOWLEDGE");
    const lock = [
      ...LOGO_MARK.rects,
      ...word.rects.map((r) => ({ ...r, x: r.x + 24, y: r.y + 2.5 })),
    ];
    const lockSvg = rectsToSvg(lock, 24 + word.width, 12, { bg: BG, pad: 2 });
    await sharp(Buffer.from(lockSvg)).resize((28 + word.width) * 6, 16 * 6, { kernel: "nearest" }).png().toFile(join(dir, "lockup.png"));
    await png(iconSvg(3), 256, join(dir, "maskable.png"));
  }
  console.log("icons written");
}

main();
