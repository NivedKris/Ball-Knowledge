import { TOKEN_HEX_DARK, type ColorKey, type Rect } from "./pixels";

/** Serialise pixel rects to an SVG string (for share cards and icon generation). */
export function rectsToSvg(rects: Rect[], width: number, height: number, opts: { bg?: string; pad?: number } = {}): string {
  const pad = opts.pad ?? 0;
  const W = width + pad * 2;
  const H = height + pad * 2;
  const fill = (c: string) => TOKEN_HEX_DARK[c as ColorKey] ?? c;
  const body = rects
    .map((r) => `<rect x="${r.x + pad}" y="${r.y + pad}" width="${r.w}" height="${r.h}" fill="${fill(r.c)}"/>`)
    .join("");
  const bg = opts.bg ? `<rect width="${W}" height="${H}" fill="${opts.bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">${bg}${body}</svg>`;
}

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
