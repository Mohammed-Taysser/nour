# AGENTS.md: rules for AI agents and people working on Nour

Nour (نور) is an offline Quran app for Android and iOS: Expo SDK 57, React Native 0.86, expo-router, Uniwind and expo-sqlite. It shows the printed KFGQPC 1421H Mushaf page by page. Arabic and right-to-left come first, and English is complete.

Work is tracked in [GitHub issues](https://github.com/Mohammed-Taysser/nour/issues). Deeper docs are in [docs/](docs/). Problems already met are in [docs/dev/known-issues.md](docs/dev/known-issues.md).

## 1. Requests are proposals: ask, don't guess

1. Say what you understood and what you plan to do.
2. Check it against the issue, the docs and the rules below.
3. List what is missing: edge cases, offline use, right-to-left, size, both platforms.
4. Ask about anything unclear with the AskUserQuestion tool, never as plain text in a reply.
5. If there is a better way, say so and explain why.
6. Never quietly do something different, and never quietly skip a part.

New ideas and missing features become GitHub issues. Build them only when the owner asks.

## 2. Git

- **Commit only when the owner asks, and only after `npm run verify` passes.** Use the `nour-commit` skill, which makes one commit per category.
- A message is **one line**, at most 100 characters: `type(scope): summary`. No body and no trailers.
- Types: `feat` `fix` `refactor` `perf` `test` `docs` `build` `ci` `chore` `revert`.
- **Never** add `Co-Authored-By`, "Generated with" or any other AI attribution, in commits or PRs.
- Never force-push, bypass the hooks or rewrite published history.
- Never commit `data/raw/`, generated assets or `.env*` files. The repository is public.

The rules live in `scripts/commit-rules.mjs`. The `commit-msg` hook and the Claude Code guard both enforce them. `npm install` turns the git hooks on.

## 3. Workflow for a task

1. `nour-implement-issue <number>`: read the issue and the docs it names.
2. Ask what is unclear, then plan.
3. Write a failing test first (`/tdd`).
4. `nour-verify`: run the checks and show the evidence.
5. `/code-review` before proposing a commit.
6. Update the docs in the same change.
7. Propose the commits and wait.

| Need | Skill |
| --- | --- |
| Work on an issue | `nour-implement-issue` |
| Bug | `nour-fix-bug` |
| New or changed screen | `nour-new-screen` |
| Prove it works | `nour-verify` |
| Commit | `nour-commit` |
| New or updated package | `nour-dependency-audit` |
| Record a problem that cost time | `nour-log-issue` |

## 4. Rules that must not be broken

- **The Quran text is never modified.** `text_uthmani` and `text_hafs` are shown and shared exactly as stored. Never type Quran text by hand.
- **KFGQPC fonts and text stay unmodified.** Never subset, convert or edit them.
- **Copy and share use `ayahs.text_uthmani`**, never glyph codes.
- **Offline.** No network access in `src/`. ESLint blocks it. New data goes through `scripts/data/`. The one planned exception is a download the user starts, and it needs its own issue and an owner decision first.
- **The Mushaf is always right-to-left.** Use `isAppRTL()` from `src/i18n/direction.ts`, not `I18nManager.isRTL`.
- **One normalization module**, `src/lib/arabic/normalize.ts`, for the data build and the app. After changing it, run `npm run data:build`.
- **User database migrations are append-only** (`MIGRATIONS` in `src/db/user.ts`).
- **Never loosen a check to make it pass**: data integrity checks, tests, lint or types.
- **No ads, tracking or accounts**, and no data leaves the phone.

Details load by path from `.claude/rules/`. Other agents should read the matching file before touching those paths:

| Rule | When it applies |
| --- | --- |
| [agent-workflow](.claude/rules/agent-workflow.md) | Always |
| [testing](.claude/rules/testing.md) | Always |
| [quran-data](.claude/rules/quran-data.md) | Data, fonts, search, sharing |
| [ui-rtl](.claude/rules/ui-rtl.md) | Screens, components, translations |
| [size-and-performance](.claude/rules/size-and-performance.md) | Assets, the reader, packages |
| [docs](.claude/rules/docs.md) | `docs/`, README, this file |
| [dependencies](.claude/rules/dependencies.md) | `package.json` and the lockfile |

## 5. Expo changes quickly: don't trust your memory

Before writing code that touches an Expo, EAS or React Native API:

1. Read the major version of `expo` in `package.json`.
2. Read that version's docs: `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, start from <https://docs.expo.dev/llms.txt>.

- Routes live in `src/app/` only, with Expo Router. Import `Link`, `router` and `useLocalSearchParams` from `expo-router`.
- `ios/` and `android/` are generated. Configure native behaviour in `app.json` and config plugins.
- Expo Go is not enough: the app needs a development build.
- Install packages with `npx expo install`, never plain `npm install <package>`.

## 6. Code layout

- Features go in `src/features/<name>/`, shared UI in `src/ui/`, pure helpers in `src/lib/`.
- Read-only Quran queries live in `src/db/quran.ts`, and user data in `src/db/user.ts`.
- Keep logic such as the planner, normalization and query parsing free of React and Expo imports, and cover it with tests.
- Prefer guard clauses to nested conditions. Add a helper only when it earns its place.
- Use names that explain themselves. Comment only to prevent confusion, in one short line.

## 7. Commands

On a fresh clone, run `data:fetch` and `data:build` before the checks or the app.

| Command | Purpose |
| --- | --- |
| `npm run verify` | Every check side by side: types, lint, tests, translations, agent setup |
| `npm test` / `npm run lint` / `npm run typecheck` | One check at a time |
| `npm run i18n:check` | `ar.json` and `en.json` have the same keys |
| `npm run agents:check` | Agent files, skills and links are sound |
| `npm run data:fetch` | Download the raw sources, about 240 MB |
| `npm run data:build` | Check the data, then build the database and copy the fonts |
| `npm run docs:sources` | Rebuild the sources table in the README |
| `npx expo run:android` | Development build |
| `npx expo-doctor` | Check packages and config |

## 8. Agents and vendored skills

- Subagents run on **Sonnet** (`.claude/settings.json`). The main session does the final read of any change to Quran data.
- Agents: `quran-data-reviewer`, `rtl-i18n-reviewer` and `build-fixer`.
- Matt Pocock's skills are vendored and never edited in place ([VENDORED.md](.claude/skills/VENDORED.md)). Where one disagrees with this file, this file wins:

| The skill says | In Nour it means |
| --- | --- |
| "Commit your work" | Propose the commits and wait |
| Issue tracker, `.scratch/` tickets | GitHub issues ([issue-tracker](docs/agents/issue-tracker.md)) |
| `GLOSSARY.md`, `CONTEXT.md`, `docs/adr/` | The existing docs ([domain](docs/agents/domain.md)) |

When instructions conflict: the owner's decision, then this file, then `.claude/rules/`, then vendored skills.
