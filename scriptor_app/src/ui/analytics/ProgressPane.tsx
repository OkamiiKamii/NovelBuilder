// WRITING PROGRESS (FEATURES.md #329–#336), the long list under Today's "All your progress" fold (Today shows the day,
// the run, the week and the road; Goals & deadlines has its own page, GoalsPage; Numbers will take the rest): the shelf
// of lengths, a year of writing, milestones (the period tiles, weekly trend, chapters by stage and last
// sessions moved to Numbers, AnalyticsPane). It describes; nothing here judges. A port of
// flutter_app/lib/features/progress/{progress_page,journal_view}.dart and widgets/length_shelf.dart; what it says and
// draws is src/domain/analytics/screens/progressPage.ts.
//
// It sits in the Analytics area's scroll view (no scroll of its own), inside TodayPane, which makes its data
// (useProgressData) and learns where the year and milestones boxes sit so links can scroll to them.

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { computeJournal, type Journal, writingSessionOf } from '../../domain/desk/dayBook';
import { computeProgress, Goal, WritingSession } from '../../domain/analytics/progress';
import {
  describeDay,
  lengthSentence,
  progressWords,
  sealOf,
  shelfSpines,
  yearDayAt,
  yearGrid,
  yearLabel,
  yearStep,
  yearTable,
} from '../../domain/analytics/screens/progressPage';
import { wordGoalsOf } from '../../domain/goals/wordGoals';
import { Novel } from '../../domain/records/novel';
import { StoryNode } from '../../domain/records/storyNode';
import { Icon, type IconName, Muted, Panel } from '../kit';
import { useCast } from '../organize/useCast';
import { colors, fonts, space } from '../theme';

/** Shades of the year: the empty ground, then toward the accent. */
const shades = ['#1C202D', '#5B5236', '#8F7837', '#C39A39', colors.gold];

export function Box({ title, right, children, at }: { title: string; right?: string | null; children: React.ReactNode; at?: (y: number) => void }) {
  const box = (
    <Panel style={styles.box}>
      <View style={styles.boxHead}>
        <Text style={styles.boxTitle} accessibilityRole="header">
          {title}
        </Text>
        {right ? <Muted>{right}</Muted> : null}
      </View>
      {children}
    </Panel>
  );
  // `at` tells where the box sits (for "See all milestones" and the like to scroll to).
  return at ? <View onLayout={(e) => at(e.nativeEvent.layout.y)}>{box}</View> : box;
}

/** A share of a whole as a filled track (0 to 1). */
export function Gauge({ value, height = 8 }: { value: number; height?: number }) {
  const v = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  return (
    <View style={[styles.gauge, { height }]}>
      <View style={{ width: `${v * 100}%`, height, backgroundColor: colors.gold }} />
    </View>
  );
}

/** "Show as table", folded away under a chart. */
function TableFold({ columns, rows, label }: { columns: readonly string[]; rows: readonly (readonly (string | number)[])[]; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.fold}>
        <Text style={styles.foldText}>{progressWords.showTable}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
      </Pressable>
      {open && <NumbersTable columns={columns} rows={rows} label={label} />}
    </View>
  );
}

