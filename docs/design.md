# Design

Nour is for long, calm reading sessions. Every decision serves that: the page comes first, colors are gentle on the eyes, and the interface stays out of the way.

## Principles

1. **The page comes first.** The Mushaf screen opens with no chrome. One tap shows a thin top bar (surah · juz · page, bookmark) and a bottom bar (page count, ayah view). The next tap hides them.
2. **Easy on the eyes.** Never pure white or pure black. Warm paper backgrounds, ink with gentle contrast, and one muted accent.
3. **Restraint.** No gradients, glass effects, emoji, drop shadows or cards nested in cards. Sections are separated by space and hairlines (`border-line`), not boxes.
4. **Typography first.** The Quran appears only in KFGQPC fonts. UI text is IBM Plex Sans Arabic, which sits comfortably next to them in both Arabic and English.
5. **One ornament language.** Gold appears only on Quranic ornaments: the eight-point star for numbers, the surah header frame, and the diamond rule. Nothing else is gold.
6. **Comfortable touch targets.** At least 44pt, light haptics on meaningful actions, and labels on every icon button for screen readers.

## Color tokens

Defined twice and kept in sync: as CSS variables in [src/global.css](../src/global.css) (for Uniwind classes such as `bg-bg` and `text-ink`), and in [src/theme/tokens.ts](../src/theme/tokens.ts) (for JS: glyph color, SVG, status bar).

| Token | Paper | Ivory (sepia) | Night | Use |
| --- | --- | --- | --- | --- |
| `bg` | `#F7F1E3` | `#EEDFC4` | `#14130F` | Screen background, the page |
| `surface` | `#FBF7EE` | `#F4E8D2` | `#1C1B16` | Sheets, cards, bars |
| `ink` | `#2B2620` | `#3B2F22` | `#D9D1BF` | Quran glyphs, primary text |
| `muted` | `#7A6F60` | `#7D6A52` | `#8F8778` | Secondary text, captions |
| `line` | `#E4DAC6` | `#DCC9A6` | `#2C2A23` | Hairlines, outlines |
| `accent` | `#2F5D50` | `#5B4A2E` | `#7FA897` | Selected state, primary buttons, links |
| `accent-soft` | accent at 12% | accent at 12% | accent at 14% | Ayah highlight, pressed rows |
| `gold` | `#A8834A` | `#9A7440` | `#B99A62` | Ornaments only |

"Automatic" follows the system: Paper by day, Night by night. Uniwind's built-in `light`/`dark` themes mirror Paper/Night.

## Typography

| Variant (`<Text variant>`) | Size / line height | Weight |
| --- | --- | --- |
| `display` | 30 / 42 | SemiBold, screen titles |
| `title` | 22 / 32 | SemiBold |
| `heading` | 17 / 26 | Medium, row titles |
| `body` | 15 / 24 | Regular |
| `label` | 14 / 20 | Medium, buttons, chips |
| `caption` | 13 / 20 | Regular, muted |
| `overline` | 12 / 16 | Medium, muted, section labels |

Quran text outside the Mushaf page (sheets, reader, search) uses the Hafs font at 21–24pt with a line height of about 1.9× for the marks.

## Components ([src/ui/](../src/ui/))

- `Screen` and `Section`: large quiet title, 24pt side margins, overline section labels.
- `Row`: list row with leading, title/subtitle and trailing slots, and a hairline divider.
- `Button`: `primary` (filled accent pill) or `quiet` (outlined). `IconButton` is 44pt round.
- `Segmented`: pill outline with a filled selection.
- `Toggle`: switch row.
- `Progress`: a 6pt line.
- `NumberStar`: an eight-point star framing a number.
- `Rule`: a hairline with a gold diamond.
- `Toast`: a small ink pill near the bottom, auto-dismissed.

## Do / Don't

- **Do** use theme tokens through classes (`bg-surface`, `text-muted`), or `useColors()` when a raw value is needed.
- **Do** keep each screen down to one primary action.
- **Don't** introduce new colors, shadows or font families. Extend the tokens if something is really missing.
- **Don't** put chrome on the Mushaf page, or draw Quran text in the UI font.
