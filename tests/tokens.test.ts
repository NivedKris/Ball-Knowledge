import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { contrastRatio } from "@/assets/pixels";

/** Every text colour must pass WCAG AA (4.5:1) on bg and surface, in both themes. */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

const themes = { dark: block(":root"), light: block('[data-theme="light"]') };
const TEXT = ["ink", "ink-dim", "pitch", "gold", "red", "blue"];

describe("design tokens", () => {
  for (const [name, t] of Object.entries(themes)) {
    for (const fg of TEXT) {
      for (const bg of ["bg", "surface"]) {
        it(`${name}: ${fg} on ${bg} ≥ 4.5`, () => {
          expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
    it(`${name}: on-accent on pitch ≥ 4.5`, () => {
      expect(contrastRatio(t["on-accent"], t.pitch)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
