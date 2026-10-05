import { getUserDb, notify, useUserData } from '@/db/user';
import { toDateKey, type DateKey } from '@/lib/dates';
import { onPageVisit } from '@/features/reading/progress';

import { endDateFor, todayRange, type PageRange } from './planner';
import { setDailyReminder } from './reminders';

export type Plan = {
  id: number;
  start_date: DateKey;
  end_date: DateKey;
  start_page: number;
  end_page: number;
  current_page: number;
  reminder_time: string | null;
  created_at: number;
  completed_at: number | null;
  archived: number;
};

export type PlanDay = { plan_id: number; date: DateKey; from_page: number; to_page: number; done_at: number | null };

export function getActivePlan(): Plan | null {
  return getUserDb().getFirstSync<Plan>(`SELECT * FROM khatmah_plans WHERE archived = 0 ORDER BY id DESC LIMIT 1`);
}

/**
 * Today's portion is fixed the first time it is asked for each day, so
 * finishing it does not immediately produce a new one.
 */
export function getToday(plan: Plan, today: DateKey = toDateKey()): PlanDay | null {
  const db = getUserDb();
  const existing = db.getFirstSync<PlanDay>(`SELECT * FROM khatmah_days WHERE plan_id = ? AND date = ?`, [plan.id, today]);
  if (existing) return existing;
  const range = todayRange(plan, today);
  if (!range) return null;
  db.runSync(`INSERT INTO khatmah_days (plan_id, date, from_page, to_page) VALUES (?, ?, ?, ?)`, [
    plan.id,
    today,
    range.from,
    range.to,
  ]);
  return { plan_id: plan.id, date: today, from_page: range.from, to_page: range.to, done_at: null };
}

export function doneDates(planId: number): DateKey[] {
  return getUserDb()
    .getAllSync<{ date: DateKey }>(`SELECT date FROM khatmah_days WHERE plan_id = ? AND done_at IS NOT NULL`, [planId])
    .map((r) => r.date);
}

export async function createPlan(input: { days: number; startPage: number; reminderTime: string | null }) {
  const db = getUserDb();
  const start = toDateKey();
  db.withTransactionSync(() => {
    db.runSync(`UPDATE khatmah_plans SET archived = 1 WHERE archived = 0`);
    db.runSync(
      `INSERT INTO khatmah_plans (start_date, end_date, start_page, end_page, current_page, reminder_time, created_at)
       VALUES (?, ?, ?, 604, ?, ?, ?)`,
      [start, endDateFor(start, input.days), input.startPage, input.startPage, input.reminderTime, Date.now()],
    );
  });
  notify();
  return setDailyReminder(input.reminderTime);
}

/** Records reading progress; finishing the last page completes the plan. */
function advanceTo(plan: Plan, nextPage: number) {
  if (nextPage <= plan.current_page) return;
  const db = getUserDb();
  const finished = nextPage > plan.end_page;
  db.runSync(`UPDATE khatmah_plans SET current_page = ?, completed_at = ? WHERE id = ?`, [
    Math.min(nextPage, plan.end_page + 1),
    finished ? Date.now() : null,
    plan.id,
  ]);
  const today = getToday(plan);
  if (today && !today.done_at && nextPage > today.to_page) {
    db.runSync(`UPDATE khatmah_days SET done_at = ? WHERE plan_id = ? AND date = ?`, [Date.now(), plan.id, today.date]);
  }
  if (finished) setDailyReminder(null).catch(() => {});
  notify();
}

/** "I finished today's portion": everything up to the end of today's range counts as read. */
export function markTodayDone(plan: Plan) {
  const today = getToday(plan);
  if (today) advanceTo(plan, today.to_page + 1);
}

export function updateReminder(plan: Plan, time: string | null) {
  getUserDb().runSync(`UPDATE khatmah_plans SET reminder_time = ? WHERE id = ?`, [time, plan.id]);
  notify();
  return setDailyReminder(time);
}

export function deletePlan(plan: Plan) {
  getUserDb().runSync(`DELETE FROM khatmah_plans WHERE id = ?`, [plan.id]);
  notify();
  setDailyReminder(null).catch(() => {});
}

export function completedPlans(): Plan[] {
  return getUserDb().getAllSync<Plan>(
    `SELECT * FROM khatmah_plans WHERE completed_at IS NOT NULL ORDER BY completed_at DESC`,
  );
}

let tracking = false;

/**
 * Turning pages forward in order counts as reading: moving from the plan's
 * next page to the one after marks it read. Jumping around does not.
 */
export function startKhatmahTracking() {
  if (tracking) return;
  tracking = true;
  onPageVisit((page, previous) => {
    const plan = getActivePlan();
    if (!plan || plan.completed_at || previous === null) return;
    if (previous === plan.current_page && page === previous + 1) advanceTo(plan, page);
  });
}

export type KhatmahState = { plan: Plan | null; today: PlanDay | null; done: DateKey[] };

export function useKhatmah(): KhatmahState {
  // Keyed by date so a new day's portion appears after midnight.
  return useUserData(`khatmah:${toDateKey()}`, () => {
    const plan = getActivePlan();
    if (!plan) return { plan: null, today: null, done: [] };
    return { plan, today: plan.completed_at ? null : getToday(plan), done: doneDates(plan.id) };
  });
}

export type { PageRange };
