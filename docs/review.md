# Code review — October 2026

A review of the whole repository at commit `9bacbd0`: routes, the db layer, features, UI, theme, i18n, the data pipeline, the docs and the configs. I also inspected the built `quran.db` and the font assets.

**Baseline:** `tsc --noEmit`, `eslint .` and `jest` all pass: 37 tests, 0 lint errors, and 1 warning from `.expo/types`. So everything below is about behavior, design and conventions, not compile errors.

Severity:

- **High:** users lose data or functionality, or Quran data integrity is at risk.
- **Medium:** wrong behavior in specific situations, invariant drift, or noticeable performance and accessibility problems.
- **Low:** conventions and maintainability.

## Strengths

Worth keeping:

- **Clear invariants**, written down in CLAUDE.md and the docs and mostly respected.
- **Pure, tested core logic:** the planner, normalization, the query parser and share formatting.
- **One normalization module** shared by the build and the app.
- **Content-hashed DB file name**, so a data update replaces the on-device copy cleanly.
- **A strong data build:** cross-checked against Tanzil, with line widths verified against the page fonts.
- **Append-only user DB migrations**, tracked with `PRAGMA user_version`.
- **An i18n key-parity check**, plus an ESLint offline rule.
- **A calm, consistent design system** with tokens.

---

## High

### H1. A Khatmah can never be completed by reading
`src/features/khatmah/khatmah.ts:68-83, 115-123`

> **Status: fixed.** The rule now lives in `progressAfterVisit` (`planner.ts`), tested in `planner.test.ts` and `khatmah.test.ts`. While fixing it, a worse bug turned up (H7): page turns never reached the tracker at all.

`advanceTo` only completes the plan when `nextPage > plan.end_page` (605). Reader tracking only advances when the reader moves from `current_page` to `current_page + 1`, and the highest page that can be visited is 604. So reading the last page sets `current_page = 604` and the plan never completes. The day's portion doesn't complete either when it ends on page 604, because that needs `nextPage > today.to_page`. The only way to finish is the "أتممت الورد" button.

**Fix:** treat a visit to `end_page` that has settled for a while (or a "finished" action at the end of the Mushaf) as reading `end_page`. In other words, advance to `end_page + 1` when `page === end_page && previous === end_page - 1`. Add a test for it (see M14).

### H2. Bookmarks after the 12th cannot be reached
`src/app/(tabs)/index.tsx:94`

> **Status: fixed.** There's a new `src/app/bookmarks.tsx` screen, and Home links to it when there are more than 12 bookmarks.

Home renders `bookmarks.slice(0, 12)`, and there is no bookmarks screen or "see all" link. Anything older than the 12 newest bookmarks still exists but can't be seen, opened or deleted.

**Fix:** add a bookmarks route (a list of every bookmark, grouped by page or ayah), and a "show all" row on Home when there are more than 12.

### H3. Failures turn into blank or stuck screens

