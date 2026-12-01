// A novel in the Library (the Library mock-up): a 2-column card with its cover (its own picture, or a jacket made from
// its title and colour), the full title on up to two lines, its stage, how far it is, and when it was opened. A press
// opens it, a press and hold opens its menu; there is no button on the card. And the same novel as a row, for the list.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { NovelStats } from '../../data/novelStore';
import { type Novel, novelStatusLabel } from '../../domain/novel';
import { openedLabel, progressOf } from '../../domain/libraryView';
import { Icon, ProgressBar } from '../kit';
import { colors, fonts, radius, space, tints } from '../theme';
import { NovelCover } from './NovelCover';

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function formatDate(ms: number | null): string {
  return ms ? dateFormat.format(new Date(ms)) : 'Never';
}

/** The stage as the writer reads it: "Planning", "Revising", or "Archived" for a shelved novel. */
function stageLook(novel: Novel): { label: string; color: string } {
  if (novel.archived) return { label: 'Archived', color: colors.muted };
  return { label: novelStatusLabel(novel.status), color: novel.status === 'complete' ? colors.success : colors.sky };
}

type CardProps = {
  novel: Novel;
  stats: NovelStats | undefined;
  /** The moment "Opened …" is counted from, one for the whole list. */
  now: number;
  onOpen: () => void;
  onMenu: () => void;
};

/** One press and one press-and-hold, also offered to screen readers as an action. */
function pressProps(novel: Novel, stage: string, opened: string, { onOpen, onMenu }: Pick<CardProps, 'onOpen' | 'onMenu'>) {
  return {
    accessibilityRole: 'button' as const,
    accessibilityLabel: `${novel.pinned ? 'Favorite, ' : ''}${novel.title || 'Untitled novel'}, ${stage}, ${opened}. Opens it; hold for its menu.`,
    accessibilityActions: [{ name: 'longpress' as const, label: 'Menu' }],
    onAccessibilityAction: onMenu,
    onPress: onOpen,
    onLongPress: onMenu,
  };
}

export function NovelCard({ novel, stats, now, width, onOpen, onMenu }: CardProps & { width: number }) {
  const progress = progressOf(novel, stats?.words ?? 0);
  const stage = stageLook(novel);
  const opened = openedLabel(novel.lastOpenedAt, now);
  return (
    <Pressable
      {...pressProps(novel, stage.label, opened, { onOpen, onMenu })}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
    >
      <NovelCover novel={novel} height={Math.round(width * 0.8)} showTitle={false} />
      {novel.pinned && (
        <View style={styles.pin} accessible accessibilityLabel="Favorite">
          <Icon name="star" size={16} color={colors.gold} />
        </View>
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {novel.title || 'Untitled novel'}
        </Text>
        <Text style={[styles.stage, { color: stage.color }]}>{stage.label}</Text>
        {progress !== null ? <ProgressBar value={progress} /> : <Text style={styles.meta}>No word target</Text>}
        <Text style={styles.meta}>{opened}</Text>
      </View>
    </Pressable>
  );
}

export function NovelRow({ novel, stats, now, onOpen, onMenu }: CardProps) {
  const progress = progressOf(novel, stats?.words ?? 0);
  const stage = stageLook(novel);
  const opened = openedLabel(novel.lastOpenedAt, now);
  return (
    <Pressable {...pressProps(novel, stage.label, opened, { onOpen, onMenu })} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowCover}>
        <NovelCover novel={novel} height={84} showTitle={false} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={2}>
          {novel.pinned ? '★ ' : ''}
          {novel.title || 'Untitled novel'}
        </Text>
        <Text style={[styles.stage, { color: stage.color }]}>{stage.label}</Text>
        {progress !== null && <ProgressBar value={progress} />}
        <Text style={styles.meta}>{opened}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  card: {
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: tints.panel,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.85 },
  pin: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    padding: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(10, 11, 14, 0.7)',
  },
  body: { padding: space.md, gap: 4 },
  title: { fontFamily: fonts.display, fontWeight: '700', fontSize: 15, lineHeight: 20, color: colors.text },
  stage: { fontFamily: fonts.ui, fontSize: 13 },
  meta: { fontFamily: fonts.ui, fontSize: 12, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 80,
    padding: space.sm,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowCover: { width: 60, borderRadius: 6, overflow: 'hidden' },
});
