// THE "TODAY" VIEW of the analytics page: the day's words against the goal, the run, this week's seven bars, the road to
// the draft, when the draft is done at this pace, and the next milestone. Pure TypeScript over the journal; nothing stored.

import { type Journal, addDays, parseDay, weekInitials, weekStart } from '../desk/dayBook';
import { grouped } from '../desk/format';
import { milestonesFor, roadPosition, whereOnRoad } from './milestones';

export type WeekBar = { day: string; initial: string; net: number; today: boolean; ahead: boolean };
export type TodayView = {
  today: number;
  dailyGoal: number | null;
  run: number;
  best: number;
  week: { total: number; goal: number | null; bars: WeekBar[] };
  road: {
    words: number;
    target: number;
    /** The log-scale fill, 0..1. */
    fraction: number;
    /** The real share of the target, 0..100. */
    percent: number;
    /** False when the writer set no target (the road then ends at 80,000). */
    hasTarget: boolean;
    /** The next length's short name for the tick: "short story", "novella", "novel" or "target". */
    nextLabel: string | null;
    nextAt: number | null;
    /** The next length's place on the same log scale as `fraction`, 0..1; null when none is left. */
    tick: number | null;
  };
  finish: string | null;
  /** The next length on the road: "A short story’s length", "6,424 to go". */
  nextMilestone: { label: string; toGo: string | null } | null;
  /** Net words a day over the last 30 days; null when none. */
  pace: number | null;
  targetReached: boolean;
  /** No words logged in the last 30 days. */
  quiet: boolean;
};

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const shortNames: Readonly<Record<number, string>> = { 1000: 'first thousand', 7500: 'short story', 17500: 'novelette', 40000: 'novella' };

/** "At this pace: done by 14 June", with the year when it is not the year of [today]. */
function finishLine(finishDay: string, today: string): string {
  const d = parseDay(finishDay);
  const year = d.getFullYear() === parseDay(today).getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `At this pace: done by ${d.getDate()} ${months[d.getMonth()]}${year}`;
}

/** A goal of 0 or less is no goal. */
const goalOf = (g: number | null) => (g !== null && g > 0 ? g : null);

export function todayView(input: {
  journal: Journal;
  totalWords: number;
  targetWords: number | null;
  dailyGoal: number | null;
  weeklyGoal: number | null;
  now: number;
}): TodayView {
  const { journal, totalWords } = input;
  const today = journal.today;
  const first = weekStart(today);
  const bars: WeekBar[] = weekInitials.map((initial, i) => {
    const day = addDays(first, i);
    const ahead = day > today;
    return { day, initial, net: ahead ? 0 : Math.max(0, journal.days.get(day)?.net ?? 0), today: day === today, ahead };
  });
  const road = milestonesFor(input.targetWords);
  const next = whereOnRoad(totalWords, road).next;
  const end = road[road.length - 1].words;
  const hasTarget = input.targetWords !== null && input.targetWords > 0;
  return {
    today: journal.days.get(today)?.net ?? 0,
    dailyGoal: goalOf(input.dailyGoal),
    run: journal.currentRun,
    best: journal.bestRun,
    week: { total: bars.reduce((n, b) => n + b.net, 0), goal: goalOf(input.weeklyGoal), bars },
    road: {
      words: totalWords,
      target: end,
      fraction: roadPosition(totalWords, end),
      percent: Math.min(100, Math.max(0, Math.round((totalWords / end) * 100))),
      hasTarget,
      nextLabel: next === null ? null : next.words === end ? (hasTarget ? 'target' : 'novel') : (shortNames[next.words] ?? next.short),
      nextAt: next?.words ?? null,
      tick: next === null ? null : roadPosition(next.words, end),
    },
    finish: journal.finishDay === null ? null : finishLine(journal.finishDay, today),
    nextMilestone:
      next === null ? null : { label: next.name[0].toUpperCase() + next.name.slice(1), toGo: `${grouped(next.words - totalWords)} to go` },
    pace: journal.pacePerDay === null ? null : Math.round(journal.pacePerDay),
    targetReached: hasTarget && totalWords >= end,
    quiet: journal.pacePerDay === null,
  };
}
