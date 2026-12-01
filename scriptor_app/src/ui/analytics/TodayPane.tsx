// TODAY (the first of Analytics' three views): today's words against the daily goal, the run of days, this week, the road
// to the draft, the seven days as bars, the next milestone, and two doors to Goals and the year. Everything the old
// Progress screen showed still sits below, under "All your progress", until Goals and Numbers take it over.
// What it says is src/domain/analytics/today.ts.

import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { type TodayView, todayView, type WeekBar } from '../../domain/analytics/today';
import { parseDay } from '../../domain/desk/dayBook';
import { Icon, type IconName, Panel } from '../kit';
import { colors, fonts, radius, space } from '../theme';
import { type ProgressSection, ProgressPane, useProgressData } from './ProgressPane';

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const n = (v: number) => v.toLocaleString('en-US');
const RING = 116;
const R = 46;
const CIRC = 2 * Math.PI * R;
const BAR_ROOM = 57;

const Ring = memo(function Ring({ v }: { v: TodayView }) {
  const fill = v.dailyGoal === null ? 0 : Math.max(0, Math.min(1, v.today / v.dailyGoal));
  return (
    <View style={styles.ring} importantForAccessibility="no-hide-descendants">
      <Svg width={RING} height={RING} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke={colors.border} strokeWidth={10} />
        {fill > 0 && (
          <Circle cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke={colors.gold} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${CIRC * fill} ${CIRC}`} />
        )}
      </Svg>
      <View style={styles.ringWords}>
        <Text style={styles.ringNumber}>{n(v.today)}</Text>
        <Text style={styles.small}>{v.dailyGoal === null ? 'words today' : `of ${n(v.dailyGoal)} words`}</Text>
      </View>
    </View>
  );
});

function Hero({ v, onSetGoal }: { v: TodayView; onSetGoal: () => void }) {
  const said = v.dailyGoal === null ? `Today: ${n(v.today)} words. No daily goal set.` : `Today: ${n(v.today)} of ${n(v.dailyGoal)} words`;
  const weekPct = v.week.goal === null ? 0 : Math.max(0, Math.min(1, v.week.total / v.week.goal));
  return (
    <Panel style={styles.hero}>
      <Pressable
        accessibilityRole={v.dailyGoal === null ? 'button' : 'image'}
        accessibilityLabel={said}
        accessibilityHint={v.dailyGoal === null ? 'Opens Goals & deadlines' : undefined}
        disabled={v.dailyGoal !== null}
        onPress={onSetGoal}
        style={styles.ringTouch}
      >
        <Ring v={v} />
      </Pressable>
      <View style={styles.heroSide}>
        <View accessible accessibilityLabel={`${v.run} ${v.run === 1 ? 'day' : 'days'} in a row. Best: ${v.best}`}>
          <Text style={styles.line}>
            <Text style={styles.mono20}>{v.run}</Text> {v.run === 1 ? 'day' : 'days'} in a row
          </Text>
          <Text style={styles.small}>Best: {v.best} {v.best === 1 ? 'day' : 'days'}</Text>
        </View>
        <View style={styles.rule} />
        <View
          accessible
          accessibilityLabel={v.week.goal === null ? `This week: ${n(v.week.total)} words` : `This week: ${n(v.week.total)} of ${n(v.week.goal)} words`}
          style={styles.gapXs}
        >
          <Text style={styles.small}>This week</Text>
          <Text style={styles.week}>
            <Text style={styles.mono}>{n(v.week.total)}</Text>
            {v.week.goal !== null && <Text style={styles.muted}> of {n(v.week.goal)}</Text>}
          </Text>
          {v.week.goal !== null && (
            <View style={styles.track6}>
              <View style={{ width: `${weekPct * 100}%`, height: 6, backgroundColor: colors.gold }} />
            </View>
          )}
        </View>
      </View>
    </Panel>
  );
}

function Road({ v }: { v: TodayView }) {
  const r = v.road;
  const tick = r.tick === null ? null : Math.max(0, Math.min(1, r.tick));
  const pace = v.quiet
    ? 'No words logged in the last 30 days'
    : v.pace === null
      ? null
      : r.hasTarget
        ? `About ${n(v.pace)} words a day`
        : `About ${n(v.pace)} words a day, over the last 30 days`;
  const said = r.hasTarget ? `Road to the draft: ${n(r.words)} of ${n(r.target)} words, ${r.percent} percent` : `Road to the draft: ${n(r.words)} words so far`;
  const closing = v.targetReached ? 'Target reached' : v.finish === null ? null : `${v.finish}.`;
  return (
    <Panel style={styles.card}>
      <View accessible accessibilityLabel={said}>
        <View style={styles.spread}>
          <Text style={styles.small}>Road to the draft</Text>
          <Text style={styles.week}>
            <Text style={styles.mono}>{n(r.words)}</Text>
            {r.hasTarget ? (
              <>
                <Text style={styles.muted}> of {n(r.target)} · </Text>
                <Text style={[styles.mono, { color: colors.gold }]}>{r.percent}%</Text>
              </>
            ) : (
              <Text style={styles.muted}> words so far</Text>
            )}
          </Text>
        </View>
        <View style={styles.road}>
          <View style={{ width: `${Math.max(0, Math.min(1, r.fraction)) * 100}%`, height: 10, borderRadius: 5, backgroundColor: colors.gold }} />
          {tick !== null && <View style={[styles.tick, { left: `${tick * 100}%` }]} />}
        </View>
        {tick !== null && r.nextLabel !== null && (
          <View style={styles.tickRow}>
            <Text style={[styles.tickLabel, { left: `${Math.max(12, Math.min(88, tick * 100))}%` }]} numberOfLines={1}>
              {r.nextLabel}
            </Text>
          </View>
        )}
      </View>
      {closing !== null && <Text style={styles.finish}>{closing}</Text>}
      {pace !== null && <Text style={styles.small}>{pace}</Text>}
    </Panel>
  );
}

const Bars = memo(function Bars({ v }: { v: TodayView }) {
  const goal = v.dailyGoal;
  const most = Math.max(1, goal ?? 0, ...v.week.bars.map((b) => b.net));
  const bar = (b: WeekBar) => {
    const h = Math.max(3, Math.round((b.net / most) * BAR_ROOM));
    return b.ahead ? (
      <View style={[styles.bar, { height: 3, backgroundColor: colors.border, borderRadius: 2 }]} />
    ) : b.today ? (
      <View style={[styles.bar, { height: h, borderWidth: 2, borderColor: colors.gold }]} />
    ) : (
      <View style={[styles.bar, { height: b.net === 0 ? 3 : h, backgroundColor: b.net === 0 ? colors.border : colors.gold }]} />
    );
  };
  const said = v.week.bars.filter((b) => !b.ahead).map((b) => `${dayNames[parseDay(b.day).getDay()]} ${b.net} words`).join(', ');
  return (
    <Panel style={styles.card}>
      <Text style={styles.caps} accessibilityRole="header">
        This week
      </Text>
      <View style={styles.bars} accessible accessibilityLabel={`This week, words by day: ${said}`}>
        {goal !== null && <View pointerEvents="none" style={[styles.goalLine, { bottom: 21 + (goal / most) * BAR_ROOM }]} />}
        {v.week.bars.map((b) => (
          <View key={b.day} style={styles.barCol}>
            <Text style={styles.barValue}>{b.net > 0 ? n(b.net) : ''}</Text>
            {bar(b)}
            <Text style={[styles.barLabel, b.today && { color: colors.gold, fontWeight: '700' }]}>{b.initial}</Text>
          </View>
        ))}
      </View>
      {goal !== null && <Text style={styles.small}>Dashed line: your {n(goal)} a day.</Text>}
    </Panel>
  );
});

function Door({ icon, title, line, onPress }: { icon: IconName; title: string; line: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      onPress={onPress}
      style={({ pressed }) => [styles.door, pressed && { backgroundColor: colors.elevated }]}
    >
      <View style={styles.doorTop}>
        <Icon name={icon} size={20} />
        <Text style={styles.doorTitle} numberOfLines={2}>
          {title}
        </Text>
        <Icon name="chevron-right" size={18} color={colors.muted} />
      </View>
      <Text style={styles.small}>{line}</Text>
    </Pressable>
  );
}

export function TodayPane({ scrollTo, onGoals }: { scrollTo: (y: number) => void; onGoals: () => void }) {
  const progress = useProgressData();
  const { data, now } = progress;
  const v = useMemo(
    () => (data === null ? null : todayView({ journal: data.journal, totalWords: data.report.totalWords, targetWords: data.report.targetWords, dailyGoal: data.word.daily, weeklyGoal: data.word.weekly, now })),
    [data, now],
  );
  const [fold, setFold] = useState(false);
  // Where things sit: this pane in the page's scroll, the fold in the pane, the pane in the fold, a section in the pane.
  const at = useRef({ root: 0, fold: 0, body: 0, sections: {} as Partial<Record<ProgressSection, number>> });
  const want = useRef<ProgressSection | null>(null);
  const jump = useCallback(
    (s: ProgressSection) => {
      const y = at.current.sections[s];
      if (y !== undefined) {
        want.current = null;
        scrollTo(at.current.root + at.current.fold + at.current.body + y - space.sm);
      }
    },
    [scrollTo],
  );
  const onSection = useCallback(
    (s: ProgressSection, y: number) => {
      at.current.sections[s] = y;
      if (want.current === s) requestAnimationFrame(() => jump(s));
    },
    [jump],
  );
  const go = (s: ProgressSection) => {
    want.current = s;
    if (fold) jump(s);
    else setFold(true);
  };
  if (v === null || data === null) return null;
  const deadlines = data.report.deadlines.length;
  const goalsLine = `${v.dailyGoal === null ? 'No daily goal' : `${n(v.dailyGoal)} a day`} · ${deadlines === 0 ? 'no deadlines' : deadlines === 1 ? '1 deadline' : `${deadlines} deadlines`}`;
  return (
    <View style={styles.gap} onLayout={(e) => (at.current.root = e.nativeEvent.layout.y)}>
      <Hero v={v} onSetGoal={onGoals} />
      <Road v={v} />
      <Bars v={v} />
      {v.nextMilestone !== null && (
        <Panel style={styles.milestone}>
          <View style={styles.seal} importantForAccessibility="no-hide-descendants">
            <Icon name="trophy-outline" size={24} color={colors.muted} />
          </View>
          <View accessible accessibilityLabel={`Next milestone: ${v.nextMilestone.label}${v.nextMilestone.toGo ? `, ${v.nextMilestone.toGo}` : ''}`} style={styles.flex}>
            <Text style={styles.caps}>Next milestone</Text>
            <Text style={styles.line}>{v.nextMilestone.label}</Text>
            {v.nextMilestone.toGo !== null && <Text style={styles.small}>{v.nextMilestone.toGo}</Text>}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="See all milestones" onPress={() => go('milestones')} style={styles.more}>
            <Text style={styles.moreText}>See all milestones</Text>
            <Icon name="chevron-right" size={16} />
          </Pressable>
        </Panel>
      )}
      <View style={styles.doors}>
        <Door icon="bullseye-arrow" title="Goals & deadlines" line={goalsLine} onPress={onGoals} />
        <Door icon="calendar-month-outline" title="A year of writing" line="Every day you wrote" onPress={() => go('year')} />
      </View>
      <View onLayout={(e) => (at.current.fold = e.nativeEvent.layout.y)} style={styles.gap}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: fold }}
          onPress={() => {
            at.current.sections = {};
            want.current = null;
            setFold(!fold);
          }}
          style={styles.foldHead}
        >
          <Text style={styles.foldText}>All your progress</Text>
          <Icon name={fold ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
        </Pressable>
        {fold && (
          <View onLayout={(e) => (at.current.body = e.nativeEvent.layout.y)}>
            <ProgressPane progress={progress} at={onSection} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.md },
  gapXs: { gap: 4 },
  spread: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.sm },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  ringTouch: { minHeight: 48 },
  ring: { width: RING, height: RING },
  ringWords: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringNumber: { fontFamily: fonts.numbers, fontSize: 28, fontWeight: '600', color: colors.text },
  heroSide: { flex: 1, gap: 10 },
  rule: { height: 1, backgroundColor: colors.border },
  line: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '600', color: colors.text },
  mono20: { fontFamily: fonts.numbers, fontSize: 20, color: colors.gold },
  mono: { fontFamily: fonts.numbers, fontWeight: '600', color: colors.text },
  week: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  muted: { color: colors.muted },
  small: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  track6: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.border },
  card: { gap: space.sm, paddingVertical: 14 },
  road: { height: 10, borderRadius: 5, marginTop: space.sm, backgroundColor: colors.border },
  tick: { position: 'absolute', top: -3, width: 2, height: 16, marginLeft: -1, backgroundColor: colors.text, opacity: 0.55 },
  tickRow: { height: 18 },
  tickLabel: { position: 'absolute', top: 4, width: 104, marginLeft: -52, textAlign: 'center', fontFamily: fonts.ui, fontSize: 12, color: colors.muted },
  finish: { fontFamily: fonts.bookItalic, fontSize: 13, lineHeight: 20, color: colors.muted },
  caps: { fontFamily: fonts.ui, fontSize: 12, fontWeight: '600', letterSpacing: 1.4, color: colors.muted },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 98, paddingTop: 4 },
  barCol: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  bar: { width: '70%', maxWidth: 26, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barValue: { fontFamily: fonts.numbers, fontSize: 11, color: colors.muted },
  barLabel: { height: 18, fontFamily: fonts.ui, fontSize: 12, color: colors.muted },
  goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.muted, opacity: 0.6 },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  seal: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', minHeight: 48, maxWidth: 110 },
  moreText: { flexShrink: 1, textAlign: 'right', fontFamily: fonts.ui, fontSize: 13, fontWeight: '500', color: colors.gold },
  doors: { flexDirection: 'row', gap: 10 },
  door: {
    flex: 1,
    minHeight: 76,
    padding: 12,
    justifyContent: 'space-between',
    gap: space.sm,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  doorTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  doorTitle: { flex: 1, fontFamily: fonts.ui, fontSize: 15, fontWeight: '500', color: colors.text },
  foldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: space.xs },
  foldText: { fontFamily: fonts.ui, fontSize: 15, color: colors.muted },
});
