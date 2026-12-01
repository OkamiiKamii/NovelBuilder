// THE WORD METER (FEATURES.md #119), under the page: today's words against the author's goal as a ring that closes
// when it is met (a press sets the goals), the sprint, this sitting's words, the chapter's length and reading time,
// this week against its goal, and the save status.

import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { formatNumber, plural } from '../../domain/desk/format';
import { Sheet } from '../dialogs';
import { Icon } from '../kit';
import { useSaveStatus } from '../LibraryContext';
import { SavePill } from '../SavePill';
import { colors, fonts, space } from '../theme';

export function WordMeter({
  words,
  minutes,
  session,
  today,
  week,
  daily,
  weekly,
  onGoals,
  sprint,
  compact = false,
  extra,
}: {
  words: number;
  minutes: number;
  session: number;
  today: number;
  week: number;
  daily: number | null;
  weekly: number | null;
  onGoals: () => void;
  /** The Sprint button. */
  sprint?: ReactNode;
  /** One quiet line (a phone): ring and count, Sprint, the chapter's words, a small save state. */
  compact?: boolean;
  /** Compact only: something small at the start of the line (the "Stuck?" chip). */
  extra?: ReactNode;
}) {
  const [detail, setDetail] = useState(false);
  const failed = useSaveStatus().state === 'failed';
  const reached = daily !== null && today >= daily;
  const share = daily === null || daily === 0 ? 0 : Math.max(0, Math.min(1, today / daily));
  if (compact) {
    return (
      <View style={styles.line}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            daily === null ? `Today: ${formatNumber(today)} words. Set a goal` : `Today: ${formatNumber(today)} of ${formatNumber(daily)} words`
          }
          onPress={onGoals}
          style={[styles.goal, styles.shrink]}
          hitSlop={4}
        >
          {reached ? <Icon name="check-circle" size={20} color={colors.gold} /> : <Ring share={share} />}
          <Text style={[styles.text, styles.shrink, reached && styles.strong]} numberOfLines={1}>
            {daily === null ? `${formatNumber(today)} · Set a goal` : `${formatNumber(today)} / ${formatNumber(daily)}`}
          </Text>
        </Pressable>
        {sprint}
        {failed ? (
          // "Not saved" and Retry always fit: the goal text shrinks first, the words and the chip give way.
          <View style={styles.failed}>
            <SavePill compact />
          </View>
        ) : (
          <>
            {extra}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${plural(words, 'word')} in this chapter. Session, week and reading time`}
              onPress={() => setDetail(true)}
              style={styles.words}
              hitSlop={4}
            >
              <Text style={styles.text} numberOfLines={1}>
                {plural(words, 'word')}
              </Text>
            </Pressable>
            <SavePill compact />
          </>
        )}
        <Sheet visible={detail} onClose={() => setDetail(false)} title="This chapter">
          <Text style={styles.detail}>
            {plural(words, 'word')} · {minutes} min read
          </Text>
          <Text style={styles.detail}>
            This session: {session < 0 ? '−' : '+'}
            {formatNumber(Math.abs(session))}
          </Text>
          <Text style={styles.detail}>Today: {formatNumber(today)}{daily !== null ? ` of ${formatNumber(daily)}` : ''}</Text>
          {weekly !== null && (
            <Text style={styles.detail}>
              This week: {formatNumber(week)} of {formatNumber(weekly)}
            </Text>
          )}
        </Sheet>
      </View>
    );
  }
  return (
    <View style={styles.meter}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          daily === null ? `Today: ${formatNumber(today)} words. Set a goal` : `Today: ${formatNumber(today)} of ${formatNumber(daily)} words`
        }
        onPress={onGoals}
        style={styles.goal}
        hitSlop={4}
      >
        {reached ? <Icon name="check-circle" size={20} color={colors.gold} /> : <Ring share={share} />}
        <Text style={[styles.text, reached && styles.strong, daily === null && styles.link]} numberOfLines={1}>
          {daily === null
            ? `Today: ${formatNumber(today)} words · Set a goal`
            : `Today: ${formatNumber(today)} of ${formatNumber(daily)} words${reached ? ' · goal reached' : ''}`}
        </Text>
      </Pressable>
      {sprint}
      {session !== 0 && (
        <Text style={[styles.text, styles.strong, { color: session > 0 ? colors.success : colors.muted }]}>
          {session > 0 ? '+' : '−'}
          {formatNumber(Math.abs(session))} this session
        </Text>
      )}
      <Text style={styles.text}>
        {plural(words, 'word')} · {minutes} min read
      </Text>
      {weekly !== null && (
        <Text style={styles.text}>
          This week: {formatNumber(week)} of {formatNumber(weekly)}
        </Text>
      )}
      <View style={styles.save}>
        <SavePill />
      </View>
    </View>
  );
}

function Ring({ share }: { share: number }) {
  const r = 8;
  const c = 2 * Math.PI * r;
  return (
    <Svg width={20} height={20} accessibilityLabel="Today's goal">
      <Circle cx={10} cy={10} r={r} stroke={colors.border} strokeWidth={3} fill="none" />
      {share > 0 && (
        <Circle
          cx={10}
          cy={10}
          r={r}
          stroke={colors.gold}
          strokeWidth={3}
          fill="none"
          strokeDasharray={`${c * share} ${c}`}
          strokeLinecap="round"
          transform="rotate(-90 10 10)"
        />
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  meter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space.md,
    rowGap: 2,
    paddingHorizontal: space.md,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space.md,
    paddingHorizontal: space.md,
    minHeight: 44,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  shrink: { flexShrink: 1 },
  failed: { flexShrink: 0, marginLeft: 'auto' },
  words: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' },
  detail: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 28, color: colors.text },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  text: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  strong: { color: colors.text },
  link: { textDecorationLine: 'underline' },
  save: { marginLeft: 'auto' },
});
