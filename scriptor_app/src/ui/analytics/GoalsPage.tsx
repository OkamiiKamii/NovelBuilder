// GOALS & DEADLINES, a page of Analytics opened from Today: the daily and weekly word goals, the manuscript target,
// deadlines and tasks. Every write is the one the progress screen always made (useGoals -> GoalService); this page only
// lays the same controls out one section at a time. What it says is src/domain/analytics/screens/progressPage.ts.

import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { taskCategories, taskLabels } from '../../domain/analytics/goalChanges';
import { addDays, dayKeyOf, type DeadlineRow, type Goal, parseDay } from '../../domain/analytics/progress';
import {
  deadlineScopes,
  deadlineText,
  deadlineWhen,
  deleteGoalDialog,
  type GoalForm,
  goalFormStart,
  goalFormWords,
  goalInputOf,
  manuscriptTargetLine,
  progressWords,
  scopeLabel,
  taskLine,
  tasksCount,
  tasksInOrder,
  typedTarget,
} from '../../domain/analytics/screens/progressPage';
import type { StoryNode } from '../../domain/records/storyNode';
import { ConfirmDelete, PromptSheet, Sheet } from '../dialogs';
import { Chip, Field, GoldButton, Icon, IconButton, Muted, OutlineButton } from '../kit';
import { colors, fonts, radius, space } from '../theme';
import { Box, Gauge, useProgressData } from './ProgressPane';
import { useGoals } from './useGoals';

const n = (v: number) => v.toLocaleString('en-US');
const dailyPicks = [250, 500, 1000];
const weeklyPicks = [2500, 5000];

/** A choice among goals, read aloud as one of a set (a radio button), 48 dp tall. */
const Pick = memo(function Pick({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={[styles.pick, on && styles.pickOn]}>
      <Text style={[styles.pickText, on && styles.pickTextOn]}>{label}</Text>
    </Pressable>
  );
});

/** None, the usual amounts, and Custom (which shows a typed amount once one is set). */
function GoalPicks({ label, value, picks, onSet }: { label: string; value: number | null; picks: number[]; onSet: (v: number | null) => void }) {
  const [typing, setTyping] = useState(false);
  const custom = value !== null && !picks.includes(value);
  return (
    <View style={styles.picks} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Pick label="None" on={value === null} onPress={() => value !== null && onSet(null)} />
      {picks.map((p) => (
        <Pick key={p} label={n(p)} on={value === p} onPress={() => value !== p && onSet(p)} />
      ))}
      <Pick label={custom ? n(value) : 'Custom…'} on={custom} onPress={() => setTyping(true)} />
      <PromptSheet
        visible={typing}
        title={label}
        label="Words"
        initial={value === null ? '' : `${value}`}
        keyboardType="number-pad"
        validate={(t) => (typedTarget(t) === null ? 'Type a whole number above 0.' : null)}
        confirmLabel="Set"
        onClose={() => setTyping(false)}
        onSubmit={(text) => {
          setTyping(false);
          const v = typedTarget(text.replace(/[^0-9]/g, ''));
          if (v !== null && v !== value) onSet(v);
        }}
      />
    </View>
  );
}

