# Ball Knowledge

Private PWA of football challenge games for a group of friends. Next.js 16 (App Router, Cache Components), React 19, Tailwind v4, TypeScript strict. The full product scope is in `docs/scope.md`.

@AGENTS.md

## Decisions that override the scope doc
- No passcode, no leaderboards, no backend store. Everything runs on the device.
- Rarity scoring uses the dataset's built-in popularity score (`fame`), not live answer counts.
- UI polish is the top priority.

## Rules
1. Build milestones in order and stop for review at the end of each one.
2. Game logic lives only in `src/engine` and `src/modes`. Components never contain rules or game randomness.
3. Never use `Math.random()` in game code. Use `createRng(seed)` from `src/engine/prng.ts`. Purely decorative effects (glyph scrambles) are the only exception.
4. A new mode is a config file plus at most one small custom component. If a mode needs a new layout, propose it first.
5. Use design tokens only (`bg-bg`, `text-ink`, `border-line`, `text-pitch`…). No hard-coded colours, and no rounded "app-like" cards with shadows.
6. Anything that reads localStorage, the clock or the URL query renders inside `<ClientOnly>` with a same-size fallback.
7. Every player shown in a daily must be hand-checked (`curated: true` once the M2 dataset lands).
8. Write unit tests for every scoring rule and constraint. Test each mode's full run with a fixed seed.
9. Test on a 360 × 740 viewport first, then desktop. Tap targets are at least 48 px.

## Commands
- `npm run dev`: dev server
- `npm test`: Vitest (engine, modes, contrast of design tokens)
- `npm run lint` · `npm run typecheck` · `npm run build`
- `npm run icons`: regenerate app icons from `src/assets/pixels.ts`
