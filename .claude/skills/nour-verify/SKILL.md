---
name: nour-verify
description: Prove that Nour works before anyone says "done" or commits, by running the types, lint, tests, translations and agent checks and reporting an evidence table. Use at the end of every task or fix, before nour-commit, and whenever asked "does it work?".
---

# Verify

**Goal:** every "done" or "fixed" is backed by output from this session.

## Checks

| Check | Command | When |
| --- | --- | --- |
| Everything local | `npm run verify` | Always |
| Theme types | `npm run typecheck` | `src/global.css` changed |
| Data build | `npm run data:build` | `scripts/data/` or `normalize.ts` changed |
| Packages | `npx expo-doctor` and `npm audit` | `package.json` changed |
| On a phone | `npx expo run:android` | Anything visible changed |
| Docs | List the updated docs, or say why none apply | Always |

On a phone, check Arabic and English, the paper and night themes, and a restart of the app.

## Report

```text
| Check    | Result          | Evidence                    |
| Tests    | passed, 49      | npm run verify              |
| On phone | not checked     | no device connected         |
```

## Gotchas

- "It compiles" does not prove a screen works.
- The web preview does not prove notifications, stored data or fonts.
- Search tests are skipped when `assets/db/quran.db` is missing.
- Say "not checked" when something did not run. Never count it as passed.
