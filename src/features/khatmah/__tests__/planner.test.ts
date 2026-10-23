import { endDateFor, pace, pagesPerDay, progressAfterVisit, streak, todayRange, type PlanShape } from '../planner';

const plan = (over: Partial<PlanShape> = {}): PlanShape => ({
  start_date: '2026-10-01',
  end_date: endDateFor('2026-10-01', 30),
  start_page: 1,
  end_page: 604,
  current_page: 1,
  ...over,
});

describe('planner', () => {
  it('computes the end date and pages per day', () => {
    expect(endDateFor('2026-10-01', 30)).toBe('2026-10-30');
    expect(endDateFor('2026-12-25', 10)).toBe('2027-01-03');
    expect(pagesPerDay(604, 30)).toBe(21);
  });

  it('gives the first day its share', () => {
    expect(todayRange(plan(), '2026-10-01')).toEqual({ from: 1, to: 21 });
  });

  it('spreads missed pages over the remaining days', () => {
    // Nothing read for 10 days: 604 pages over the last 20 days.
    expect(todayRange(plan(), '2026-10-11')).toEqual({ from: 1, to: 31 });
  });

  it('puts everything left on the last day and after the end date', () => {
    expect(todayRange(plan({ current_page: 590 }), '2026-10-30')).toEqual({ from: 590, to: 604 });
    expect(todayRange(plan({ current_page: 590 }), '2026-11-05')).toEqual({ from: 590, to: 604 });
  });

  it('returns null once finished', () => {
    expect(todayRange(plan({ current_page: 605 }), '2026-10-20')).toBeNull();
  });

  it('measures pace against an even schedule', () => {
    expect(pace(plan(), '2026-10-01')).toBe(0);
    expect(pace(plan({ current_page: 41 }), '2026-10-02')).toBe(20); // 40 read, 20 expected
    expect(pace(plan({ current_page: 11 }), '2026-10-03')).toBe(-30); // 10 read, 40 expected
  });

  it('counts turning from the next unread page to the one after', () => {
    expect(progressAfterVisit(plan({ current_page: 10 }), 11, 10)).toBe(11);
    expect(progressAfterVisit(plan({ current_page: 10 }), 12, 10)).toBeNull(); // skipped a page
    expect(progressAfterVisit(plan({ current_page: 10 }), 11, 9)).toBeNull(); // not from the next unread page
    expect(progressAfterVisit(plan({ current_page: 10 }), 10, null)).toBeNull(); // just opened
  });

  it('finishes the plan on its last page', () => {
    // Arriving at the last page in order reads it too: there is no page after it.
    expect(progressAfterVisit(plan({ current_page: 603 }), 604, 603)).toBe(605);
    // Settling on the last page when it is the next unread page, even right after opening.
    expect(progressAfterVisit(plan({ current_page: 604 }), 604, null)).toBe(605);
    expect(progressAfterVisit(plan({ current_page: 604 }), 604, 603)).toBe(605);
    // A plan ending earlier finishes on its own last page.
    expect(progressAfterVisit(plan({ end_page: 20, current_page: 19 }), 20, 19)).toBe(21);
    // Jumping to the last page does not finish the plan.
    expect(progressAfterVisit(plan({ current_page: 500 }), 604, null)).toBeNull();
    expect(progressAfterVisit(plan({ current_page: 605 }), 604, 603)).toBeNull();
  });

  it('counts a streak ending today or yesterday', () => {
    expect(streak(['2026-10-03', '2026-10-04', '2026-10-05'], '2026-10-05')).toBe(3);
    expect(streak(['2026-10-03', '2026-10-04'], '2026-10-05')).toBe(2);
    expect(streak(['2026-10-01', '2026-10-03'], '2026-10-05')).toBe(0);
  });
});
