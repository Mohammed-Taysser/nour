---
name: nour-new-screen
description: Add or change a Nour screen, sheet or tab with its route, Arabic and English text, right-to-left layout, themes, states and accessibility. Use whenever a screen is created or reshaped.
argument-hint: "[screen name]"
---

# New screen

**Goal:** a calm screen that feels part of Nour, in Arabic and English and in every theme.

Read [design](../../../docs/design.md) and `.claude/rules/ui-rtl.md` first.

## Steps

1. Ask what the screen is for, and what it shows when there is nothing to show.
2. Propose two or three directions within the design. The owner picks one before you build.
3. Add the route in `src/app/`. Keep the logic in `src/features/<name>/`.
4. Build from `src/ui/`. If a component is missing, add it there first.
5. Add every string to `ar.json` and `en.json`.
6. Handle loading, empty and error states. Check route parameters with `toPositiveInt`.
7. Test the logic, then run `nour-verify`.

## Done when

- It works in Arabic and English, in the paper, ivory and night themes.
- It works on a small phone and with large text.
- A screen reader can reach every action.
- The back button works when the screen was opened from a notification or a link.

## Gotchas

- Changing the language can need a restart before the direction changes.
- Never show Quran text in the UI font.
- A screen reached only by a deep link has no history to go back to.