export function GoalsPage({ onBack }: { onBack: () => void }) {
  const progress = useProgressData();
  const { open, data, now } = progress;
  const goalsChange = useGoals(open?.novelId ?? null);
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<{ kind: 'deadline' | 'task'; goal: Goal | null } | null>(null);
  const [removing, setRemoving] = useState<Goal | null>(null);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => sub.remove();
    }, [onBack]),
  );
  const setDaily = useCallback((v: number | null) => goalsChange((c) => c.setTarget('daily', v)), [goalsChange]);
  const setWeekly = useCallback((v: number | null) => goalsChange((c) => c.setTarget('weekly', v)), [goalsChange]);
  const tasks = useMemo(() => (data === null ? [] : tasksInOrder(data.goals)), [data]);

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={onBack} style={styles.back}>
          <Icon name="chevron-left" size={24} color={colors.gold} />
          <Text style={styles.backText}>Today</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
          Goals & deadlines
        </Text>
      </View>
      {data !== null && (
        <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Box title="Daily goal">
            <GoalPicks label="Words per day" value={data.report.daily?.target ?? null} picks={dailyPicks} onSet={setDaily} />
            <Muted>{data.report.daily === null ? 'No daily goal.' : `About ${n(data.report.daily.target * 7)} a week at this goal.`}</Muted>
          </Box>
          <Box title="Weekly goal">
            <GoalPicks label="Words per week" value={data.report.weekly?.target ?? null} picks={weeklyPicks} onSet={setWeekly} />
          </Box>
          <Box title="Manuscript target">
            <Muted>{manuscriptTargetLine(data.novel.targetWordCount, data.novel.deadline)}</Muted>
          </Box>
          <Box title={progressWords.deadlines}>
            {data.report.deadlines.length === 0 && <Muted>{progressWords.noDeadlines}</Muted>}
            {data.report.deadlines.map((d) => (
              <GoalRow key={d.goal.id} goal={d.goal} onDone={(v) => goalsChange((c) => c.setDone(d.goal.id, v))} onEdit={() => setEditing({ kind: 'deadline', goal: d.goal })} onRemove={() => setRemoving(d.goal)}>
                <DeadlineBody d={d} />
              </GoalRow>
            ))}
            <OutlineButton label={progressWords.addDeadline} icon="plus" compact onPress={() => setEditing({ kind: 'deadline', goal: null })} style={styles.start} />
          </Box>
          <Box title="Tasks" right={tasksCount(data.report)}>
            {tasks.map((t) => (
              <GoalRow key={t.id} goal={t} onDone={(v) => goalsChange((c) => c.setDone(t.id, v))} onEdit={() => setEditing({ kind: 'task', goal: t })} onRemove={() => setRemoving(t)}>
                <Text style={styles.goalTitle}>{t.title}</Text>
                <Muted>{taskLine(t)}</Muted>
              </GoalRow>
            ))}
            <OutlineButton label={progressWords.addTask} icon="plus" compact onPress={() => setEditing({ kind: 'task', goal: null })} style={styles.start} />
          </Box>
        </ScrollView>
      )}
      {data !== null && editing !== null && (
        <GoalSheet
          kind={editing.kind}
          goal={editing.goal}
          nodes={data.nodes}
          today={dayKeyOf(now)}
          onClose={() => setEditing(null)}
          onSave={(form) =>
            goalsChange((c) => {
              const input = goalInputOf(editing.kind, form);
              if (editing.goal === null) c.addGoal(editing.kind, input);
              else c.updateGoal(editing.goal.id, input);
            })
          }
        />
      )}
      {removing !== null &&
        (() => {
          const w = deleteGoalDialog(removing);
          return (
            <ConfirmDelete
              visible
              title={w.title}
              message={w.message}
              confirmLabel={w.confirm}
              onClose={() => setRemoving(null)}
              onConfirm={() => {
                const id = removing.id;
                setRemoving(null);
                goalsChange((c) => c.removeGoal(id));
              }}
            />
          );
        })()}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------- deadlines and tasks

function DeadlineBody({ d }: { d: DeadlineRow }) {
  return (
    <>
      <Text style={styles.goalTitle}>{d.goal.title}</Text>
      <Muted>{deadlineWhen(d)}</Muted>
      {d.percent !== null && (
        <View accessible accessibilityLabel={`${d.goal.title} progress: ${d.percent}%`} style={styles.meter}>
          <Gauge value={d.percent / 100} />
        </View>
      )}
      <Text style={styles.body15}>{deadlineText(d)}</Text>
    </>
  );
}

function GoalRow({
  goal,
  onDone,
  onEdit,
  onRemove,
  children,
}: {
  goal: Goal;
  onDone: (done: boolean) => void;
  onEdit: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.goalRow}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: goal.done }}
        accessibilityLabel={`${goal.title} done`}
        onPress={() => onDone(!goal.done)}
        hitSlop={{ top: 8, bottom: 8, left: 8 }}
        style={styles.check}
      >
        <Icon name={goal.done ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={goal.done ? colors.gold : colors.muted} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityHint="Opens the editor" onPress={onEdit} style={styles.rowBody}>
        {children}
      </Pressable>
      <IconButton icon="delete-outline" label={`Delete ${goal.title}`} onPress={onRemove} />
    </View>
  );
}

