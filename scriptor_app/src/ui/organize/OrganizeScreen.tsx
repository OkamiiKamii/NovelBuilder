// ORGANIZE (DESIGN.md: the five areas): the novel's people and world, the systems characters grow by and the genre
// modules (the Flutter app's Organize parts), and, as tabs, Plan and Visualize. Characters (phase 4), the World (5a),
// Modules (5b), Systems (5c), Plan (6a) and Visualize, the atlas of views (6b), are all here.

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Sheet } from '../dialogs';
import { GoldButton, Icon, IconButton, Muted, Panel } from '../kit';
import { colors, fonts, radius, sizeClassOf, space } from '../theme';
import { CastPane } from './CastPane';
import { SystemsPane } from '../systems/SystemsPane';
import { ModulesPane } from './ModulesPane';
import { PlanPane } from '../plan/PlanPane';
import { ReviewPane } from '../review/ReviewPane';
import { openSearch } from '../search/opener';
import { VisualizePane } from '../visualize/VisualizePane';
import { WorldPane } from './WorldPane';
import { lineOf, OrganizeHome, type SectionKey, sections, useOrganizeHome } from './OrganizeHome';
import { useOpenNovel } from './useNovel';

export type Tab = 'home' | 'characters' | 'world' | 'systems' | 'modules' | 'plan' | 'visualize' | 'review';

/** The tab last chosen, kept while the app runs: coming back from an entry or a character opens where you were.
 * The app starts on the home. */
const remembered: { tab: Tab } = { tab: 'home' };
/** Who shows it now, told when it is chosen from outside (search, the tutorial's "Take me there"). */
const heard = new Set<(v: Tab) => void>();

/** The section shown, or last shown (the home counts as characters: the general Organize lesson). */
export function currentOrganizeTab(): SectionKey {
  return remembered.tab === 'home' ? 'characters' : remembered.tab;
}

/** Opens Organize on `tab` next time it is shown (the modules route, "All modules", lands on the Modules tab). */
export function rememberOrganizeTab(tab: Tab): void {
  remembered.tab = tab;
  for (const h of [...heard]) h(tab);
}

export function OrganizeScreen() {
  const novel = useOpenNovel();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const phone = sizeClassOf(useWindowDimensions().width) === 'compact';
  const [tab, setTabState] = useState<Tab>(remembered.tab);
  const [switching, setSwitching] = useState(false);
  const data = useOrganizeHome(novel?.model ?? null, novel?.snapshot ?? null);
  useEffect(() => {
    heard.add(setTabState);
    return () => {
      heard.delete(setTabState);
    };
  }, []);
  const setTab = (t: Tab) => {
    remembered.tab = t;
    setTabState(t);
  };
  // On a section, Back goes to the home first (only while Organize is the screen in front).
  useFocusEffect(
    useCallback(() => {
      if (tab === 'home') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setTab('home');
        return true;
      });
      return () => sub.remove();
    }, [tab]),
  );

  if (!novel || !data) {
    return (
      <View style={[styles.page, styles.center, { paddingTop: insets.top }]}>
        <Panel style={styles.empty}>
          <Icon name="account-group-outline" size={40} />
          <Text style={styles.emptyTitle}>No novel open</Text>
          <Muted style={styles.centerText}>Organize works inside one novel. Open one from your Library.</Muted>
          <GoldButton label="Go to Library" icon="book-open-page-variant-outline" onPress={() => router.navigate('/')} />
        </Panel>
      </View>
    );
  }
  if (tab === 'home') {
    return (
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <OrganizeHome title={String(novel.snapshot.project['title'] ?? '') || 'Untitled novel'} data={data} open={setTab} />
      </View>
    );
  }
  const current = sections.find((s) => s.key === tab)!;
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={[styles.head, phone && styles.headPhone]}>
        <IconButton icon="chevron-left" label="Organize home" onPress={() => setTab('home')} color={colors.gold} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${current.label}. Switch section`}
          onPress={() => setSwitching(true)}
          style={styles.switcher}
        >
          <Text style={styles.title} numberOfLines={1}>
            {current.label}
          </Text>
          <Icon name="chevron-down" size={22} color={colors.gold} />
        </Pressable>
        <IconButton icon="magnify" label="Search, or go anywhere" onPress={openSearch} color={colors.gold} />
      </View>
      <Sheet visible={switching} onClose={() => setSwitching(false)} title="Go to">
        {sections.map((s) => {
          const on = s.key === tab;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${s.label}. ${lineOf(data.lines, s.line)}`}
              onPress={() => {
                setSwitching(false);
                setTab(s.key);
              }}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.elevated }]}
            >
              <Icon name={s.icon} size={22} color={on ? colors.gold : colors.muted} />
              <View style={styles.optionWords}>
                <Text style={[styles.optionName, on && { color: colors.gold }]}>{s.label}</Text>
                <Text style={styles.optionLine}>{lineOf(data.lines, s.line)}</Text>
              </View>
              {on && <Icon name="check" size={22} color={colors.gold} />}
            </Pressable>
          );
        })}
      </Sheet>
      {tab === 'world' ? (
        <WorldPane />
      ) : tab === 'systems' ? (
        <SystemsPane />
      ) : tab === 'modules' ? (
        <ModulesPane />
      ) : tab === 'visualize' ? (
        <VisualizePane />
      ) : tab === 'plan' ? (
        <PlanPane />
      ) : tab === 'review' ? (
        <ReviewPane />
      ) : (
        <CastPane novel={novel} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  empty: { alignItems: 'center', gap: space.md, margin: space.lg, maxWidth: 420 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm },
  headPhone: { paddingHorizontal: space.xs },
  switcher: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 48 },
  title: { flexShrink: 1, fontFamily: fonts.display, fontSize: 22, color: colors.gold },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.sm, borderRadius: radius.field },
  optionWords: { flex: 1 },
  optionName: { fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  optionLine: { fontFamily: fonts.ui, fontSize: 12.5, color: colors.muted },
});
