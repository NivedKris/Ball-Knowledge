/* eslint-disable @next/next/no-img-element -- crest images: local PNGs, EA or Wikimedia */
import { clubInfo } from "@/data/db";
import { img } from "@/lib/img";

/** A club's crest on a light disc, or a shield in its kit colours with its initials when we have no crest. */
export function ClubBadge({ code, size, className }: { code: string; size: number; className?: string }) {
  const club = clubInfo(code);
  const name = club?.name ?? code;
  if (club?.crest) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#F3F6F3] ${className ?? ""}`}
        style={{ width: size, height: size, padding: Math.round(size * 0.12) }}
      >
        <img src={img(club.crest, size)!} alt={name} width={size} height={size} draggable={false} loading="lazy" className="size-full object-contain" />
      </span>
    );
  }
  const [a, b] = club?.kit ?? ["#24352A", "#7F9B86"];
  const label = name
    .replace(/\b(FC|CF|AFC|SC|AC|SS|AS|Club|de)\b/g, "")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
  const id = `shield-${code.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <span role="img" aria-label={name} className={`inline-flex shrink-0 items-center justify-center ${className ?? ""}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 40 44" width={size * 0.82} height={size * 0.9} aria-hidden>
        <defs>
          <clipPath id={id}>
            <path d="M20 1 L38 6 V20 C38 32 29 39 20 43 C11 39 2 32 2 20 V6 Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id})`}>
          <rect width="40" height="44" fill={a} />
          <path d="M0 44 L40 8 V44 Z" fill={b} opacity="0.9" />
        </g>
        <path d="M20 1 L38 6 V20 C38 32 29 39 20 43 C11 39 2 32 2 20 V6 Z" fill="none" stroke="#F3F6F3" strokeWidth="2" />
        <text x="20" y="27" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="var(--font-jetbrains), monospace" fill="#F3F6F3" stroke="#0B0F0C" strokeWidth="0.6" paintOrder="stroke">
          {label || "?"}
        </text>
      </svg>
    </span>
  );
}
