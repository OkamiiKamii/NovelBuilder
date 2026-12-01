// VISUALIZE (Organize › Visualize, FEATURES.md #274): the atlas of views as a compact grid of tiles, gathered by subject
// (People, Time, The story, The world, Numbers). By default only the views with something to draw show; "All" brings
// back the rest, dimmed. Views the novel turned off are left out, and "Views in this novel" brings them back.
// A tile opens its view's page (/visualize/<view>, the relationship map at Organize's). A port of the Flutter app's
// Visualize area page and view_atlas.dart.

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';

import { drawableViews } from '../../domain/visualize/drawable';
import { isViewOn, turnOff, turnOn } from '../../domain/visualize/modules';
import { atlasOf, manageWords, offeredViews, plateTarget, viewIcon, viewsOffOf } from '../../domain/visualize/screens/frame';
import { isBuilt, viewLabel, visualViews } from '../../domain/visualize/views';
import { VisualizeService } from '../../domain/visualize/visualizeService';
import { Sheet } from '../dialogs';
import { GoldButton, Icon, type IconName, Muted, OutlineButton } from '../kit';
import { useLibrary } from '../LibraryContext';
import { colors, fonts, radius, sizeClassOf, space, tints } from '../theme';
import { useToast } from '../toast';
import { useCast } from '../organize/useCast';
import { useDeskSetting } from '../write/deskState';

/** One short line per view for its tile. */
const tileLine: Record<string, string> = {
  timeline: 'Events in story order',
  order: 'Story order and reading order',
  relationships: 'Who is tied to whom',
  plot: 'Plot threads across chapters',
  structure: 'Chapter length and acts',
  graph: 'Every record and its links',
  places: 'Locations and what lies inside',
  progression: 'How characters change',
  history: 'One character’s whole life',
  appearances: 'Characters against chapters',
  knowledge: 'Who knows each secret',
  kinds: 'Records by kind',
  abilities: 'Abilities and their paths',
  journeys: 'Who travels where, and when',
  factions: 'Members, allies and enemies',
  ownership: 'Who held each item',
  charts: 'Counts of what you record',
};