function NumbersTable({ columns, rows, label }: { columns: readonly string[]; rows: readonly (readonly (string | number)[])[]; label: string }) {
  const cell = (v: string | number) => (typeof v === 'number' ? v.toLocaleString('en-US') : v);
  return (
    <ScrollView horizontal accessibilityLabel={label} showsHorizontalScrollIndicator>
      <View>
        <View style={styles.tableRow}>
          {columns.map((c) => (
            <Text key={c} style={[styles.tableCell, styles.tableHead]}>
              {c}
            </Text>
          ))}
        </View>
        {rows.map((r, i) => (
          <View key={i} style={styles.tableRow}>
            {r.map((v, j) => (
              <Text key={j} style={styles.tableCell}>
                {cell(v)}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Everything the progress screens read, made once for the open novel (Today and the pane below it share it). */
export function useProgressData() {
  const open = useCast();
  const [now] = useState(() => Date.now());
  const cast = open?.cast ?? null; // `open` is a new object every render; its cast is not
  const data = useMemo(() => {
    if (cast === null) return null;
    const s = cast.snapshot;
    const novel = new Novel(s.project);
    const sessions = s.rows('writingSessions').map((r) => new WritingSession(r));
    const goals = s.rows('goals').map((r) => new Goal(r));
    const nodes = s.rows('chapters').map((r) => new StoryNode(r));
    const report = computeProgress({ targetWordCount: novel.targetWordCount, nodes, sessions, goals, now });
    const journal = computeJournal({
      sessions: sessions.map((x) => writingSessionOf(x.raw)),
      totalWords: report.totalWords,
      targetWords: report.targetWords,
      chapters: report.chapters,
      now,
    });
    const word = wordGoalsOf(s.rows('goals'));
    return { novel, sessions, goals, nodes, report, journal, word };
  }, [cast, now]);
  return { open, data, now };
}

export type ProgressData = ReturnType<typeof useProgressData>;
export type ProgressSection = 'year' | 'milestones';

/** `at` is told the y of the year and milestones boxes inside this pane. */
export function ProgressPane({ progress, at }: { progress: ProgressData; at?: (s: ProgressSection, y: number) => void }) {
  const { open, data } = progress;
  const { width: screen } = useWindowDimensions();
  if (open === null || data === null) return null;
  const { report, journal } = data;
  const width = Math.max(260, screen - space.md * 2);

  return (
    <View style={styles.gap}>
      <Box title={progressWords.howLong}>
        <LengthShelf words={report.totalWords} />
      </Box>
      <Box title={progressWords.year} at={at && ((y) => at('year', y))}>
        <YearOfWriting journal={journal} width={width - 2 * space.md - 2} />
      </Box>
      <Box title={progressWords.milestones} at={at && ((y) => at('milestones', y))}>
        <View style={styles.seals}>
          {journal.milestones.map((m) => {
            const s = sealOf(m);
            const icon: IconName = s.icon === 'run' ? 'fire' : s.icon === 'chapters' ? 'bookmark-check' : 'fountain-pen-tip';
            return (
              <View key={`${s.icon}:${s.label}`} style={styles.seal} accessible accessibilityLabel={s.semantics}>
                <View style={[styles.sealRing, s.reached ? styles.sealReached : { borderWidth: s.next ? 2 : 1.25 }]}>
                  <Icon name={icon} size={26} color={s.reached ? colors.onGold : 'rgba(148, 163, 184, 0.6)'} />
                </View>
                <Text style={[styles.sealLabel, s.reached && styles.sealLabelReached]}>{s.label}</Text>
                {s.toGo !== null && <Text style={styles.sealToGo}>{s.toGo}</Text>}
              </View>
            );
          })}
        </View>
      </Box>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------- the shelf

function LengthShelf({ words }: { words: number }) {
  const spines = shelfSpines(words);
  const sentence = lengthSentence(words);
  return (
    <View accessible accessibilityLabel={sentence}>
      <View style={styles.shelf}>
        {spines.map((s) => (
          <View key={s.name} style={styles.spineSlot}>
            <View
              style={[
                styles.spine,
                { height: s.height, borderColor: s.fill > 0 || s.current ? colors.gold : colors.border, borderWidth: s.current ? 2 : 1 },
              ]}
            >
              <View style={[styles.spineFill, { height: `${s.fill * 100}%`, opacity: s.current ? 0.75 : 0.9 }]} />
              {[0.16, 0.24].map((t) => (
                <View key={t} style={[styles.band, { top: s.height * t }]} />
              ))}
            </View>
          </View>
        ))}
      </View>
      <View style={styles.shelfBoard} />
      <View style={styles.shelfNames}>
        {spines.map((s) => (
          <Text key={s.name} numberOfLines={2} adjustsFontSizeToFit style={[styles.shelfName, s.current && styles.shelfNameNow]}>
            {s.name.replace(' ', '\n')}
          </Text>
        ))}
      </View>
      <Text style={styles.sentence}>{sentence}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------- a year of writing

function YearOfWriting({ journal, width }: { journal: Journal; width: number }) {
  const [pointed, setPointed] = useState<string | null>(null);
  const step = yearStep(width);
  const g = useMemo(() => yearGrid(journal, step), [journal, step]);
  const narrow = g.width > width;
  const grid = (
    <Pressable
      accessible
      accessibilityLabel={yearLabel(journal)}
      onPress={(e) => setPointed(yearDayAt(journal, e.nativeEvent.locationX, e.nativeEvent.locationY, step))}
    >
      <Svg width={g.width} height={g.height}>
        {g.weekdays.map((w) => (
          <SvgText key={w.text} x={0} y={w.y + 11} fontSize={11} fill={colors.muted} fontFamily={fonts.ui}>
            {w.text}
          </SvgText>
        ))}
        {g.months.map((m) => (
          <SvgText key={`${m.text}${m.x}`} x={m.x} y={11} fontSize={11} fill={colors.muted} fontFamily={fonts.ui}>
            {m.text}
          </SvgText>
        ))}
        {g.cells.map((c) => (
          <Rect key={c.day} x={c.x} y={c.y} width={g.cell} height={g.cell} rx={3} fill={shades[c.level]} />
        ))}
        {g.cells
          .filter((c) => c.today || c.day === pointed)
          .map((c) => (
            <Rect key={`ring-${c.day}`} x={c.x - 1} y={c.y - 1} width={g.cell + 2} height={g.cell + 2} rx={4} fill="none" stroke={colors.text} strokeWidth={c.day === pointed ? 2 : 1.25} />
          ))}
      </Svg>
    </Pressable>
  );
  return (
    <View style={styles.gapSm}>
      {narrow ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} ref={(r) => r?.scrollToEnd({ animated: false })}>
          {grid}
        </ScrollView>
      ) : (
        grid
      )}
      <View style={styles.yearFoot}>
        <Text style={styles.body}>{describeDay(journal, pointed ?? journal.today)}</Text>
        <View style={styles.legend} importantForAccessibility="no-hide-descendants">
          <Muted>{progressWords.less}</Muted>
          {shades.map((c) => (
            <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />
          ))}
          <Muted>{progressWords.more}</Muted>
        </View>
      </View>
      <TableFold label="A year of writing, as a table" columns={progressWords.yearColumns} rows={yearTable(journal)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: space.md },
  gapSm: { gap: space.sm },
  body: { fontFamily: fonts.ui, fontSize: 15, color: colors.text, lineHeight: 21 },
  box: { gap: space.sm },
  boxHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  boxTitle: { fontFamily: fonts.display, fontSize: 17, color: colors.text },
  gauge: { borderRadius: 4, overflow: 'hidden', backgroundColor: colors.elevated },
  fold: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm, minHeight: 44 },
  foldText: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tableCell: { minWidth: 96, maxWidth: 260, paddingVertical: 8, paddingRight: 24, fontFamily: fonts.ui, fontSize: 14, color: colors.text },
  tableHead: { fontWeight: '700', color: colors.muted },
  shelf: { height: 132, flexDirection: 'row', alignItems: 'flex-end' },
  spineSlot: { flex: 1, paddingHorizontal: 3, alignItems: 'center' },
  spine: { width: '100%', maxWidth: 46, borderTopLeftRadius: 4, borderTopRightRadius: 4, overflow: 'hidden', justifyContent: 'flex-end' },
  spineFill: { width: '100%', backgroundColor: colors.gold },
  band: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: 'rgba(148, 163, 184, 0.35)' },
  shelfBoard: { height: 3, backgroundColor: colors.muted },
  shelfNames: { flexDirection: 'row', marginTop: 6 },
  shelfName: { flex: 1, textAlign: 'center', fontFamily: fonts.display, fontSize: 9.5, color: colors.muted },
  shelfNameNow: { color: colors.gold, fontWeight: '700' },
  sentence: { marginTop: space.md, fontFamily: fonts.bookItalic, fontSize: 17, lineHeight: 25, color: colors.text },
  yearFoot: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'space-between', alignItems: 'center' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendCell: { width: 12, height: 12, borderRadius: 3 },
  seals: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 16, marginTop: 4 },
  seal: { width: 92, alignItems: 'center', gap: 6 },
  sealRing: { width: 56, height: 56, borderRadius: 28, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  sealReached: { backgroundColor: colors.gold, borderColor: colors.gold, borderWidth: 1.25, shadowColor: colors.gold, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6 },
  sealLabel: { fontFamily: fonts.ui, fontSize: 12.5, textAlign: 'center', color: colors.muted },
  sealLabelReached: { color: colors.text, fontWeight: '700' },
  sealToGo: { fontFamily: fonts.ui, fontSize: 12.5, textAlign: 'center', color: colors.gold },
});
