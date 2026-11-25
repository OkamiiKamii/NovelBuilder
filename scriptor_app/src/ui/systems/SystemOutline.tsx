// The sections of a system's one page: a heading with "+ Add", then one pressable line per thing (name left, value
// right, a quiet second line, a quiet warning). The words come from src/domain/systems/screens/outline.ts.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { OutlineRow, OutlineSection } from '../../domain/systems/screens/outline';
import { Icon, type IconName } from '../kit';
import { colors, fonts, space } from '../theme';

/** The story views at the foot of the page. */
export const storyViews: readonly { key: string; title: string; note: string; icon: IconName }[] = [
  { key: 'climb', title: 'Climb', note: 'Watch a level climb across your chapters', icon: 'chart-line' },
  { key: 'faceoff', title: 'Face-off', note: 'Set two characters side by side', icon: 'sword-cross' },
  { key: 'speaks', title: 'The system speaks', note: 'Notices and pop-ups in the system’s own voice', icon: 'bullhorn-outline' },
  { key: 'ledger', title: 'Numbers from your chapters', note: 'Totals your story has logged so far', icon: 'format-list-numbered' },
  { key: 'levels', title: 'Levels in your pages', note: 'What your chapters say about levels', icon: 'stairs-up' },
  { key: 'names', title: 'Names the system lacks', note: 'Names in your pages that are not set up here', icon: 'alert-circle-outline' },
];

const ownsGroup = (key: string) => key.startsWith('group:') && key !== 'group:other';

function Line({ row, onPress }: { row: OutlineRow; onPress: () => void }) {
  const label = [row.title, row.inWorld ? 'In World' : null, row.value, row.detail, row.warning].filter((x) => x).join('. ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.line, pressed && { backgroundColor: colors.elevated }]}>
      <View style={styles.flex}>
        <Text style={styles.title}>{row.title}</Text>
        {row.inWorld ? (
          <View style={styles.warning}>
            <Icon name="book-open-variant" size={13} color={colors.sky} />
            <Text style={styles.inWorld}>In World</Text>
          </View>
        ) : null}
        {row.detail ? <Text style={styles.detail}>{row.detail}</Text> : null}
        {row.warning ? (
          <View style={styles.warning}>
            <Icon name="alert-outline" size={14} color={colors.gold} />
            <Text style={styles.warningText}>{row.warning}</Text>
          </View>
        ) : null}
      </View>
      {row.value ? <Text style={styles.value}>{row.value}</Text> : null}
      <Icon name="chevron-right" size={20} color={colors.muted} />
    </Pressable>
  );
}

export function OutlineSections({
  sections,
  onOpen,
  onAdd,
  onEditGroup,
  onLayout,
}: {
  sections: OutlineSection[];
  onOpen: (section: OutlineSection, row: OutlineRow) => void;
  onAdd: (section: OutlineSection) => void;
  onEditGroup: (section: OutlineSection) => void;
  /** Where a section sits on the page (for a link that scrolls to it). */
  onLayout: (key: string, y: number) => void;
}) {
  return (
    <>
      {sections.map((s) => {
        return (
          <View key={s.key} style={styles.section} onLayout={(e) => onLayout(s.key, e.nativeEvent.layout.y)}>
            <View style={styles.head}>
              <Text style={styles.heading} accessibilityRole="header">
                {s.title}
                {s.oneAtATime ? <Text style={styles.quiet}>{' · one at a time'}</Text> : null}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={s.addLabel} onPress={() => onAdd(s)} style={styles.add}>
                <Icon name="plus" size={16} color={colors.gold} />
                <Text style={styles.addText}>Add</Text>
              </Pressable>
            </View>
            {ownsGroup(s.key) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${s.worldTypeName ? `In World: ${s.worldTypeName}` : 'Not linked to World'}. Edit ${s.title}`}
                onPress={() => onEditGroup(s)}
                style={styles.worldLink}
              >
                <Text style={styles.worldText} numberOfLines={1}>
                  {s.worldTypeName ? `In World: ${s.worldTypeName}` : 'Not linked to World'}
                </Text>
                <Icon name="pencil-outline" size={14} color={colors.muted} />
              </Pressable>
            )}
            {s.strip ? (
              // The ranks, as one line: tapping it opens them all in one sheet.
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ranks: ${s.strip}. Edit the ranks`}
                onPress={() => onOpen(s, { id: 'ranks', kind: 'rank', title: 'Ranks', value: '', detail: s.strip, warning: null })}
                style={({ pressed }) => [styles.stripLine, pressed && { backgroundColor: colors.elevated }]}
              >
                <Text style={[styles.strip, styles.flex]}>{s.strip}</Text>
                <Icon name="chevron-right" size={20} color={colors.muted} />
              </Pressable>
            ) : null}
            {s.showHint &&<Text style={styles.hint}>{s.hint}</Text>}
            {s.rows.map((r) => (
              <Line key={r.id} row={r} onPress={() => onOpen(s, r)} />
            ))}
          </View>
        );
      })}
    </>
  );
}

/** "See it in your story": a line for each view; tapping opens it. */
export function StoryRows({ onOpen }: { onOpen: (key: string) => void }) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.heading} accessibilityRole="header">
          See it in your story
        </Text>
      </View>
      {storyViews.map((v) => (
        <Pressable
          key={v.key}
          accessibilityRole="button"
          accessibilityLabel={`${v.title}. ${v.note}`}
          onPress={() => onOpen(v.key)}
          style={({ pressed }) => [styles.line, pressed && { backgroundColor: colors.elevated }]}
        >
          <Icon name={v.icon} size={20} />
          <View style={styles.flex}>
            <Text style={styles.title}>{v.title}</Text>
            <Text style={styles.detail}>{v.note}</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { borderRadius: 10, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.surface, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingLeft: space.lg },
  heading: { flex: 1, fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.6, color: colors.text },
  quiet: { fontFamily: fonts.ui, fontSize: 13, letterSpacing: 0, color: colors.muted },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, minWidth: 64, paddingHorizontal: 14 },
  addText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '600', color: colors.gold },
  strip: { fontFamily: fonts.numbers, fontSize: 13, color: colors.muted },
  stripLine: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  hint: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.muted, paddingHorizontal: space.lg, paddingBottom: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingLeft: space.lg, paddingRight: 14, borderTopWidth: 1, borderTopColor: colors.border },
  title: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '500', color: colors.text },
  detail: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.muted },
  worldLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44, paddingLeft: space.lg, paddingRight: space.md },
  worldText: { flexShrink: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  inWorld: { fontFamily: fonts.ui, fontSize: 12, color: colors.sky },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  warningText: { flexShrink: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.gold },
  value: { fontFamily: fonts.numbers, fontSize: 14, color: colors.text, flexShrink: 0, maxWidth: '40%', textAlign: 'right' },
});