export function VisualizePane() {
  const router = useRouter();
  const lib = useLibrary();
  const toast = useToast();
  const open = useCast();
  const { width } = useWindowDimensions();
  const service = useMemo(() => new VisualizeService(lib.novels), [lib]);
  const [managing, setManaging] = useState(false);
  const [showAll, setShowAll] = useDeskSetting('visualize.showAll', false);
  const [blocked, setBlocked] = useState<{ key: string; by: { key: string; why: string }[] } | null>(null);
  const drawable = useMemo(
    () => (open === null ? new Set<string>() : drawableViews(open.cast.model, open.cast.snapshot.rows('progressSnapshots'))),
    [open?.cast], // eslint-disable-line react-hooks/exhaustive-deps
  );
  if (open === null) return null;
  const off = viewsOffOf(open.cast.snapshot.project);
  const parts = offeredViews(off);
  const have = parts.filter((v) => drawable.has(v.key)).length;
  const shown = showAll ? parts : parts.filter((v) => drawable.has(v.key));
  const columns = sizeClassOf(width) === 'compact' ? 2 : 3;
  const tileWidth = (width - space.md * 2 - space.sm * (columns - 1) - 0.5) / columns;
  const setOff = (next: string[]) => {
    try {
      service.change(open.novelId, (c) => c.setViewsOff(next));
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { error: true });
    }
  };
  return (
    <ScrollView contentContainerStyle={styles.body}>
      <View style={styles.head}>
        <View style={styles.controls}>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {(
              [
                [false, `With something to draw · ${have}`],
                [true, `All ${parts.length}`],
              ] as const
            ).map(([all, label]) => (
              <Pressable
                key={label}
                accessibilityRole="radio"
                accessibilityState={{ checked: showAll === all }}
                onPress={() => setShowAll(all)}
                style={[styles.option, showAll === all && styles.optionOn]}
              >
                <Text style={[styles.chipText, showAll === all && { color: colors.gold }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => setManaging(true)} style={styles.link}>
            <Text style={styles.linkText}>Views in this novel</Text>
          </Pressable>
        </View>
      </View>
      {atlasOf(shown).map(([subject, views]) => (
        <View key={subject} style={styles.subject}>
          <Text style={styles.subjectTitle} accessibilityRole="header">
            {subject}
          </Text>
          <View style={styles.tiles}>
            {views.map((v) => {
              const to = plateTarget(v);
              const empty = !drawable.has(v.key);
              const line = empty ? 'Nothing to draw yet' : (tileLine[v.key] ?? v.description);
              return (
                <Pressable
                  key={v.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${v.label}. ${line}`}
                  disabled={to === null}
                  onPress={() => to !== null && router.navigate(to as never)}
                  style={({ pressed }) => [styles.tile, { width: tileWidth }, empty && styles.dim, pressed && { borderColor: colors.gold }]}
                >
                  <Icon name={(viewIcon[v.key] ?? 'chart-box-outline') as IconName} size={22} color={empty ? colors.muted : colors.gold} />
                  <Text style={[styles.tileName, empty && { color: colors.muted }]} numberOfLines={2}>
                    {v.label}
                  </Text>
                  <Text style={styles.tileLine} numberOfLines={2}>
                    {line}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {parts.length === 0 && <Muted>Every view is turned off in this novel. Turn some on to see your records drawn.</Muted>}
      {parts.length > 0 && shown.length === 0 && (
        <View style={styles.none}>
          <Muted>Nothing to draw yet. Add characters, events or places and the views fill in.</Muted>
          <OutlineButton label={`Show all ${parts.length}`} compact onPress={() => setShowAll(true)} style={styles.start} />
        </View>
      )}
      {managing && blocked === null && (
        <Sheet visible onClose={() => setManaging(false)} title={manageWords.title} footer={<GoldButton label={manageWords.done} onPress={() => setManaging(false)} style={styles.flex} />}>
          <Muted>{manageWords.intro}</Muted>
          {visualViews.filter(isBuilt).map((v) => (
            <View key={v.key} style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={styles.switchTitle}>{v.label}</Text>
                <Muted numberOfLines={3}>{v.description}</Muted>
              </View>
              <Switch
                value={isViewOn(off, v.key)}
                onValueChange={(on) => {
                  if (on) {
                    const r = turnOn(off, v.key);
                    setOff(r.off);
                    if (r.alsoOn.length > 0) toast(manageWords.turnedOn(v.label, r.alsoOn.map(viewLabel)));
                    return;
                  }
                  const r = turnOff(off, [v.key]);
                  if (r.blocked.length === 0) setOff(r.off);
                  else setBlocked(r.blocked[0]);
                }}
                trackColor={{ true: colors.gold, false: colors.border }}
                thumbColor={colors.text}
                accessibilityLabel={v.label}
              />
            </View>
          ))}
        </Sheet>
      )}
      {blocked !== null && (
        <Sheet visible onClose={() => setBlocked(null)} title={manageWords.stays(viewLabel(blocked.key))}>
          <Text style={styles.text}>
            {manageWords.staysWhy(
              viewLabel(blocked.key),
              blocked.by.map((b) => ({ label: viewLabel(b.key), why: b.why })),
            )}
          </Text>
          <View style={styles.row}>
            <OutlineButton label={manageWords.keep(viewLabel(blocked.key))} compact tone="muted" onPress={() => setBlocked(null)} />
            <GoldButton
              label={manageWords.offAll([...blocked.by.map((b) => viewLabel(b.key)), viewLabel(blocked.key)])}
              compact
              onPress={() => {
                setOff(turnOff(off, [blocked.key, ...blocked.by.map((b) => b.key)]).off);
                setBlocked(null);
              }}
            />
          </View>
        </Sheet>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  start: { alignSelf: 'flex-start' },
  body: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
  head: { gap: space.xs },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  segment: { flexDirection: 'row', flexShrink: 1, borderRadius: radius.chip, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md },
  optionOn: { backgroundColor: colors.elevated },
  chipText: { fontFamily: fonts.ui, fontSize: 13.5, color: colors.text },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.xs },
  linkText: { fontFamily: fonts.ui, fontSize: 13.5, color: colors.gold },
  none: { gap: space.sm },
  subject: { gap: space.sm },
  subjectTitle: { fontFamily: fonts.ui, fontSize: 14, fontWeight: '600', color: colors.gold },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { minHeight: 96, padding: space.md, gap: 4, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.edge, backgroundColor: tints.panel },
  dim: { backgroundColor: 'transparent' },
  tileName: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '600', color: colors.text },
  tileLine: { fontFamily: fonts.ui, fontSize: 12.5, lineHeight: 16, color: colors.muted },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  switchTitle: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '600', color: colors.text },
  text: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
});
