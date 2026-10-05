# CLAUDE.md

Nour is an offline Quran app (Expo SDK 57, React Native 0.86, expo-router, Uniwind, expo-sqlite). It shows the printed KFGQPC 1421H Mushaf page by page using QCF V2 page fonts. The UI is RTL-first, with Arabic as the default and English as an option.

See also [AGENTS.md](AGENTS.md) for Expo-specific rules, such as checking the versioned Expo docs instead of relying on memory and using `npx expo install`. Deeper docs are in [docs/](docs/).

## Commands

```bash
npm run data:fetch     # download raw sources → data/raw/ (cached)
npm run data:build     # verify + build assets/db/quran.db, copy fonts, generate *.generated.ts
npm test               # jest (search tests need the built DB)
npm run typecheck      # uniwind types + tsc
npm run lint           # expo lint (includes the offline rule)
npm run i18n:check     # en.json keys == ar.json keys
npm run docs:sources   # regenerate README data-sources table from data/sources.json
npx expo run:android   # dev build (native modules; Expo Go is not enough)
```

On a fresh clone, run `data:fetch` and `data:build` before typecheck, tests or running the app. The generated DB, fonts and `*.generated.ts` files are not in git.

## Invariants: do not break these

- **Offline only.** No network access in `src/`; ESLint blocks `fetch`, `XMLHttpRequest` and `WebSocket`. New data goes through `scripts/data/` and is bundled.
- **The Quran text is never modified.** `text_uthmani` and `text_hafs` are displayed and shared exactly as stored. Search only touches derived `*_search` columns.
- **One normalization module.** `src/lib/arabic/normalize.ts` is used by both the data build and the app. Change it, then rebuild the data (`npm run data:build`), or search will drift.
- **KFGQPC fonts and text are bundled unmodified.** Never subset, convert or edit them.
- **The Mushaf is always RTL**, whatever the UI language. Use `isAppRTL()` from `src/i18n/direction.ts`, not `I18nManager.isRTL`.
- **Copy and share use `ayahs.text_uthmani`**, never glyph codes (`words.glyph` is private code points).
- **Don't hand-edit `*.generated.ts`.** They come from `scripts/data/build.ts`.
- **The data build must stay green.** If an integrity check fails after a data refresh, investigate the data. Don't loosen the assertion without understanding why. See docs/data-pipeline.md.
- **User DB migrations are append-only** (`MIGRATIONS` in `src/db/user.ts`).
- **Translations live in `src/i18n/locales/{ar,en}.json`.** Add every key to both files; `ar.json` is the reference.

## Conventions

- Routes live in `src/app/` only. Features go in `src/features/<name>/`, shared UI in `src/ui/`, and pure helpers in `src/lib/`.
- Styling: use Uniwind classes with the theme tokens (`bg-bg`, `bg-surface`, `text-ink`, `text-muted`, `border-line`, `bg-accent`, `bg-accent-soft`, `text-gold`).
  - If you need a raw color in JS, use `useColors()`.
  - To add a token, add it to `src/global.css` for every theme (light, dark, paper, sepia, night) **and** to `src/theme/tokens.ts`.
- UI text goes through `<Text variant>` from `src/ui/Text.tsx`. Quran text uses the Hafs font (`FONTS.quran`) or a page font, never the UI font.
- Follow [docs/design.md](docs/design.md): calm, no gradients or shadows, hairlines instead of boxes, 44pt touch targets, labels on icon buttons.
- Keep pure logic (planner, normalization, query parsing, share formatting) free of React and Expo imports, and covered by tests.

## Git

- Commit after each completed piece of work with a plain Conventional Commit message, for example `feat(search): …`, `fix(data): …`, `docs: …`.
- **Never add `Co-Authored-By` or any other attribution trailer.**
- Never commit `data/raw/`, generated assets, or `.env*.local`.
