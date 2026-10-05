import { getUserDb, notify } from '@/db/user';
import { toDateKey } from '@/lib/dates';
import { useSettings } from '@/stores/settings';

type PageVisitListener = (page: number, previous: number | null) => void;
const listeners = new Set<PageVisitListener>();

/** Lets features (e.g. Khatmah) react to the reader moving between pages. */
export function onPageVisit(listener: PageVisitListener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Called by the Mushaf reader whenever the visible page settles. Saves the
 * last-read position and logs the page as read today.
 */
export function recordPageVisit(page: number, firstAyahId: number | null, previous: number | null) {
  useSettings.getState().set({ lastRead: { page, ayahId: firstAyahId, at: Date.now() } });
  getUserDb().runSync(`INSERT OR IGNORE INTO reading_log (date, page) VALUES (?, ?)`, [toDateKey(), page]);
  listeners.forEach((l) => l(page, previous));
  notify();
}
