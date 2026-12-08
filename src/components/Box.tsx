import type { ReactNode } from "react";

/**
 * A run of glyphs that fills the remaining width. The glyphs are absolutely
 * positioned, so they never add to the layout's intrinsic width (which would
 * otherwise blow out grid columns).
 */
export function Fill({ char, className }: { char: string; className?: string }) {
  return (
    <span aria-hidden className={`relative flex-1 self-stretch overflow-hidden ${className ?? ""}`}>
      <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 whitespace-nowrap">{char.repeat(240)}</span>
    </span>
  );
}

/**
 * ╔═ TITLE ════════════╗  A box-drawing header that stretches to its container.
 * The rule is real glyphs, clipped, so it always lines up with the monospace grid.
 */
export function BoxTitle({
  children,
  right,
  tone = "dim",
  className,
}: {
  children: ReactNode;
  right?: ReactNode;
  tone?: "dim" | "pitch" | "gold";
  className?: string;
}) {
  const color = tone === "pitch" ? "text-pitch" : tone === "gold" ? "text-gold" : "text-ink-dim";
  return (
    <div className={`flex items-center whitespace-nowrap text-sm leading-none ${className ?? ""}`}>
      <span aria-hidden className={color}>
        ╔═
      </span>
      <span className="px-2 font-bold tracking-[0.08em] text-ink uppercase">{children}</span>
      <Fill char="═" className={`min-w-4 ${color}`} />
      {right !== undefined && <span className="px-2 text-ink-dim">{right}</span>}
      <span aria-hidden className={color}>
        {right !== undefined ? "═╗" : "╗"}
      </span>
    </div>
  );
}

/** A 1px frame on the surface colour. `active` gives it the pitch border. */
export function Frame({
  children,
  active = false,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  active?: boolean;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={`border bg-surface ${active ? "border-pitch" : "border-line"} ${className ?? ""}`}>{children}</Tag>
  );
}

/** ──────────  A dim horizontal rule in glyphs. */
export function Rule({ char = "─", className }: { char?: string; className?: string }) {
  return (
    <Fill char={char} className={`block h-[1em] leading-none text-line ${className ?? ""}`} />
  );
}

/** `LABEL ........ VALUE` with dot leaders. */
export function Leader({ label, value, className }: { label: ReactNode; value: ReactNode; className?: string }) {
  return (
    <div className={`flex items-baseline gap-2 ${className ?? ""}`}>
      <span className="shrink-0">{label}</span>
      <Fill char="." className="min-w-3 text-line" />
      <span className="shrink-0">{value}</span>
    </div>
  );
}

export function Cursor({ className }: { className?: string }) {
  return <span aria-hidden className={`animate-blink text-pitch ${className ?? ""}`}>▌</span>;
}
