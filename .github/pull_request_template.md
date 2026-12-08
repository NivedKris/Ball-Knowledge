## What this adds

<!-- A new game? A fix? One or two lines. For a new game: what's the format, and where did you see it? -->

## Screenshot (360 × 740)

<!-- For anything visual. -->

## Checklist

- [ ] `npm run lint && npm run typecheck && npm test && npm run build` pass
- [ ] Rules and randomness are in `src/modes` / `src/engine` and use `createRng(seed)`, not `Math.random()`
- [ ] New game: registered in `catalogue.ts` (`MODES` and `PLAYABLE`), `registry.ts` and the home-page icon map
- [ ] New game: tests for its scoring rules and a full run with a fixed seed
- [ ] Design tokens only; checked on a phone-sized screen and on desktop
- [ ] No API keys, `.env` or personal data
