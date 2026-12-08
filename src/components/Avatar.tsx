import { avatarRects, luminance } from "@/assets/pixels";

/**
 * Generated pixel avatar: a silhouette in the player's kit colours with their
 * shirt number on the chest. Stands in until real faces arrive with the M2 data.
 */
export function Avatar({
  kit,
  number,
  initials,
  size = 64,
  className,
}: {
  kit: [string, string];
  number: number;
  initials: string;
  size?: number;
  className?: string;
}) {
  const rects = avatarRects(kit, "var(--ink-dim)");
  const numColor = luminance(kit[0]) > 0.4 ? "#111111" : "#FFFFFF";
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className={`pixelated shrink-0 ${className ?? ""}`}
      role="img"
      aria-label={initials}
      shapeRendering="crispEdges"
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.c} />
      ))}
      <text
        x="8"
        y="13.6"
        textAnchor="middle"
        fontSize="4.6"
        fontFamily="var(--font-vt323), monospace"
        fill={numColor}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {number}
      </text>
    </svg>
  );
}
