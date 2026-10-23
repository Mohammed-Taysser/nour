# Architecture

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Expo SDK 57, React Native 0.86, React 19.2, React Compiler on |
| Navigation | expo-router (typed routes), routes in `src/app/` |
| Styling | Uniwind (Tailwind v4 classes) with CSS-variable themes in `src/global.css` |
| Data | expo-sqlite: bundled read-only `quran.db` + writable `user.db`; settings in `expo-sqlite/kv-store` via zustand |
| i18n | i18next + react-i18next, JSON locales in `src/i18n/locales/` |
| Icons | lucide-react-native (thin strokes) |
| Tests | jest-expo |

## Code map

```
src/
  app/                      routes (expo-router)
    _layout.tsx             fonts, settings hydration, direction, providers, stack
    (tabs)/                 index (home) · surahs (index) · search · khatmah · settings
    mushaf/[page].tsx       the Mushaf reader (pager + chrome)
    ayah/[id].tsx           ayah sheet (form sheet)
    share/[id].tsx          share sheet: range, options, text/image
    read/[surah].tsx        ayah-by-ayah reader with optional translation
    khatmah/new.tsx         new Khatmah plan (form sheet)
    bookmarks.tsx           every bookmark (Home shows the newest 12)
  db/
    QuranDb.tsx             SQLiteProvider for the bundled DB (versioned file name)
    quran.ts, types.ts      read-only queries
    useQuranQuery.ts        cached query hook (Quran data never changes at runtime)
    user.ts                 user DB: migrations, getUserDb(), useUserData()
  features/
    mushaf/                 page renderer, fonts, layout, surah header
    search/                 query parser, FTS ranking, highlighting
    share/                  text formatting + copy/share actions
    khatmah/                planner (pure), plans store, daily reminder
    bookmarks/, reading/    bookmarks (+ BookmarkRow); last-read + reading log + page-visit events
  lib/                      arabic normalization, dates, formatting
  i18n/                     i18next setup, direction handling, locales/*.json
  theme/                    tokens (JS mirror of CSS vars), ThemeController, useColors
  ui/                       Text, Screen/Section, Row, Button, Segmented, Toggle, Progress, Ornament, Toast, MessageScreen
scripts/data/               fetch, build, sources list, README table generator
```

## Data flow

- **Quran data** goes through `useQuranQuery(key, db => query)`. Results are cached by key for the app's lifetime, so revisiting a page renders instantly, and the reader prefetches its neighbours.
- **User data** uses small synchronous queries on `user.db` via `useUserData(key, fn)`. Every write calls `notify()`, and subscribed hooks re-run.
- **Errors:** a failed Quran query is thrown from `useQuranQuery`, and the root layout's `ErrorBoundary` shows it with a retry. Routes validate their params with `toPositiveInt` (`src/lib/params.ts`) and show `NotFoundScreen` for anything invalid. User actions that can fail (copy, share, search, reminders) catch their errors and call `toastError`.
- **Settings** live in a zustand store persisted to the kv-store. On native the storage is synchronous, so theme and language are correct on the first frame.
- **Reading events:** the reader calls `recordPageVisit`, which saves last-read, writes `reading_log` and emits `onPageVisit`. Khatmah tracking subscribes to `onPageVisit`.

### User database (`user.db`)

| Table | Purpose |
| --- | --- |
| `bookmarks(kind 'page'\|'ayah', page, ayah_id, created_at)` | Saved pages and ayahs |
| `reading_log(date, page)` | Pages read per day |
| `khatmah_plans(start_date, end_date, start_page, end_page, current_page, reminder_time, completed_at, archived)` | Plans. `current_page` is the next unread page |
| `khatmah_days(plan_id, date, from_page, to_page, done_at)` | Each day's portion, fixed the first time it is shown that day |

Migrations are an ordered list in `src/db/user.ts`, tracked with `PRAGMA user_version`. Never edit a shipped migration; append a new one.

## Khatmah logic

[planner.ts](../src/features/khatmah/planner.ts) is pure and tested:

- **Today's portion** is the remaining pages ÷ remaining days, starting at `current_page`, so a missed day spreads over the days left.
- **Pace** is pages read minus the pages an even schedule expects by the start of today.
- **Streak** counts consecutive days with a finished portion, ending today or yesterday.
- **Progress** advances when the reader turns from `current_page` to the next page, or when the user taps "أتممت الورد". The last page has no next page, so arriving there in order, or settling on it when it is `current_page`, finishes the plan. Jumping around does not count. The rule is `progressAfterVisit` in the planner.
- **Reminders** are one repeating daily *local* notification (`expo-notifications`). No server or push token is involved.

## Direction and language

- Arabic is the default and the app is RTL. Switching to English calls `I18nManager.forceRTL(false)` and reloads the app with `reloadAppAsync`.
- On the first launch on a non-Arabic device, direction is applied and the app reloads once, under the splash screen.
- Use `isAppRTL()` from `src/i18n/direction.ts`, not `I18nManager.isRTL`, which is wrong on web.
- The Mushaf is RTL in every language.

## Offline guarantee

`src/` makes no network requests: no `fetch`, no remote images, no analytics. All data and fonts are bundled. Keep it that way. Anything new that needs data belongs in the data pipeline.

## Web preview

`npm run web` works for a quick look at the UI, with these limitations (native is the target):

- expo-sqlite on web needs cross-origin isolation. `metro.config.js` adds COOP/COEP headers. Expo serves the bare `/` without them, so the root layout redirects to `/(tabs)`.
- The web SQLite has a pool of only 6 OPFS files, and two connections to one file conflict. User data therefore lives **in memory** on web and resets on reload. Settings persist.
- No FTS5 on web; search falls back to LIKE (see [search.md](search.md)).
- No local notifications or wake lock.
- The first load after a reload is slow while the SQLite worker re-acquires its files.
