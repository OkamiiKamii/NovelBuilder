// ANALYTICS (DESIGN.md: the five areas): the open novel's writing, in three views chosen by one switch: Today (the day,
// the run, the week, the road to the draft, with the older progress screen folded below it), Numbers (the analytics) and
// the Keepsakes made from the novel. The keys stay 'progress' | 'analytics' | 'keepsakes' for search and the tutorial.

import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionSheet } from '../dialogs';
import { GoldButton, Icon, IconButton, Muted, Panel } from '../kit';
import { useLibrary, useLibraryRevision } from '../LibraryContext';
import { useOpenNovel } from '../organize/useNovel';
import { colors, fonts, radius, sizeClassOf, space } from '../theme';
import { AnalyticsPane } from './AnalyticsPane';
import { GoalsPage } from './GoalsPage';
import { KeepsakesPane } from './KeepsakesPane';
import { TodayPane } from './TodayPane';
import { openSearch, openTutorial } from '../search/opener';
import { tutorialShownKey } from '../tutorial/TutorialSheet';

export type Tab = 'progress' | 'analytics' | 'keepsakes';
// The keys stay (search and the tutorial open a tab by key); the words are the three views.
const tabs: { key: Tab; label: string }[] = [
  { key: 'progress', label: 'Today' },
  { key: 'analytics', label: 'Numbers' },
  { key: 'keepsakes', label: 'Keepsakes' },
];

/** The tab last chosen, kept while the app runs: coming back from a keepsake opens where you were. */
const remembered: { tab: Tab } = { tab: 'progress' };
/** Who shows it now, told when it is chosen from outside (search, the tutorial's "Take me there"). */
const heard = new Set<(v: Tab) => void>();

/** What is shown, or last shown. */
export function currentAnalyticsTab(): Tab {
  return remembered.tab;
}

/** Opens Analytics on `tab` next time it is shown, or now when it is showing. */
export function rememberAnalyticsTab(tab: Tab): void {
  remembered.tab = tab;
  for (const h of [...heard]) h(tab);
}

/** Search and More. It follows the library's changes (whether Help is on) itself, so the screen under it need not. */
function HeaderTools() {
  const lib = useLibrary();
  useLibraryRevision();
  const helpOn = lib.settings.read(tutorialShownKey) !== false;
  const [more, setMore] = useState(false);
  return (
    <>
      <IconButton icon="magnify" label="Search, or go anywhere" onPress={openSearch} color={colors.gold} />
      {helpOn && <IconButton icon="dots-vertical" label="More" onPress={() => setMore(true)} color={colors.text} />}
      <ActionSheet
        visible={more}
        title="More"
        onClose={() => setMore(false)}
        actions={[{ label: 'Help', icon: 'help-circle-outline', onPress: openTutorial, hidden: !helpOn }]}
      />
    </>
  );
}

export function AnalyticsScreen() {
  const novel = useOpenNovel();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const phone = sizeClassOf(useWindowDimensions().width) === 'compact';
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollTo = useCallback((y: number) => scroll.current?.scrollTo({ y: Math.max(0, y), animated: true }), []);
  const [tab, setTabState] = useState<Tab>(remembered.tab);
  const [goals, setGoals] = useState(false); // the Goals & deadlines page, opened from Today
  const closeGoals = useCallback(() => setGoals(false), []);
  useEffect(() => {
    const hear = (t: Tab) => {
      setGoals(false);
      setTabState(t);
    };
    heard.add(hear);
    return () => {
      heard.delete(hear);
    };
  }, []);
  const setTab = (t: Tab) => {
    remembered.tab = t;
    setGoals(false);
    setTabState(t);
  };

  if (!novel) {
    return (
      <View style={[styles.page, styles.center, { paddingTop: insets.top }]}>
        <Panel style={styles.empty}>
          <Icon name="chart-bar" size={40} />
          <Text style={styles.emptyTitle}>No novel open</Text>
          <Muted style={styles.centerText}>Analytics works inside one novel. Open one from your Library.</Muted>
          <GoldButton label="Go to Library" icon="book-open-page-variant-outline" onPress={() => router.navigate('/')} />
        </Panel>
      </View>
    );
  }
  if (goals && tab === 'progress') return <GoalsPage onBack={closeGoals} />;
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={[styles.head, phone && styles.headPhone, styles.headRow]}>
        <View style={styles.headWords}>
          <Text style={styles.title} accessibilityRole="header">
            Analytics
          </Text>
          <Text style={styles.novel} numberOfLines={1}>
            {String(novel.snapshot.project['title'] ?? '') || 'Untitled novel'}
          </Text>
        </View>
        <HeaderTools />
      </View>
      <View accessibilityRole="tablist" style={[styles.switch, phone && styles.switchPhone]}>
        {tabs.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(t.key)} style={[styles.tab, on && styles.tabOn]}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* Each tab's pane sits in this page's scroll (they are made to, as Plan's and Review's are). */}
      <ScrollView ref={scroll} key={tab} style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {tab === 'progress' ? <TodayPane scrollTo={scrollTo} onGoals={() => setGoals(true)} /> : tab === 'analytics' ? <AnalyticsPane /> : <KeepsakesPane />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  empty: { alignItems: 'center', gap: space.md, margin: space.lg, maxWidth: 420 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  head: { paddingHorizontal: space.xl, paddingTop: space.md },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  headWords: { flex: 1 },
  headPhone: { paddingHorizontal: space.md },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.gold },
  novel: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  switch: { flexDirection: 'row', marginHorizontal: space.xl, marginBottom: space.sm, padding: 3, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  switchPhone: { marginHorizontal: space.md },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.chip },
  tabOn: { backgroundColor: colors.gold },
  tabText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '500', color: colors.text },
  tabTextOn: { color: colors.onGold, fontWeight: '600' },
  body: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
});
