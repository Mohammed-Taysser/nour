/**
 * Pure Khatmah arithmetic, independent of storage and UI.
 *
 * A plan reads pages [startPage, endPage] between startDate and endDate
 * (inclusive). `currentPage` is the next page to read. Each day's portion is
 * computed from what is left, so a missed day spreads over the remaining days
 * instead of piling up.
 */
import { addDays, daysBetween, type DateKey } from '@/lib/dates';

export type PlanShape = {
  start_date: DateKey;
  end_date: DateKey;
  start_page: number;
  end_page: number;
  current_page: number;
};

export type PageRange = { from: number; to: number };

export const totalPages = (p: PlanShape) => p.end_page - p.start_page + 1;
export const totalDays = (p: PlanShape) => daysBetween(p.start_date, p.end_date) + 1;
export const pagesRead = (p: PlanShape) => Math.min(totalPages(p), Math.max(0, p.current_page - p.start_page));
export const isFinished = (p: PlanShape) => p.current_page > p.end_page;

/** The last day of a plan that starts on `start` and lasts `days` days. */
export const endDateFor = (start: DateKey, days: number) => addDays(start, Math.max(1, days) - 1);

/** Pages per day for a fresh plan. */
export const pagesPerDay = (pages: number, days: number) => Math.ceil(pages / Math.max(1, days));

/** Today's portion, from the next unread page; null once the plan is finished. */
export function todayRange(p: PlanShape, today: DateKey): PageRange | null {
  if (isFinished(p)) return null;
  const remainingPages = p.end_page - p.current_page + 1;
  const remainingDays = Math.max(1, daysBetween(today, p.end_date) + 1);
  const perDay = Math.ceil(remainingPages / remainingDays);
  return { from: p.current_page, to: Math.min(p.end_page, p.current_page + perDay - 1) };
}

/**
 * Pages ahead (+) or behind (−) the even pace, measured at the start of
 * `today`: by then `elapsed / totalDays` of the pages should have been read.
 */
export function pace(p: PlanShape, today: DateKey): number {
  const elapsed = Math.min(totalDays(p), Math.max(0, daysBetween(p.start_date, today)));
  const expected = Math.round((totalPages(p) * elapsed) / totalDays(p));
  return pagesRead(p) - expected;
}

/** Days left including today (0 after the end date). */
export const daysLeft = (p: PlanShape, today: DateKey) => Math.max(0, daysBetween(today, p.end_date) + 1);

/**
 * Consecutive days with a finished portion, ending today (or yesterday, so a
 * streak is not shown as broken before today's reading).
 */
export function streak(doneDates: DateKey[], today: DateKey): number {
  const done = new Set(doneDates);
  let day = done.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (done.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
