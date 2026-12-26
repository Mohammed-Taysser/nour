# Known issues

Problems that already cost time, newest first. Search here before debugging, and add new ones with the `nour-log-issue` skill. Work to be done is in [GitHub issues](https://github.com/Mohammed-Taysser/nour/issues).

### 2026-10-23: long lists are cut off in the web preview

- **Symptom:** a query that returns more than 255 bytes comes back as broken JSON on web, for example a few bookmarks.
- **Cause:** `expo-sqlite` 57 writes the result length into one byte on web. Phones don't use that code.
- **Fix:** test user data on a phone. Details are in [review](../review.md), L14.
- **Prevention:** none yet. The bug belongs to Expo.

### 2026-10-23: Home crashed on a fresh install

- **Symptom:** `Cannot read properties of null (reading 'page')` on first launch.
- **Cause:** the React Compiler treated `lastRead!.page` inside a closure as never null.
- **Fix:** read the value into a plain variable before the closure. Details are in [review](../review.md), H8.
- **Prevention:** a note in the `nour-fix-bug` skill.
