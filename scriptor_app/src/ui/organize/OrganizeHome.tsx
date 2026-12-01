// The Organize home: the six sections as cards with a live line each, "Pick up where you left off", and the way into
// the genre modules. Also the one list of sections (name, icon, live line) the section header's switcher uses.

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { editedLabel, organizeHome, type OrganizeLines, recentRecords } from '../../domain/organize/home';
import { plural } from '../../domain/desk/format';
import type { NovelSnapshot } from '../../domain/snapshot/novelSnapshot';
import { drawableViews } from '../../domain/visualize/drawable';
import { offeredViews, viewsOffOf } from '../../domain/visualize/screens/frame';
import { managerView } from '../../domain/modules/screens/manager';
import type { StoryModel } from '../../domain/model/storyModel';
import { ActionSheet } from '../dialogs';
import { Icon, IconButton, type IconName } from '../kit';
import { useLibrary, useLibraryRevision } from '../LibraryContext';
import { openSearch, openTutorial } from '../search/opener';
import { colors, fonts, radius, space, tints } from '../theme';
import { tutorialShownKey } from '../tutorial/TutorialSheet';
import { useModules } from './useModules';
import type { Tab } from './OrganizeScreen';

export type SectionKey = Exclude<Tab, 'home'>;
export const sections: { key: SectionKey; label: string; icon: IconName; line: keyof OrganizeLines }[] = [
  { key: 'characters', label: 'Characters', icon: 'account-group-outline', line: 'characters' },
  { key: 'world', label: 'World', icon: 'earth', line: 'world' },
  { key: 'systems', label: 'Systems', icon: 'family-tree', line: 'systems' },
  { key: 'plan', label: 'Plan', icon: 'timeline-text-outline', line: 'plan' },
  { key: 'visualize', label: 'Visualize', icon: 'graph-outline', line: 'visualize' },
  { key: 'review', label: 'Review', icon: 'check-decagram-outline', line: 'review' },
  { key: 'modules', label: 'Genre modules', icon: 'puzzle-outline', line: 'modules' },
];
const story = sections.slice(0, 3);
const shape = sections.slice(3, 6);

/** What the home and the switcher say: the live lines, the records to pick up, and the modules that are on. */
// Only the views this novel offers (not turned off) are counted, as in the Visualize pane.
function withViews(lines: OrganizeLines, model: StoryModel, snapshot: NovelSnapshot | null): OrganizeLines {
  const offered = offeredViews(snapshot === null ? [] : viewsOffOf(snapshot.project));
  const drawable = drawableViews(model, snapshot?.rows('progressSnapshots'));
  const n = offered.filter((v) => drawable.has(v.key)).length;
  return { ...lines, visualize: `${plural(offered.length, 'view')} · ${n} with something to draw` };
}

export function useOrganizeHome(model: StoryModel | null, snapshot: NovelSnapshot | null) {
  const revision = useLibraryRevision();
  const mods = useModules();
  const names = useMemo(() => {
    if (!mods) return [];
    const available = mods.library.available();
    return [...managerView(mods.snapshot, available).onIds].map((id) => available.find((m) => m.id === id)?.name ?? id);
  }, [mods?.snapshot, mods?.library, revision]); // eslint-disable-line react-hooks/exhaustive-deps
  // One clock per visit (shortcut: not refreshed while Organize stays mounted; labels are hours-coarse).
  const [now] = useState(() => Date.now());
  return useMemo(
    () =>
      model && {
        lines: withViews(organizeHome({ model, now, moduleNames: names }), model, snapshot),
        recent: recentRecords(model, 3),
        now,
        names,
      },
    [model, snapshot, now, names],
  );
}
export type OrganizeHomeData = NonNullable<ReturnType<typeof useOrganizeHome>>;

export const lineOf = (lines: OrganizeLines, key: keyof OrganizeLines) => lines[key] ?? 'Checks and warnings';

const kindIcon = (kind: string): IconName => (kind === 'Character' ? 'account-outline' : kind === 'Event' ? 'calendar-star' : 'flag-outline');