function GoalSheet({
  kind,
  goal,
  nodes,
  today,
  onClose,
  onSave,
}: {
  kind: 'deadline' | 'task';
  goal: Goal | null;
  nodes: readonly StoryNode[];
  today: string;
  onClose: () => void;
  onSave: (form: GoalForm) => boolean;
}) {
  const [form, setForm] = useState<GoalForm>(() => goalFormStart(goal));
  const [picking, setPicking] = useState(false);
  const w = goalFormWords(kind, goal !== null, form);
  const set = (patch: Partial<GoalForm>) => setForm({ ...form, ...patch });
  const scopes = useMemo(() => deadlineScopes(nodes), [nodes]);
  const task = kind === 'task';
  return (
    <Sheet
      visible
      onClose={onClose}
      title={w.title}
      footer={
        <View style={styles.row}>
          <OutlineButton label={w.cancel} compact tone="muted" onPress={onClose} />
          <GoldButton label={w.save} compact onPress={() => onSave(form) && onClose()} />
        </View>
      }
    >
      <Field label={w.nameLabel} placeholder={w.nameHint} value={form.title} onChangeText={(v) => set({ title: v })} autoFocus />
      {task ? (
        <>
          <Text style={styles.fieldLabel}>{w.typeLabel.toUpperCase()}</Text>
          <View style={styles.chips}>
            {taskCategories.map((c) => (
              <Chip key={c} label={taskLabels[c]} selected={form.category === c} onPress={() => set({ category: c })} />
            ))}
          </View>
        </>
      ) : (
        <>
          <Field label={w.targetLabel} keyboardType="number-pad" value={form.target} onChangeText={(v) => set({ target: v.replace(/[^0-9]/g, '') })} />
          <Text style={styles.fieldLabel}>{w.coversLabel.toUpperCase()}</Text>
          <View style={styles.chips}>
            <Chip label={w.whole} selected={form.nodeId === '' || !scopes.some((t) => t.node.id === form.nodeId)} onPress={() => set({ nodeId: '' })} />
            {scopes.map((t) => (
              <Chip key={t.node.id} label={scopeLabel(t).trim()} selected={form.nodeId === t.node.id} onPress={() => set({ nodeId: t.node.id })} />
            ))}
          </View>
        </>
      )}
      <View style={styles.dateRow}>
        <Text style={styles.body15}>{w.date}</Text>
        <OutlineButton label={w.pick} compact onPress={() => setPicking(!picking)} />
        {task && form.due !== null && <OutlineButton label={w.noDate} compact tone="muted" onPress={() => set({ due: null })} />}
      </View>
      {picking && (
        <MonthPicker
          value={form.due}
          today={today}
          onPick={(day) => {
            set({ due: day });
            setPicking(false);
          }}
        />
      )}
    </Sheet>
  );
}

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A month of days to pick one from, with the months before and after a press away. */
function MonthPicker({ value, today, onPick }: { value: string | null; today: string; onPick: (day: string) => void }) {
  const startOf = (key: string) => `${key.substring(0, 7)}-01`;
  const [month, setMonth] = useState(startOf(value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today));
  const first = parseDay(month);
  const lead = (first.getDay() + 6) % 7;
  const days: string[] = [];
  for (let i = 0; i < 31; i++) {
    const d = addDays(month, i);
    if (d.substring(0, 7) !== month.substring(0, 7)) break;
    days.push(d);
  }
  const prev = startOf(addDays(month, -1));
  const next = startOf(addDays(month, 32));
  return (
    <View style={styles.picker}>
      <View style={styles.pickerHead}>
        <IconButton icon="chevron-left" label="The month before" onPress={() => setMonth(prev)} />
        <Text style={styles.goalTitle}>{`${monthNames[first.getMonth()]} ${first.getFullYear()}`}</Text>
        <IconButton icon="chevron-right" label="The month after" onPress={() => setMonth(next)} />
      </View>
      <View style={styles.pickerGrid}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={[styles.pickerCell, styles.pickerDay]}>
            {d}
          </Text>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <View key={`b${i}`} style={styles.pickerCell} />
        ))}
        {days.map((d) => {
          const on = d === value;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={d} onPress={() => onPick(d)} style={[styles.pickerCell, on && styles.pickerOn, d === today && !on && styles.pickerToday]}>
              <Text style={[styles.pickerText, on && { color: colors.onGold }]}>{parseDay(d).getDate()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: space.xs, paddingRight: space.md, gap: space.sm },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingRight: space.sm },
  backText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '500', color: colors.gold },
  title: { flex: 1, textAlign: 'right', fontFamily: fonts.display, fontSize: 19, color: colors.text },
  body: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pick: { minHeight: 48, minWidth: 64, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.chip, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated },
  pickOn: { borderColor: colors.gold, backgroundColor: colors.gold },
  pickText: { fontFamily: fonts.ui, fontSize: 14, fontWeight: '500', color: colors.text },
  pickTextOn: { color: colors.onGold, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' },
  start: { alignSelf: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  body15: { fontFamily: fonts.ui, fontSize: 15, color: colors.text, lineHeight: 21 },
  meter: { paddingVertical: 6 },
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs, paddingVertical: 4 },
  rowBody: { flex: 1, minHeight: 48, justifyContent: 'center' },
  goalTitle: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '700', color: colors.text },
  check: { paddingTop: 10, paddingRight: 4 },
  fieldLabel: { fontFamily: fonts.ui, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, color: colors.gold, marginTop: space.sm },
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  picker: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.panel, padding: space.sm, marginTop: space.sm },
  pickerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  pickerCell: { width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  pickerDay: { fontFamily: fonts.ui, fontSize: 12, color: colors.muted, textAlign: 'center', textAlignVertical: 'center' },
  pickerText: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  pickerOn: { backgroundColor: colors.gold },
  pickerToday: { borderWidth: 1, borderColor: colors.gold },
});
