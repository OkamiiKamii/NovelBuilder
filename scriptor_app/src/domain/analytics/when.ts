import { clockTime, sessionMinutes, type WritingSession } from './progress';
import { duration, signed } from './screens/progressPage';

export type WhenBand = 'morning' | 'afternoon' | 'evening' | 'night';
export type WhenView = {
  sessions: number;
  grid: { band: WhenBand; label: string; cells: number[] }[];
  max: number;
  lines: string[];
  recent: { day: string; words: number; minutes: number; when: string; wordsText: string; minutesText: string }[];
};

const bands: { band: WhenBand; label: string }[] = [
  { band: 'morning', label: 'Morning' },
  { band: 'afternoon', label: 'Afternoon' },
  { band: 'evening', label: 'Evening' },
  { band: 'night', label: 'Night' },
];
export const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const bandIndex = (h: number) => (h >= 5 && h < 12 ? 0 : h >= 12 && h < 17 ? 1 : h >= 17 && h < 22 ? 2 : 3);
const dayIndex = (d: Date) => (d.getDay() + 6) % 7;
const shortDate = (d: Date) => `${d.getDate()} ${months[d.getMonth()]}`;

export function whenView(sessions: readonly WritingSession[], now: number, range: { days: number } = { days: 90 }): WhenView {
  const since = now - range.days * 86400000;
  const counted = sessions.filter((s) => s.startedAt > 0 && s.startedAt >= since);
  const cells = bands.map(() => dayNames.map(() => 0));
  let positive = 0;
  let morning = 0;
  let longest: WritingSession | null = null;
  for (const s of counted) {
    const d = new Date(s.startedAt);
    const words = Math.max(0, s.netWords);
    cells[bandIndex(d.getHours())][dayIndex(d)] += words;
    positive += words;
    if (bandIndex(d.getHours()) === 0) morning += words;
    if (!longest || sessionMinutes(s) > sessionMinutes(longest)) longest = s;
  }
  const max = Math.max(0, ...cells.flat());

  const lines: string[] = [];
  if (max > 0) {
    const r = cells.findIndex((row) => row.includes(max));
    lines.push(`You write most on ${dayNames[cells[r].indexOf(max)]} ${bands[r].band}s.`);
  }
  if (longest) {
    lines.push(
      `Your longest session in the last ${range.days} days: ${duration(sessionMinutes(longest))} on ${shortDate(new Date(longest.startedAt))}.`,
    );
  }
  if (positive > 0 && morning * 2 >= positive) {
    lines.push(morning * 2 === positive ? 'Half your words come in the morning.' : 'Most of your words come in the morning.');
  }

  const recent = [...sessions]
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.s.startedAt - a.s.startedAt || a.i - b.i)
    .slice(0, 12)
    .map(({ s }) => {
      const has = s.startedAt > 0;
      const d = new Date(s.startedAt);
      const minutes = sessionMinutes(s);
      return {
        day: has ? `${dayNames[dayIndex(d)].slice(0, 3)} ${shortDate(d)}` : '—',
        words: s.netWords,
        minutes,
        when: has ? clockTime(s.startedAt) : '',
        wordsText: `${s.netWords > 0 ? '+' : ''}${signed(s.netWords)}${s.netWords <= 0 ? ' · revising' : ''}`,
        minutesText: duration(minutes),
      };
    });

  return {
    sessions: counted.length,
    grid: bands.map((b, i) => ({ ...b, cells: cells[i] })),
    max,
    lines,
    recent,
  };
}