export function OrganizeHome({ title, data, open }: { title: string; data: OrganizeHomeData; open: (t: SectionKey) => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const lib = useLibrary();
  useLibraryRevision();
  const [more, setMore] = useState(false);
  const { lines, recent, now } = data;
  const helpOn = lib.settings.read(tutorialShownKey) !== false;
  const card = (s: (typeof sections)[number], wide: boolean) => {
    const line = lineOf(lines, s.line);
    return (
      <Pressable
        key={s.key}
        accessibilityRole="button"
        accessibilityLabel={`${s.label}. ${line}`}
        onPress={() => open(s.key)}
        style={({ pressed }) => [styles.card, wide ? styles.cardWide : styles.cardHalf, pressed && { backgroundColor: colors.elevated }]}
      >
        <View style={styles.badge}>
          <Icon name={s.icon} size={20} />
        </View>
        <View style={styles.cardWords}>
          <Text style={styles.cardName}>{s.label}</Text>
          <Text style={styles.cardLine}>{line}</Text>
        </View>
      </Pressable>
    );
  };
  const group = (label: string, items: typeof sections) => (
    <>
      <Text style={styles.group} accessibilityRole="header">
        {label}
      </Text>
      <View style={styles.grid}>
        {items.map((s) => card(s, s.key === 'systems' || s.key === 'review'))}
      </View>
    </>
  );
  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <View style={styles.headWords}>
          <Text style={styles.title} accessibilityRole="header">
            Organize
          </Text>
          <Text style={styles.novel} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <IconButton icon="magnify" label="Search, or go anywhere" onPress={openSearch} color={colors.gold} />
        <IconButton icon="dots-vertical" label="More" onPress={() => setMore(true)} color={colors.text} />
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: space.xxl + insets.bottom }]}>
        {group('YOUR STORY', story)}
        {group('SHAPE IT', shape)}
        {recent.length > 0 && (
          <>
            <Text style={styles.group} accessibilityRole="header">
              PICK UP WHERE YOU LEFT OFF
            </Text>
            <View style={styles.recent}>
              {recent.map((r, i) => (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.name}. ${r.kind}, ${editedLabel(r.editedAt, now)}`}
                  onPress={() => router.navigate(r.target as never)}
                  style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { backgroundColor: colors.elevated }]}
                >
                  <Icon name={kindIcon(r.kind)} size={20} color={colors.muted} />
                  <View style={styles.cardWords}>
                    <Text style={styles.recentName} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Text style={styles.cardLine} numberOfLines={1}>
                      {r.kind} · {editedLabel(r.editedAt, now)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Genre modules, ${lines.modules}`}
          onPress={() => open('modules')}
          style={styles.modules}
        >
          <Icon name="puzzle-outline" size={18} color={colors.muted} />
          <Text style={styles.modulesText} numberOfLines={1}>
            Genre modules · {lines.modules}
          </Text>
          <Icon name="chevron-right" size={18} color={colors.muted} />
        </Pressable>
      </ScrollView>
      <ActionSheet
        visible={more}
        title="More"
        onClose={() => setMore(false)}
        actions={[
          { label: 'Genre modules', icon: 'puzzle-outline', onPress: () => open('modules') },
          { label: 'Help', icon: 'help-circle-outline', onPress: openTutorial, hidden: !helpOn },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.sm, paddingTop: space.md },
  headWords: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.gold },
  novel: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  body: { paddingHorizontal: space.lg },
  group: { fontFamily: fonts.ui, fontSize: 12, letterSpacing: 1.7, color: colors.muted, paddingTop: space.lg, paddingBottom: space.sm, paddingHorizontal: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: {
    padding: space.md,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: tints.panel,
  },
  cardHalf: { flexGrow: 1, flexBasis: '45%', minHeight: 96, justifyContent: 'space-between', gap: space.sm },
  cardWide: { flexBasis: '100%', minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  badge: {
    width: 36,
    height: 36,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardWords: { flexShrink: 1, flex: 1, gap: 2 },
  cardName: { fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.6, color: colors.text },
  cardLine: { fontFamily: fonts.ui, fontSize: 12.5, lineHeight: 16, color: colors.muted },
  recent: { borderRadius: radius.panel, borderWidth: 1, borderColor: colors.edge, backgroundColor: tints.panel, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.md },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border },
  recentName: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  modules: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, marginTop: space.md, paddingHorizontal: space.xs },
  modulesText: { flex: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
});
