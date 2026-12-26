---
name: nour-dependency-audit
description: Check a package before Nour adds or upgrades it, or audit the installed ones, for need, size, licence, maintenance, privacy and known vulnerabilities. Use before any change to package.json and when npm audit reports something.
argument-hint: "[optional: package name]"
---

# Dependency audit

**Goal:** every package is needed, maintained, licensed for our use, and respects privacy and app size.

## A new package

1. Look for something already installed, then for an official Expo module.
2. Check the licence, the last release, open security issues and Expo SDK support.
3. Check whether it makes network requests, collects data or adds Android permissions.
4. Measure or look up its size.
5. Recommend yes or no, and ask before installing.
6. Install with `npx expo install`, then run `npx expo-doctor` and `nour-verify`.

## An audit

1. Run `npm audit` and `npx expo-doctor`.
2. For each finding, say whether the app really reaches it, and suggest upgrade, replace or accept.
3. List the packages that no code imports.

## Gotchas

- `npm audit fix --force` can break the Expo version set. Don't use it.
- Many advisories are in build tools and never reach the phone. Say which.
- A package with native code needs a new development build.
