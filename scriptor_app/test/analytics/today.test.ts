import { computeJournal } from '../../src/domain/desk/dayBook';
import { todayView } from '../../src/domain/analytics/today';

const now = new Date(2026, 5, 10, 12).getTime(); // Wednesday 10 June 2026
const s = (day: string, netWords: number) => ({ day, netWords, added: Math.max(0, netWords) });
const view = (sessions: ReturnType<typeof s>[], totalWords: number, targetWords: number | null, at = now) =>
  todayView({
    journal: computeJournal({ sessions, totalWords, targetWords, chapters: { total: 0, completed: 0 }, now: at }),
    totalWords,
    targetWords,
    dailyGoal: 500,
    weeklyGoal: null,
    now: at,
  });

describe('todayView', () => {
  it('is all zeros with no sessions', () => {
    const v = view([], 0, 80000);
    expect(v.today).toBe(0);
    expect(v.run).toBe(0);
    expect(v.finish).toBeNull();
    expect(v.week.total).toBe(0);
    expect(v.week.bars.map((b) => b.initial).join('')).toBe('MTWTFSS');
    expect(v.week.bars[0].day).toBe('2026-06-08');
    expect(v.road.nextAt).toBe(1000);
  });

  it('reads a week with writing on three days', () => {
    const v = view([s('2026-06-08', 300), s('2026-06-09', 200), s('2026-06-10', 100), s('2026-06-10', 50)], 650, 80000);
    expect(v.today).toBe(150);
    expect(v.week.total).toBe(650);
    expect(v.week.bars.map((b) => b.net)).toEqual([300, 200, 150, 0, 0, 0, 0]);
    expect(v.week.bars[2].today).toBe(true);
    expect(v.week.bars[3].ahead).toBe(true);
    expect(v.run).toBe(3);
    expect(v.dailyGoal).toBe(500);
    expect(v.week.goal).toBeNull();
    expect(v.finish).toMatch(/^At this pace: done by \d+ \w+( \d{4})?$/);
  });

  it('has no finish once the target is reached, and a full road', () => {
    const v = view([s('2026-06-10', 100)], 90000, 80000);
    expect(v.finish).toBeNull();
    expect(v.road.fraction).toBe(1);
    expect(v.road.nextLabel).toBeNull();
  });

  it('takes the next milestone from the one road ladder, tick and card agreeing', () => {
    const v = view([], 1576, 80000);
    expect(v.nextMilestone).toEqual({ label: 'A short story’s length', toGo: '5,924 to go' });
    expect(v.road.nextLabel).toBe('short story');
    expect(v.road.nextAt).toBe(7500);
    expect(v.road.tick).toBeCloseTo(Math.log(75) / Math.log(800), 6);
    expect(v.road.tick).toBeGreaterThan(v.road.fraction);
  });

  it('gives the real percent besides the log fill, and names the end of the road', () => {
    const v = view([], 5000, 80000);
    expect(v.road.percent).toBe(6);
    expect(v.road.hasTarget).toBe(true);
    expect(v.road.fraction).toBeGreaterThan(0.4);
    const far = view([], 70000, 80000);
    expect(far.road.nextLabel).toBe('target');
    expect(far.targetReached).toBe(false);
    expect(view([], 90000, 80000)).toMatchObject({ targetReached: true, road: { percent: 100, tick: null }, nextMilestone: null });
  });

  it('says so when there is no target', () => {
    const v = view([], 100, null);
    expect(v.road.hasTarget).toBe(false);
    expect(v.road.target).toBe(80000);
    expect(v.targetReached).toBe(false);
    expect(view([], 50000, null).road.nextLabel).toBe('novel');
  });

  it('keeps a day of cutting out of the bars and the week', () => {
    const v = view([s('2026-06-08', 300), s('2026-06-10', -200)], 100, 80000);
    expect(v.today).toBe(-200);
    expect(v.week.bars[2].net).toBe(0);
    expect(v.week.total).toBe(300);
  });

  it('starts the week on the Monday before a Sunday, and reads pace and quiet', () => {
    const sunday = new Date(2026, 5, 14, 12).getTime();
    const v = view([s('2026-06-14', 90)], 90, 80000, sunday);
    expect(v.week.bars[0].day).toBe('2026-06-08');
    expect(v.week.bars[6]).toMatchObject({ today: true, ahead: false, net: 90 });
    expect(v.pace).toBe(3);
    expect(v.quiet).toBe(false);
    expect(view([s('2026-01-01', 90)], 90, 80000).quiet).toBe(true);
    expect(view([], 0, null).pace).toBeNull();
  });

  it('writes the finish day without a year in this year, with one in another', () => {
    // 30 words over 30 days = pace 1 a day; 100 to go.
    const near = view([s('2026-06-10', 30)], 900, 1000);
    expect(near.finish).toBe('At this pace: done by 18 September');
    const far = view([s('2026-06-10', 1)], 0, 1000);
    expect(far.finish).toBe('At this pace: done by 6 March 2029');
  });
});
