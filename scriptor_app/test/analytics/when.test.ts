import { WritingSession } from '../../src/domain/analytics/progress';
import { whenView } from '../../src/domain/analytics/when';

const at = (y: number, m: number, d: number, h: number, mi = 0) => new Date(y, m, d, h, mi).getTime();
const sess = (startedAt: number, netWords: number, minutes = 30) =>
  new WritingSession({ id: `${startedAt}`, startedAt, lastActiveAt: startedAt + minutes * 60000, netWords });
const now = at(2026, 5, 10, 12); // Wed 10 Jun 2026

describe('whenView', () => {
  it('is empty with no sessions', () => {
    const v = whenView([], now);
    expect(v.sessions).toBe(0);
    expect(v.max).toBe(0);
    expect(v.lines).toEqual([]);
    expect(v.recent).toEqual([]);
    expect(v.grid.map((r) => r.band)).toEqual(['morning', 'afternoon', 'evening', 'night']);
    expect(v.grid[0].cells).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it('puts sessions in weekday and band by start time', () => {
    const v = whenView(
      [
        sess(at(2026, 5, 8, 9), 100), // Mon morning
        sess(at(2026, 5, 8, 12), 20), // Mon afternoon
        sess(at(2026, 5, 8, 17), 30), // Mon evening
        sess(at(2026, 5, 8, 23, 30), 40), // Mon night
        sess(at(2026, 5, 9, 3), 50), // Tue night
        sess(at(2026, 5, 9, 4, 59), 5), // Tue night
        sess(at(2026, 5, 9, 5), 7), // Tue morning
      ],
      now,
    );
    expect(v.grid[0].cells[0]).toBe(100);
    expect(v.grid[1].cells[0]).toBe(20);
    expect(v.grid[2].cells[0]).toBe(30);
    expect(v.grid[3].cells[0]).toBe(40);
    expect(v.grid[3].cells[1]).toBe(55);
    expect(v.grid[0].cells[1]).toBe(7);
    expect(v.max).toBe(100);
  });

  it('never goes below zero and excludes old sessions', () => {
    const v = whenView([sess(at(2026, 5, 8, 9), -40), sess(at(2026, 0, 5, 9), 900)], now);
    expect(v.sessions).toBe(1);
    expect(v.max).toBe(0);
    expect(whenView([sess(at(2026, 0, 5, 9), 900)], now, { days: 200 }).sessions).toBe(1);
  });

  it('finds the best day and band and states facts', () => {
    const v = whenView(
      [sess(at(2026, 5, 6, 9), 300, 80), sess(at(2026, 5, 6, 10), 100), sess(at(2026, 5, 7, 20), 200)],
      now,
    ); // Sat 6 Jun morning x2, Sun evening
    expect(v.lines).toEqual([
      'You write most on Saturday mornings.',
      'Your longest session in the last 90 days: 1 h 20 min on 6 Jun.',
      'Most of your words come in the morning.',
    ]);
  });

  it('counts only the morning band', () => {
    const v = whenView([sess(at(2026, 5, 8, 1), 100), sess(at(2026, 5, 8, 9), 20)], now);
    expect(v.lines.some((l) => l.includes('morning.'))).toBe(false);
    expect(whenView([sess(at(2026, 5, 8, 1), 20), sess(at(2026, 5, 8, 9), 20)], now).lines).toContain('Half your words come in the morning.');
  });

  it('keeps sessions without a start time', () => {
    const v = whenView([sess(0, -5, 2), sess(at(2026, 5, 8, 9), 1200)], now);
    expect(v.recent[1]).toMatchObject({ day: '—', when: '', wordsText: '−5 · revising', minutesText: '2 min' });
    expect(v.recent[0]).toMatchObject({ wordsText: '+1,200', minutesText: '30 min' });
  });

  it('lists the last 12 sessions, newest first, even outside the range', () => {
    const list = Array.from({ length: 15 }, (_, i) => sess(at(2025, 0, 1 + i, 9, 10), i + 1));
    const v = whenView(list, now);
    expect(v.sessions).toBe(0);
    expect(v.recent).toHaveLength(12);
    expect(v.recent[0].words).toBe(15);
    expect(v.recent[0].when).toBe('9:10 AM');
    expect(v.recent[11].words).toBe(4);
  });
});
