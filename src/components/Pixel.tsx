import {
  GLYPH_H,
  LOGO_MARK,
  SPRITES,
  TOKEN_VAR,
  pixelText,
  rowsToRects,
  type ColorKey,
  type Rect,
  type SpriteName,
} from "@/assets/pixels";
import { APP_NAME } from "@/config";

type PixelArtProps = {
  rects: Rect[];
  width: number;
  height: number;
  /** CSS size of one pixel. */
  scale?: number;
  className?: string;
  title?: string;
  /** Map colour keys to fills; defaults to theme tokens. */
  fill?: (c: string) => string;
};

export function PixelArt({ rects, width, height, scale = 2, className, title, fill }: PixelArtProps) {
  const resolve = fill ?? ((c: string) => TOKEN_VAR[c as ColorKey] ?? c);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width * scale}
      height={height * scale}
      className={`pixelated shrink-0 ${className ?? ""}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      shapeRendering="crispEdges"
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={resolve(r.c)} />
      ))}
    </svg>
  );
}

export function Sprite({ name, scale = 2, className, title }: { name: SpriteName; scale?: number; className?: string; title?: string }) {
  return <PixelArt rects={rowsToRects(SPRITES[name])} width={16} height={16} scale={scale} className={className} title={title} />;
}

export function PixelText({
  text,
  scale = 3,
  color = "k",
  className,
}: {
  text: string;
  scale?: number;
  color?: ColorKey;
  className?: string;
}) {
  const { rects, width, height } = pixelText(text, color);
  return <PixelArt rects={rects} width={width} height={height} scale={scale} className={className} title={text} />;
}

export function LogoMark({ scale = 2, className }: { scale?: number; className?: string }) {
  return <PixelArt {...LOGO_MARK} scale={scale} className={className} title={APP_NAME} />;
}

/** "BALL KNOWLEDGE" in the pixel font, with an optional stacked layout and blinking cursor. */
export function Wordmark({
  scale = 2,
  stacked = false,
  cursor = true,
  className,
}: {
  scale?: number;
  stacked?: boolean;
  cursor?: boolean;
  className?: string;
}) {
  const lines = stacked ? ["BALL", "KNOWLEDGE"] : ["BALL KNOWLEDGE"];
  return (
    <span className={`inline-flex flex-col gap-[var(--gap)] ${className ?? ""}`} style={{ ["--gap" as string]: `${scale * 2}px` }}>
      {lines.map((line, i) => {
        const { rects, width } = pixelText(line, "k");
        const last = i === lines.length - 1;
        return (
          <span key={line} className="inline-flex items-end" style={{ gap: scale * 2 }}>
            <PixelArt rects={rects} width={width} height={GLYPH_H} scale={scale} title={i === 0 ? "Ball Knowledge" : undefined} />
            {cursor && last && (
              <span
                aria-hidden
                className="animate-blink bg-pitch"
                style={{ width: scale * 5, height: scale * GLYPH_H }}
              />
            )}
          </span>
        );
      })}
    </span>
  );
}

export function Lockup({ scale = 2, stacked = false }: { scale?: number; stacked?: boolean }) {
  return (
    <span className="inline-flex items-center" style={{ gap: scale * 6 }}>
      <LogoMark scale={stacked ? scale * 1.5 : scale} />
      <Wordmark scale={scale} stacked={stacked} />
    </span>
  );
}
