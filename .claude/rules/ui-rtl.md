---
paths:
  - "src/app/**"
  - "src/ui/**"
  - "src/features/**/*.tsx"
  - "src/theme/**"
  - "src/i18n/**"
  - "src/global.css"
---

# Screens, right-to-left and translations

Source: [design](../../docs/design.md). Skill: `nour-new-screen`. Reviewer: `rtl-i18n-reviewer`.

- Arabic and right-to-left are the default. Check every screen in both languages.
- Every string is a key in both `ar.json` and `en.json`. `ar.json` is the reference. Use i18next `count` for plurals, because Arabic has six forms.
- Use `ms-`, `me-`, `ps-`, `pe-`, `start` and `end`. Never `left` or `right`, except inside the Mushaf page.
- Use `isAppRTL()`, not `I18nManager.isRTL`. The Mushaf stays right-to-left in English too.
- Use theme tokens (`bg-bg`, `text-ink`, `border-line`) or `useColors()`. No raw colours.
- A new token goes in every theme in `src/global.css` and in `src/theme/tokens.ts`.
- UI text goes through `<Text variant>`. Quran text uses the Hafs or page font, never the UI font.
- Keep it calm: no gradients, shadows or cards inside cards. Gold is only for Quran ornaments.
- Touch targets are at least 44pt. Every icon button has a label that says what it does.
- Every screen handles loading, empty and error states.
- Check small phones, large text and all three themes.
- A new screen or a visible change starts with two or three directions for the owner to choose from.
