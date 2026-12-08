/**
 * Remote images (EA faces are 512×512 PNGs at ~380 KB) go through Next's image
 * optimiser, which resizes and caches them. Local images are served as they are.
 * Widths must be one of Next's image sizes: 16 32 48 64 96 128 256 384.
 */
const SIZES = [32, 48, 64, 96, 128, 256, 384];

export function img(url: string | null | undefined, cssWidth: number): string | null {
  if (!url) return null;
  if (!/^https?:\/\//.test(url)) return url;
  const target = Math.min(384, cssWidth * 2); // crisp on 2× screens
  const w = SIZES.find((s) => s >= target) ?? 384;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`;
}
