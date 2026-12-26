# Testing (always loaded)

- **Test first.** Write a failing test before the code that makes it pass.
- **Every bug fix starts with a failing test** at the lowest level that shows the bug.
- **Unit tests** cover pure logic: the planner, normalization, query parsing and share text.
- **Database tests** run real SQL through `node:sqlite`. See `src/db/testing/nodeSqlite.ts`. Use them for khatmah, bookmarks and migrations.
- **Search tests need `assets/db/quran.db`.** They are skipped without it, so a run without the database proves nothing about search. `npm run verify` fails in that case.
- **There are no end-to-end tests yet.** For a visible change, run the app on Android and check Arabic, English and the night theme. Say plainly what you did not check.
- The web build is only a preview. Notifications, stored user data and fonts behave differently there, so it can't prove a native feature.
- Never add `.only`, `.skip` or `xit`, and never weaken a test or its config to get green.