> **Status: fixed.**
> - `useQuranQuery` throws failed queries to the root `ErrorBoundary`, which offers a retry.
> - Font errors are thrown to the same boundary, and it hides the splash screen.
> - Routes validate their params with `toPositiveInt` and show `NotFoundScreen` when they're invalid.
> - A Mushaf page whose font fails to load shows a retry button.
>
> Turning the boundary on also exposed H8, a crash that had been hidden until now.
- `src/db/useQuranQuery.ts:28`: a failed query is logged with `console.warn` and dropped. No error state is exposed and nothing retries (the effect deps don't change), so the screen shows nothing forever.
- `src/app/_layout.tsx:59-66`: the error from `useFonts` is ignored. If a font fails to load, `fontsLoaded` stays false, the layout returns `null`, and **the splash screen never hides**.
- There is no `export function ErrorBoundary` in any layout. `QuranDbProvider` uses `useSuspense`, so an error while copying or opening the DB, or any render error, crashes to a red screen in development or a white screen in release.
- Route params are never validated:
  - `ayah/[id].tsx:24` and `share/[id].tsx:29` call `Number(id)`.
  - `read/[surah].tsx:22` calls `Number(params.surah)`.
  - `mushaf/[page].tsx:50` turns `ayah` into NaN when it is malformed.

  An invalid deep link like `nour://ayah/abc` or `/read/999` renders an empty view forever (`if (!ayah || !surah) return <View … />`).
- `src/features/mushaf/pageFonts.ts:34`: if a page font fails to load, the page stays blank with no message.

**Fix:**

- Make `useQuranQuery` return `{ data, error, retry }`, or throw to an error boundary.
- Handle the `useFonts` error (hide the splash and show an error).
- Export `ErrorBoundary` from `_layout.tsx`.
- Add a small "not found" state for invalid params.
- Show the unused `mushaf.loading` key while a page loads.

### H4. The app is very large
- `assets/fonts/qcf-v2/`: **198 MB** (130 MB gzipped), 604 fonts.
- `assets/db/quran.db`: 23 MB. It is copied out of the binary on first launch (`QuranDb.tsx`), so it takes another 23 MB on disk.

The installed footprint is about 250 MB, which is close to store limits (Google Play's base-module download limit, iOS cellular download prompts) and a real cost for users on low-end devices. The invariant forbids subsetting or converting the fonts, but it doesn't prevent delivering them differently.

**Options:**

- Android: a Play Asset Delivery *install-time* asset pack for the fonts. It's still offline and still unmodified.
- iOS: On-Demand Resources with initial-install tags.
- At least document the size and track it in CI.
- DB size wins are listed under Enhancements.

### H5. Data-source integrity is recorded but not enforced
`scripts/data/fetch.ts:161-201`, `scripts/data/sources.ts`

`data:fetch` *writes* sha256 hashes to `data/sources.json` but never *checks* them. On a fresh clone, or with `--force`, whatever upstream serves is downloaded and the manifest is silently overwritten. Two sources are unpinned branches of personal GitHub mirrors:

- `blueheron786/quranic-universal-library-mushaf-layouts` (`main`)
- `nuqayah/qpc-fonts` (`master`)

So an upstream change, or a compromised mirror, can change the Mushaf layout, fonts or text in the next build. The Tanzil cross-check catches text drift, but it doesn't catch font or layout drift that still fits the width checks. The manifest also doesn't hash `chapters-en.json`.

**Fix:**

- After downloading, compare against the committed `sources.json` and fail on a mismatch unless `--update` is passed.
- Pin the GitHub URLs to commit SHAs.
- Hash every file the build reads.

### H6. Unhandled promise rejections in user actions

> **Status: fixed.**
> - Every site below catches its errors and shows `toastError`.
> - Search clears stale results when it fails.
> - The new-plan button ignores repeat taps while a plan is being created (part of M11).

None of these catch errors. On failure, nothing happens and the error is only logged as an unhandled rejection:

| Where | Call |
| --- | --- |
| `src/app/(tabs)/search.tsx:38` | `searchAyahs(...)`. The result list also stays on the previous query's results. |
| `src/app/share/[id].tsx:57` | `loadShareAyahs(...)` |
| `src/app/ayah/[id].tsx:43-44` | copy and share (`buildShareText`, `Clipboard`, `Share.share`) |
| `src/app/mushaf/[page].tsx:75` | `getMushafPage(...).then(recordPageVisit)` |
| `src/app/khatmah/new.tsx:40-44` | `createPlan` → `setDailyReminder` → `scheduleNotificationAsync`. If it throws, `router.back()` is never called and the sheet stays open, even though the plan *was* created. |
| `src/app/(tabs)/khatmah.tsx:58-61` | `updateReminder` (same path) |

**Fix:** wrap these in `try/catch` and show a toast. Consider a small `safeAsync` helper.

### H7. Reading pages never advanced the Khatmah
`src/app/mushaf/[page].tsx:74-77`, found while fixing H1

> **Status: fixed.**

```ts
getMushafPage(db, current).then((d) => recordPageVisit(current, d.info.first_ayah, previous.current));
previous.current = current;
```

The `.then` callback always runs after the next line, so `previous.current` had already become `current`. Every visit was recorded as coming *from the same page*, and the tracker's "turned from `current_page` to the next page" check could never pass. Progress only ever moved with the "أتممت الورد" button. The fix captures `previous` before the async call. This is in a route component and isn't unit-tested; the tracking rule it feeds is.

### H8. Home crashed on a fresh install
`src/app/(tabs)/index.tsx:35`, found while testing H3 in the web preview

> **Status: fixed.**

`getPageInfo(db, lastRead!.page)` inside the query callback led the React Compiler to treat `lastRead` as never null. It memoized the component on `lastRead.page`, so with no last-read position (the first launch) Home threw `Cannot read properties of null (reading 'page')`. There was no error boundary before, so this was a blank screen. Home now reads `lastPage` once as a plain number. Watch for `x!.prop` inside closures in compiled components; this was the only one in the bundle.

---

## Medium

### M1. DB writes during render
`src/features/khatmah/khatmah.ts:31-44, 127-134`

`useKhatmah` → `useUserData` → `getSnapshot` → `getToday()`, which **INSERTs** into `khatmah_days`. A `useSyncExternalStore` snapshot must be pure. React may call it several times or throw away a render, and today this only works because the primary key de-duplicates the rows.

**Fix:** create today's row in an explicit step (on app start or resume, on reader open, or in `startKhatmahTracking`) and keep the hook read-only.

### M2. No refresh at day rollover
`src/features/khatmah/khatmah.ts:129`

The key `khatmah:${toDateKey()}` is computed during render, but nothing triggers a render when the date changes. If the app is left open, or resumed from the background the next day, it keeps showing yesterday's wird, pace and streak until some write calls `notify()`. The Hijri date on Home (`hijriToday`) has the same problem.

**Fix:** listen to `AppState` changes to `active` and set a timer for the next midnight, then call `notify()`.

### M3. Reminder problems
`src/features/khatmah/reminders.ts`, `src/i18n/direction.ts:34-37`

- The notification title and body, and the Android channel name, are baked in at scheduling time with `i18n.t`. `changeLanguage` doesn't reschedule them, so after switching to English the reminder stays in Arabic, or the other way round.
- The `DAILY` trigger fires even when today's portion is already done. That's an annoying nudge on exactly the days the user did read.
- From the Khatmah screen, turning the reminder on always picks `20:00` (`khatmah.tsx:59`). The time can't be changed without creating a new plan.

**Fix:**

- Reschedule after a language change.
- Schedule the next single occurrence and skip days that are already done, rescheduling on app open and when the wird is marked done.
- Add a time picker.

### M4. Fragile progress tracking
`src/app/mushaf/[page].tsx:68-79`, `src/features/khatmah/khatmah.ts:115-123`

- A page only counts once it has stayed visible for 700 ms, and progress only advances when the reader moves from exactly `current_page` to `current_page + 1`. A fast double swipe from page N to N+2 records nothing, and the user has to go back.
- The list reader (`read/[surah].tsx`) never calls `recordPageVisit`. Reading there doesn't update last-read, `reading_log` or the Khatmah.

**Fix:** track the settled range per session (the highest contiguous page reached from `current_page`), and record visible pages from the list reader too.

### M5. Every page turn costs too much
`src/features/reading/progress.ts:18-23`

Each settled page turn:

1. Serializes and **synchronously** writes the whole settings JSON to the kv-store, because `lastRead` lives in the settings store.
2. Writes `reading_log`.
3. Runs the Khatmah listener, which reads the plan and may write.
4. Calls `notify()`, which invalidates **every** `useUserData` snapshot. All mounted subscribers re-run their sync SQL on the JS thread, and the tab screens (Home: the bookmarks list and per-row queries; Khatmah) stay mounted underneath the reader.

**Fix:**

- Move `lastRead` into `user.db`; it's user data, not a setting.
- Scope notifications by table or key (for example `notify('bookmarks')`).
- Select only the settings slices each screen needs (also `settings.tsx:22`, which subscribes to the whole store).

### M6. Hand-typed Quran text (invariant drift)
- The basmala in `src/features/mushaf/SurahHeader.tsx:55` and `src/app/(tabs)/settings.tsx:87` is a hand-typed literal. Compared code point by code point with KFGQPC `text_hafs` for 1:1, the mark order differs: the literal has fatha before shadda (`064E 0651`), and the source has `0651 064E`, in ٱللَّهِ, ٱلرَّحۡمَٰنِ and ٱلرَّحِيمِ.
- `"سُورَةُ "` is also typed by hand (`SurahHeader.tsx:42`, `(tabs)/index.tsx:51`).

They render the same in practice, but this breaks "the Quran text is never modified / displayed exactly as stored", and a later edit could introduce a real mistake.

**Fix:** have the data build write the basmala into `meta`, taken from the 1:1 `text_hafs` minus its ayah number, and read it from the DB. Use the surah-name ligature or the stored names for headers.

### M7. The share image uses the wrong text encoding
`src/app/share/[id].tsx:131-141`, `src/features/share/actions.ts:35`

The image renders `text_uthmani` in the **KFGQPC Hafs** font. `text_uthmani` uses U+0652 for sukun and tatweel + dagger alef (`0640 0670`), while the Hafs font and the in-app display use the QPC Hafs encoding (U+06E1, …). So the image doesn't match what the user sees in the app.

**Fix:** use `text_hafs` for the *image*, which is a rendering, and keep `text_uthmani` for copied and shared *text*, as the invariant says.

### M8. Rotation and foldables break the reader
`app.json` (`"orientation": "default"`), `src/app/mushaf/[page].tsx:141`

`getItemLayout` uses the current `width`, but nothing scrolls back to `current` when the width changes. After a rotation, a fold or unfold, or a split-screen resize, the pager's pixel offset maps to a different page. Landscape also shrinks the page to a small block (`layout.ts:32`).

**Fix:** call `scrollToIndex(current - 1)` when the width changes, or lock the reader to portrait until there's a proper landscape or two-page layout.

### M9. `router.back()` with no history
`src/app/mushaf/[page].tsx:206`, `src/app/read/[surah].tsx:86`

When the reader is opened directly (a `nour://mushaf/50` deep link, or a future notification tap), there is no screen to go back to and the close button does nothing.

**Fix:** `router.canGoBack() ? router.back() : router.replace('/')`.

### M10. Memory grows during long sessions
- `pageFonts.ts`: fonts are registered with `Font.loadAsync` and never unloaded. Reading through the Mushaf in one session registers up to 604 fonts (about 200 MB of font files).
- `useQuranQuery.ts:11`: the cache is never evicted. Its comment estimates about 10 MB, but each `page:N` entry holds about 150 word objects.
- `db/user.ts:97`: `snapshots` grows with every `bookmark:page:N` key ever rendered.

**Fix:** use an LRU for the query cache, and unload fonts more than a few pages away from the current page (`Font.unloadAsync`), or measure first and document the budget.

### M11. New-plan problems
`src/app/khatmah/new.tsx:40-44`, `src/features/khatmah/khatmah.ts:52-65`

- `create` has no pending state. Tapping "ابدأ الختمة" twice while the permission prompt is up creates two plans: the first is archived and an orphan row is left behind.
- Creating a new plan silently archives the active one, with no warning, and archived plans are never shown again (see L6).

**Fix:** disable the button while it's pending (`Button` already supports `disabled`), and confirm before replacing an active plan.

### M12. Accessibility
`docs/design.md` requires labels on icon buttons and 44pt targets. These don't meet that:

- **Icon labels are "−" and "+"**, which screen readers read as "minus" or nothing at all: `settings.tsx:66,74`, `khatmah/new.tsx:66,70`, `share/[id].tsx:186,188`. Use "Decrease days", "Increase font size", and so on.
- **Wrong labels:**
  - The search clear button is labelled "Close" (`search.tsx:125`).
  - The reader's "open in Mushaf" button is labelled "Index" (`read/[surah].tsx:96`).
- **The Mushaf page:**
  - Every word is its own focus stop: 150–184 per page (`MushafPage.tsx:98-119`).
  - The tap-to-show-chrome surface is `accessible={false}` (`mushaf/[page].tsx:177`), so screen-reader users can't reach the bookmark or "read as list" controls.

  Expose one element per line or per ayah, and add an accessibility action that toggles the chrome.
- **Touch targets below 44pt:** `Segmented` is 36pt (`ui/Segmented.tsx:24`), and the chips are 40pt (`khatmah/new.tsx:118`, `search.tsx:142`).
- **Dynamic Type:** UI text in the Mushaf header and footer uses `allowFontScaling={false}`. That's fine for the page itself, but the reader chrome should scale.

### M13. Small screens
`src/app/read/[surah].tsx:113`

`<SurahHeader width={320} …/>` sits inside a 24pt horizontal padding, so it overflows on screens narrower than about 370pt (iPhone SE and small Android phones). Derive the width from `useWindowDimensions()`.

### M14. Gaps in tests and CI
- Only pure modules are tested. Nothing covers `khatmah.ts` (where H1 and M1 live), bookmarks, `useUserData`, migrations, `recordPageVisit`, or the build stages (tafsir grouping, line placement).
- The `node:sqlite` `QueryRunner` shim in `searchAyahs.test.ts` already shows how to test DB code in Node. The same approach works for an in-memory `user.db`.
- `searchAyahs.test.ts` uses `describe.skip` when the DB hasn't been built, so a clean checkout passes with **no** search coverage.
- There's no CI configuration (`.github/` doesn't exist).

**Fix:** add Khatmah and bookmark tests against an in-memory SQLite. Add a GitHub Actions workflow that runs `typecheck`, `lint`, `i18n:check` and `test` against a cached data build, and fail it when integration suites are skipped.

---

## Low and conventions

### L1. SQL outside the db layer
CLAUDE.md puts read-only queries in `src/db/quran.ts`, but:

- `src/app/(tabs)/surahs.tsx:27-32` has an inline juz-start query in a route file.
- `src/features/share/actions.ts:24-31` repeats `getTranslations` and adds a tafsir range query.
- `src/features/search/searchAyahs.ts:35-38` copies `SURAH_COLUMNS` and `AYAH_COLUMNS` from `quran.ts`, so the two can drift.

### L2. Duplicated helpers and inconsistent surah names
- An `openPage` helper is defined separately in `(tabs)/index.tsx`, `surahs.tsx`, `search.tsx` and `khatmah.tsx`.
- `language === 'ar' ? x.name_ar : x.name_simple` appears about 8 times.
- Other places always show `name_ar`, even in English: the Mushaf chrome (`mushaf/[page].tsx:210`), the ayah sheet (`ayah/[id].tsx:68`), the share sheet (`share/[id].tsx:93`), and the reader header (`read/[surah].tsx:88`).

**Fix:** add a `surahName(surah, language)` helper and a `src/lib/navigation.ts` for the route helpers.

### L3. Magic numbers
- `604` appears in `khatmah/new.tsx:36` and `khatmah.ts:59` instead of `PAGE_COUNT`. The migration default in `user.ts:50` is fine as it is.
- `15` appears in `MushafPage.tsx:70` instead of `LINES_PER_PAGE`.
- `pageHeight` is computed in one place, and the 34/30 header and footer heights live in `layout.ts`. Fine, but keep them together.

### L4. Four ways to localize digits
The `{{n, num}}` i18next formatter, `formatNumber()`, direct `toArabicDigits()` calls, and `Intl` with `ar-u-nu-arab` (`format.ts`). Pick one: `Intl.NumberFormat` with the `nu-arab` locale covers every case.

### L5. Unused dependencies
These were left over from the template:

- `@expo/ui`
- `@shopify/flash-list`
- `expo-device`
- `expo-glass-effect`, which also contradicts "no glass effects" in `docs/design.md`
- `expo-image`
- `expo-symbols`
- `expo-web-browser`, a network-capable module in an offline-only app

They add native code and binary size. Remove them.

### L6. Dead code and data
- **Unused functions and exports:** `completedPlans()` (`khatmah.ts:103`), `getSurahsOnPage()` (`quran.ts:83`), and the `PageRange` re-export (`khatmah.ts:136`).
- **`reading_log`** is written on every page turn but never read.
- **Unused DB data:** the `rubs` and `meta` tables, and `words.text_uthmani`, which is never selected.
- **Archived Khatmah plans** pile up and are never shown.
- **Unused i18n keys:**
  - `common.save`, `common.done`, `common.copy`, `common.copied`, `common.share`, `common.hizb`
  - `search.showing`
  - `mushaf.index`, `mushaf.loading`
  - `share.surahRef`
  - `khatmah.customDays`, `khatmah.history`

Either build the features these suggest (see Enhancements) or delete them.

### L7. `normalize.ts` contradicts its own header
`src/lib/arabic/normalize.ts:10` says "Use \u escapes for every Arabic code point", but every regex uses literal Arabic characters. Because of bidi reordering, `const DIACRITICS = /[ؐ-ًؚ-ٰ…]/` *displays* as if it spanned the whole letter block (U+0610–U+064B). It's correct in byte order but unreadable and easy to break in review. Convert the regexes to `\u` escapes as the header says. This module is shared with the data build, so rebuild and run the tests afterwards.

### L8. Color tokens are copied in five places
The tokens are copied in:

- `src/global.css`: 5 variants, where `light`/`dark` copy `paper`/`night`
- `src/theme/tokens.ts`
- `app.json` (splash, adaptive icon, notification color)
- `docs/design.md`

Nothing checks that they agree. Add a jest test that parses `global.css` and compares it with `PALETTES`, or generate one from the other.

### L9. The offline guarantee only blocks three globals
`eslint.config.js` blocks the `fetch`, `XMLHttpRequest` and `WebSocket` globals, plus `axios`. All of these still get through:

- `globalThis.fetch(...)`
- `import { fetch } from 'expo/fetch'`
- `expo-file-system` downloads
- `<Image source={{ uri: 'https://…' }}>`
- `Linking.openURL`
- `expo-web-browser`

Release builds also keep the `INTERNET` permission.

**Fix:**

- Add `no-restricted-imports` entries for `expo/fetch` and `expo-web-browser`, plus a `no-restricted-syntax` rule for `globalThis.fetch` and `window.fetch`.
- Block `android.permission.INTERNET` in release builds with a config plugin (development builds need it for Metro).
- Add `.expo/*` to the ESLint ignores, which also clears the current warning.

### L10. Data build maintainability
`scripts/data/build.ts`:

- **Monolithic:** a 590-line `main()`. Split it into stages (load → check → place lines → write DB → copy fonts) and unit-test the pure ones (tafsir grouping, `qulUnits` placement, `wordDistance`).
- **Silent repair (lines 230-266):** the width "repair" moves words to the next line automatically. Today it fixes one known line (page 27, line 14), but an upstream change that breaks more lines would be "repaired" without anyone noticing. Use an explicit allow-list of expected repairs and fail on anything else.
- **Quadratic loop:** `loadVerses` calls `verses.find` inside a loop over every verse on every page (`build.ts:114`). Use a `Map`.
- **Undocumented dependency:** `unzip` (`fetch.ts:97`) isn't documented as required.
- **Docs drift:**
  - `docs/data-pipeline.md` says quran.com line numbers differ on pages 177, 254, 400, 443 and 589, but the code comment says 400, 443 and 589.
  - The doc says the DB is "about 21MB"; it's 23 MB.

### L11. The reader re-renders every mounted page on selection
`src/app/mushaf/[page].tsx:108-122, 171-181`

`renderItem` depends on `selected`, so selecting an ayah re-renders every mounted `PageItem`. The comment at line 173 says other pages skip re-rendering, but only the inner `MushafPage` is spared.

**Fix:** pass `selected` through context, or a store selector inside `PageItem`.

### L12. Text selection on the ayah sheet copies the wrong text
`src/app/ayah/[id].tsx:70-75`

The ayah is `selectable`, so a system copy gives `text_hafs`, including the NBSP and the ayah-number digit, not `text_uthmani`. Either turn off selection (the Copy action already exists) or accept this and note it in the docs.

### L13. Smaller issues
- `(tabs)/index.tsx:51`: the Continue card shows "سورة الفاتحة" while `pageInfo` loads, so returning users see a flash of the wrong surah.
- `(tabs)/index.tsx:136`: deleting a bookmark is one tap on a small ✕, with no confirmation or undo.
- `(tabs)/index.tsx:65`: once the plan is complete, Home shows "no plan" text instead of a completed state.
- `mushaf/[page].tsx:225`: removing a page bookmark gives no feedback; only adding shows a toast.
- `search.tsx:51-52`: the previous query's results stay visible during the debounce, which can briefly show "no results" or stale hits.
- `share/[id].tsx:83-84`: there's no `Sharing.isAvailableAsync()` check, and the temporary PNG is never deleted.
- There's no `eas.json` even though `app.json` has an EAS `projectId`. iOS also doesn't set `ios.config.usesNonExemptEncryption: false`, so App Store Connect asks about encryption on every build.
- `src/uniwind-types.d.ts` is generated but committed, while the other generated files are git-ignored. That's fine, but say so in the docs.

### L14. expo-sqlite on web truncates sync results over 255 bytes
`node_modules/expo-sqlite/web/WorkerChannel.ts:43`, found while testing H2 in the web preview

`resultArray.set(new Uint32Array([length]), 0)` writes the result length into a `Uint8Array`, which keeps only the low byte. Any synchronous query result longer than 255 bytes comes back as truncated JSON. That's the bookmarks list with a handful of entries, for example. This is an upstream bug that only affects the web preview; native builds don't use this code path. Report it to expo/expo; until it's fixed, larger user data can't be tested on web.

---

## Enhancements

### Reading
- **Bookmarks screen** (see H2), with grouping, search and undo on delete.
- **Mushaf chrome:**
  - a page scrubber or "go to page"
  - a surah/juz picker
  - hizb, rub and sajdah markers in the running header
  - an immersive mode that hides the status bar
- **Tablets and landscape:** a two-page spread (see M8).
- **List reader:**
  - previous and next surah
  - record progress (M4)
  - remember the scroll position
- **Mushaf highlight:** an optional tint or highlight of the last-read ayah.

### Khatmah and habits
- **History:** past and completed plans (the `khatmah.history` key already exists).
- **Stats from `reading_log`:** pages per day, a calendar heatmap, total khatmat.
- **Reminders:**
  - a time picker
  - skip on days the wird is done
  - tapping the notification opens today's portion (a deep link to `mushaf/[current_page]`)
- **Custom ranges:** a Khatmah that covers a juz range, or hifz/review plans.

### Search
- Highlight matches in English translation hits too.
- Keep recent searches (stored locally).
- Set a minimum token length, or extra debounce, for one-letter queries, which today scan every ayah with `LIKE`.
- Optional search inside the tafsir.

### Data and size
- Use an **external-content FTS table** (`content='ayahs'`) to avoid the 2.5 MB `ayah_fts_content` copy.
- Store each **tafsir group once** instead of per ayah: `tafsir_muyassar` is 2.7 MB and repeats grouped text.
- Drop the unused columns and tables (L6).
- Consider opening `quran.db` with `PRAGMA query_only = ON`.

### Platform and release
- **Export and import user data** (bookmarks, plans, log) as a JSON file through the share sheet. It works offline and protects against data loss on reinstall.
- **CI** (M14), and a size budget check for the assets (H4).
- **Release hardening:**
  - no INTERNET permission in release builds (L9)
  - a privacy manifest that declares no data collected
  - `eas.json` profiles
- **Error log:** a local-only "copy diagnostic log" in Settings, since there's no network crash reporting.

---

## Suggested fix order

1. ~~**H1, H2, H3, H6:** user-facing bugs and dead ends~~ Done, along with H7 and H8.
2. **M1, M2, M3, M5:** Khatmah correctness and page-turn cost. Test them as part of the work (M14).
3. **M6, M7:** Quran text invariants.
4. **H5:** enforce source hashes and pin URLs before the next data refresh.
5. **M14:** CI, plus tests for the Khatmah and bookmarks storage.
6. **H4:** an asset delivery strategy before the first store release.
7. Everything else, as you touch the code.
