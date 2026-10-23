/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories and isolateModules need require() */
/**
 * Khatmah storage and reader tracking against a real (in-memory) SQLite.
 */
jest.mock('expo-sqlite', () => require('@/db/testing/nodeSqlite').expoSqliteMock);
jest.mock('expo-sqlite/kv-store', () => require('@/db/testing/nodeSqlite').kvStoreMock);
jest.mock('../reminders', () => ({ setDailyReminder: jest.fn(async () => true) }));

type Modules = {
  khatmah: typeof import('../khatmah');
  progress: typeof import('@/features/reading/progress');
};

/** Fresh modules (and so a fresh user DB) for every test. */
function load(): Modules {
  let modules!: Modules;
  jest.isolateModules(() => {
    modules = {
      khatmah: require('../khatmah'),
      progress: require('@/features/reading/progress'),
    };
  });
  modules.khatmah.startKhatmahTracking();
  return modules;
}

/** Simulates the reader settling on each page in turn. */
function read(progress: Modules['progress'], pages: number[], from: number | null = null) {
  let previous = from;
  for (const page of pages) {
    progress.recordPageVisit(page, null, previous);
    previous = page;
  }
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 9, 10, 9, 0) });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('khatmah', () => {
  it('completes the plan when the last page is read in order', async () => {
    const { khatmah, progress } = load();
    await khatmah.createPlan({ days: 1, startPage: 600, reminderTime: null });

    read(progress, [600, 601, 602, 603, 604]);

    const plan = khatmah.getActivePlan()!;
    expect(plan.current_page).toBe(605);
    expect(plan.completed_at).not.toBeNull();
    expect(khatmah.doneDates(plan.id)).toEqual(['2026-10-10']);
  });

  it('completes the plan when the reader settles on its last unread page', async () => {
    const { khatmah, progress } = load();
    await khatmah.createPlan({ days: 3, startPage: 604, reminderTime: null });

    read(progress, [604]); // opened straight on the last page

    expect(khatmah.getActivePlan()!.completed_at).not.toBeNull();
  });

  it('marks today done once reading passes the end of the portion', async () => {
    const { khatmah, progress } = load();
    // 5 pages over 5 days: one page a day.
    await khatmah.createPlan({ days: 5, startPage: 600, reminderTime: null });
    const plan = khatmah.getActivePlan()!;
    expect(khatmah.getToday(plan)).toMatchObject({ from_page: 600, to_page: 600, done_at: null });

    read(progress, [600, 601]);

    expect(khatmah.getActivePlan()!.current_page).toBe(601);
    expect(khatmah.getToday(plan)!.done_at).not.toBeNull();
    expect(khatmah.getActivePlan()!.completed_at).toBeNull();
  });

  it('ignores jumps', async () => {
    const { khatmah, progress } = load();
    await khatmah.createPlan({ days: 30, startPage: 1, reminderTime: null });

    read(progress, [1, 3]); // skipped page 2
    read(progress, [604]); // jumped to the end

    const plan = khatmah.getActivePlan()!;
    expect(plan.current_page).toBe(1);
    expect(plan.completed_at).toBeNull();
  });

  it('archives the previous plan when a new one starts', async () => {
    const { khatmah } = load();
    await khatmah.createPlan({ days: 30, startPage: 1, reminderTime: null });
    const first = khatmah.getActivePlan()!;
    await khatmah.createPlan({ days: 10, startPage: 300, reminderTime: null });

    const active = khatmah.getActivePlan()!;
    expect(active.id).not.toBe(first.id);
    expect(active.start_page).toBe(300);
  });
});
