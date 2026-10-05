import { getUserDb, notify, useUserData } from '@/db/user';

export type Bookmark = {
  id: number;
  kind: 'page' | 'ayah';
  page: number;
  ayah_id: number | null;
  created_at: number;
};

export function isPageBookmarked(page: number) {
  return !!getUserDb().getFirstSync(`SELECT 1 FROM bookmarks WHERE kind = 'page' AND page = ?`, [page]);
}

export function isAyahBookmarked(ayahId: number) {
  return !!getUserDb().getFirstSync(`SELECT 1 FROM bookmarks WHERE kind = 'ayah' AND ayah_id = ?`, [ayahId]);
}

export function togglePageBookmark(page: number): boolean {
  const on = isPageBookmarked(page);
  if (on) getUserDb().runSync(`DELETE FROM bookmarks WHERE kind = 'page' AND page = ?`, [page]);
  else getUserDb().runSync(`INSERT INTO bookmarks (kind, page, created_at) VALUES ('page', ?, ?)`, [page, Date.now()]);
  notify();
  return !on;
}

export function toggleAyahBookmark(ayahId: number, page: number): boolean {
  const on = isAyahBookmarked(ayahId);
  if (on) getUserDb().runSync(`DELETE FROM bookmarks WHERE kind = 'ayah' AND ayah_id = ?`, [ayahId]);
  else
    getUserDb().runSync(`INSERT INTO bookmarks (kind, page, ayah_id, created_at) VALUES ('ayah', ?, ?, ?)`, [
      page,
      ayahId,
      Date.now(),
    ]);
  notify();
  return !on;
}

export function removeBookmark(id: number) {
  getUserDb().runSync(`DELETE FROM bookmarks WHERE id = ?`, [id]);
  notify();
}

export const usePageBookmarked = (page: number) => useUserData(`bookmark:page:${page}`, () => isPageBookmarked(page));
export const useAyahBookmarked = (ayahId: number) =>
  useUserData(`bookmark:ayah:${ayahId}`, () => isAyahBookmarked(ayahId));
export const useBookmarks = () =>
  useUserData('bookmarks', () => getUserDb().getAllSync<Bookmark>(`SELECT * FROM bookmarks ORDER BY created_at DESC`));
