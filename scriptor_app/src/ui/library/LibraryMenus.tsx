// The Library's three menus, as the approved mock-ups draw them: "+ New" (three choices), a novel's press-and-hold menu
// (header, Open, stage chips, the rest, Delete last) and the "..." menu (grouped, each with a one-line hint). They hold
// layout only: LibraryScreen passes in the same handlers the plain lists used.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type Novel, novelStatuses, type NovelStatus, novelStatusLabel } from '../../domain/novel';
import { Sheet, type SheetAction } from '../dialogs';
import { Chip, Icon, type IconName } from '../kit';
import { colors, fonts, radius, space, tints } from '../theme';
import { NovelCover } from './NovelCover';

type Row = { label: string; hint?: string; icon: IconName; onPress: () => void; tone?: 'danger'; primary?: boolean; hidden?: boolean };

/** One 56dp row: icon, name and an optional one-line hint. Closes its sheet first, as ActionSheet does. */
function MenuRow({ row, onClose }: { row: Row; onClose: () => void }) {
  const color = row.tone === 'danger' ? colors.danger : row.primary ? colors.gold : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.hint ? `${row.label}. ${row.hint}` : row.label}
      onPress={() => {
        onClose();
        row.onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.elevated }]}
    >
      <Icon name={row.icon} size={24} color={row.tone === 'danger' ? colors.danger : colors.gold} />
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color }]}>{row.label}</Text>
        {row.hint ? (
          <Text style={styles.rowHint} numberOfLines={1}>
            {row.hint}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Rows on one panel, divided by hairlines. */
function Group({ rows, onClose }: { rows: Row[]; onClose: () => void }) {
  const shown = rows.filter((r) => !r.hidden);
  if (shown.length === 0) return null;
  return (
    <View style={styles.group}>
      {shown.map((r, i) => (
        <View key={r.label} style={i > 0 && styles.divided}>
          <MenuRow row={r} onClose={onClose} />
        </View>
      ))}
    </View>
  );
}

export type NovelAction = SheetAction & { hint?: string };
/** A novel's menu rows, by group: the one lead row; Numbers and Edit details; Favorites, collection, Duplicate; then
 * Archive, Save a backup and Delete last. */
export type NovelMenuGroups = { primary: NovelAction[]; about: NovelAction[]; keep: NovelAction[]; end: NovelAction[] };

export function NewMenu({
  visible,
  onBlank,
  onTemplate,
  onImport,
  onClose,
}: {
  visible: boolean;
  onBlank: () => void;
  onTemplate: () => void;
  onImport: () => void;
  onClose: () => void;
}) {
  const choices: { icon: IconName; title: string; line: string; run: () => void }[] = [
    { icon: 'file-document-edit-outline', title: 'A blank novel', line: 'Give it a title and begin on an empty page.', run: onBlank },
    { icon: 'view-dashboard-outline', title: 'From a template', line: 'Start with chapters and notes already laid out.', run: onTemplate },
    { icon: 'download-outline', title: 'Import a file', line: 'Bring in a Scriptor backup or a novel someone sent.', run: onImport },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title="New novel">
      <View style={styles.cards}>
        {choices.map((c) => (
          <Pressable
            key={c.title}
            accessibilityRole="button"
            accessibilityLabel={`${c.title}. ${c.line}`}
            onPress={() => {
              onClose();
              c.run();
            }}
            style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.elevated }]}
          >
            <View style={styles.cardIcon}>
              <Icon name={c.icon} size={28} color={colors.gold} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.cardTitle}>{c.title}</Text>
              <Text style={styles.cardLine}>{c.line}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

export function NovelMenu({
  novel,
  words,
  groups,
  onStage,
  onClose,
}: {
  novel: Novel | null;
  words: number;
  groups: NovelMenuGroups | null;
  onStage: (status: NovelStatus) => void;
  onClose: () => void;
}) {
  const pick = (status: NovelStatus) => {
    onClose();
    if (novel && novel.status !== status) onStage(status);
  };
  const stage = novel?.archived ? 'Archived' : novel ? novelStatusLabel(novel.status) : '';
  return (
    <Sheet visible={novel !== null} onClose={onClose} title={novel?.title || 'Novel'}>
      {novel && groups && (
        <>
          <View style={styles.head} accessible accessibilityLabel={`${stage}, ${words.toLocaleString('en-US')} words`}>
            <View style={styles.thumb}>
              <NovelCover novel={novel} height={64} showTitle={false} />
            </View>
            <Text style={styles.headText}>
              {stage} · {words.toLocaleString('en-US')} words
            </Text>
          </View>
          <Group rows={groups.primary.map((a) => ({ ...a, primary: true }))} onClose={onClose} />
          <View style={styles.gap} />
          <Group rows={groups.about} onClose={onClose} />
          {!novel.isReviewCopy && (
            <View style={styles.stages}>
              <Text style={styles.stagesLabel}>Stage</Text>
              <View style={styles.chips}>
                {novelStatuses.map((s) => (
                  <Pressable key={s.key} accessible={false} onPress={() => pick(s.key)} style={styles.chipSlot}>
                    <Chip label={s.label} selected={novel.status === s.key} onPress={() => pick(s.key)} />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          <Group rows={groups.keep} onClose={onClose} />
          <View style={styles.gap} />
          <Group rows={groups.end} onClose={onClose} />
        </>
      )}
    </Sheet>
  );
}

export type LibraryMenuHandlers = {
  backups: () => void;
  templates: () => void;
  collections: () => void;
  overview: () => void;
  habit: () => void;
  search: () => void;
  help: () => void;
  settings: () => void;
};

export function MoreMenu({
  visible,
  habitHint,
  on,
  onClose,
}: {
  visible: boolean;
  habitHint: string;
  on: LibraryMenuHandlers;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Library">
      <Group
        onClose={onClose}
        rows={[
          { label: 'Backups & restore points', hint: 'Save a copy, or bring an older one back', icon: 'cloud-upload-outline', onPress: on.backups },
          { label: 'Templates', hint: 'Start a novel from a ready layout', icon: 'view-dashboard-outline', onPress: on.templates },
          { label: 'Collections', hint: 'Group your novels your own way', icon: 'layers-triple-outline', onPress: on.collections },
          { label: 'Library overview', hint: 'Words and novels at a glance', icon: 'chart-bar', onPress: on.overview },
        ]}
      />
      <View style={styles.gap} />
      <Group
        onClose={onClose}
        rows={[
          { label: 'Daily habit', hint: habitHint, icon: 'calendar-check-outline', onPress: on.habit },
          { label: 'Search everything', hint: 'Find a line in any novel', icon: 'text-search', onPress: on.search },
        ]}
      />
      <View style={styles.gap} />
      <Group
        onClose={onClose}
        rows={[
          { label: 'Help', hint: 'A short tour of Scriptor', icon: 'help-circle-outline', onPress: on.help },
          { label: 'Settings', hint: 'Look, writing and your data', icon: 'cog-outline', onPress: on.settings },
        ]}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  gap: { height: space.md },
  group: { backgroundColor: tints.panel, borderWidth: 1, borderColor: colors.edge, borderRadius: radius.panel, overflow: 'hidden' },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.lg },
  rowText: { flex: 1, minWidth: 0 },
  rowLabel: { fontFamily: fonts.ui, fontSize: 16 },
  rowHint: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted, marginTop: 2 },
  cards: { gap: space.md },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    minHeight: 88,
    padding: space.lg,
    backgroundColor: tints.panel,
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: radius.panel,
  },
  cardIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, backgroundColor: colors.elevated },
  cardTitle: { fontFamily: fonts.ui, fontSize: 17, color: colors.text },
  cardLine: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.muted, marginTop: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  thumb: { width: 52, borderRadius: radius.field, overflow: 'hidden' },
  headText: { flex: 1, fontFamily: fonts.ui, fontSize: 14, color: colors.muted },
  stages: { marginVertical: space.md },
  stagesLabel: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted, marginBottom: space.sm },
  // The shared Chip is 36dp tall (44 with its slop): this press area around it makes 48dp.
  chipSlot: { minHeight: 48, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
