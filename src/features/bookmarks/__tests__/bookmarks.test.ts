/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories and isolateModules need require() */
/**
 * Bookmark storage against a real (in-memory) SQLite.
 */
jest.mock('expo-sqlite', () => require('@/db/testing/nodeSqlite').expoSqliteMock);

// Each test requires its modules inside jest.isolateModules, so it gets a fresh user DB.

/** Rows in the user DB, newest first. */
const all = () =>
  require('@/db/user')
    .getUserDb()
    .getAllSync(`SELECT kind, page, ayah_id FROM bookmarks ORDER BY created_at DESC, id DESC`);

describe('bookmarks', () => {
  it('toggles page and ayah bookmarks independently', () => {
    jest.isolateModules(() => {
      const b = require('../bookmarks') as typeof import('../bookmarks');
      expect(b.togglePageBookmark(50)).toBe(true);
      expect(b.toggleAyahBookmark(255, 42)).toBe(true);
      expect(b.isPageBookmarked(50)).toBe(true);
      expect(b.isAyahBookmarked(255)).toBe(true);
      // Bookmarking an ayah on page 42 does not bookmark the page itself.
      expect(b.isPageBookmarked(42)).toBe(false);

      expect(b.togglePageBookmark(50)).toBe(false);
      expect(b.isPageBookmarked(50)).toBe(false);
      expect(all()).toEqual([{ kind: 'ayah', page: 42, ayah_id: 255 }]);
    });
  });

  it('keeps more than a screenful of bookmarks and removes by id', () => {
    jest.isolateModules(() => {
      const b = require('../bookmarks') as typeof import('../bookmarks');
      for (let page = 1; page <= 20; page++) b.togglePageBookmark(page);
      const rows = require('@/db/user').getUserDb().getAllSync(`SELECT id FROM bookmarks`) as { id: number }[];
      expect(rows).toHaveLength(20);

      b.removeBookmark(rows[0].id);
      expect(all()).toHaveLength(19);
    });
  });

  it('starts empty in a fresh database', () => {
    jest.isolateModules(() => {
      expect(all()).toEqual([]);
    });
  });
});
