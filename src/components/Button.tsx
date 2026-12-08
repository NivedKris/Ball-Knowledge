"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { haptics } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";

type Variant = "primary" | "secondary" | "ghost" | "gold";

const base =
  "group relative inline-flex min-h-12 select-none items-center justify-center gap-2 px-4 text-sm font-bold uppercase tracking-[0.12em] " +
  "transition-[transform,background-color,color,border-color] duration-75 active:translate-y-px disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  primary: "border border-pitch bg-pitch text-on-accent hover:brightness-110 active:bg-bg active:text-pitch",
  gold: "border border-gold bg-gold text-on-accent hover:brightness-110 active:bg-bg active:text-gold",
  secondary: "border border-line bg-surface text-ink hover:border-pitch active:border-pitch active:text-pitch",
  ghost: "border border-transparent text-ink-dim hover:text-ink active:text-pitch",
};

function feedback() {
  sfx.unlock();
  sfx.tap();
  haptics.tap();
}

/** Desktop-only key hint, e.g. [ENTER]. Hidden on touch screens. */
function Kbd({ children }: { children: ReactNode }) {
  return (
    <span className="hidden text-xs font-normal tracking-normal opacity-60 [@media(hover:hover)]:inline">[{children}]</span>
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; kbd?: string; block?: boolean };

export function Button({ variant = "secondary", kbd, block, className, children, onPointerDown, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(e) => {
        feedback();
        onPointerDown?.(e);
      }}
      className={`${base} ${variants[variant]} ${block ? "w-full" : ""} ${className ?? ""}`}
    >
      {children}
      {kbd && <Kbd>{kbd}</Kbd>}
    </button>
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant; kbd?: string; block?: boolean };

export function LinkButton({ variant = "secondary", kbd, block, className, children, onPointerDown, ...rest }: LinkButtonProps) {
  return (
    <Link
      {...rest}
      onPointerDown={(e) => {
        feedback();
        onPointerDown?.(e);
      }}
      className={`${base} ${variants[variant]} ${block ? "w-full" : ""} ${className ?? ""}`}
    >
      {children}
      {kbd && <Kbd>{kbd}</Kbd>}
    </Link>
  );
}

/** Square 48×48 icon button for the header. */
export function IconButton({ label, className, children, onPointerDown, ...rest }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      onPointerDown={(e) => {
        feedback();
        onPointerDown?.(e);
      }}
      className={`inline-flex size-12 items-center justify-center text-ink-dim transition-colors hover:text-ink active:text-pitch ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
