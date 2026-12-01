// BACKUPS & RESTORE POINTS (Settings): save a backup of the open novel, and bring a novel back from a restore point.
// Restoring always asks first; the data calls are the ones Settings used before.

import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackupService } from '../../data/backupService';
import type { RestorePoint } from '../../data/draftStore';
import { shareTextFile } from '../../data/files';
import { openNovelSettingKey } from '../../data/settingsStore';
import { Sheet } from '../dialogs';
import { GoldButton, Icon, Muted, OutlineButton, Panel } from '../kit';
import { useLibrary, useLibraryRevision } from '../LibraryContext';
import { colors, fonts, space } from '../theme';
import { useToast } from '../toast';

const dateTime = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const when = (ms: number) => dateTime.format(new Date(ms));

export function BackupsScreen() {
  const lib = useLibrary();
  const revision = useLibraryRevision();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [pick, setPick] = useState<RestorePoint | null>(null);

  const { open, groups } = useMemo(() => {
    const id = lib.settings.read(openNovelSettingKey);
    const byNovel = new Map<string, { title: string; points: RestorePoint[] }>();
    // The list arrives newest first, so each group's first point names it.
    for (const p of lib.restorePoints.list()) {
      const g = byNovel.get(p.projectId);
      if (g) g.points.push(p);
      else byNovel.set(p.projectId, { title: p.title, points: [p] });
    }
    return { open: typeof id === 'string' ? lib.library.novel(id) : null, groups: [...byNovel.entries()] };
    // revision: read again after every write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, revision]);
  // restore() keeps the stored novel as a restore point first; with none stored there is nothing to keep.
  const pickIsOnShelf = pick ? lib.library.novel(pick.projectId) !== null : false;

  const fail = (e: unknown) => toast(`${e instanceof Error ? e.message : String(e)}. Nothing was changed.`, { error: true });
  // One restore per confirmation, however fast the button is pressed twice.
  const busy = useRef(false);
  const restore = () => {
    if (!pick || busy.current) return;
    busy.current = true;
    const onShelf = pickIsOnShelf;
    try {
      lib.backups.restore(pick.id);
      toast(
        onShelf
          ? `Restored “${pick.title}”. The version it replaced is kept as a restore point.`
          : `Restored “${pick.title}”. It is back in your library.`,
      );
    } catch (e) {
      fail(e);
    }
    setPick(null);
    busy.current = false;
  };

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.head}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Settings"
          onPress={() => (router.canGoBack() ? router.back() : router.navigate('/settings'))}
          style={styles.back}
        >
          <Icon name="chevron-left" size={24} />
          <Text style={styles.backText}>Settings</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Backups & restore points
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]}>
        <Muted>A restore point is a copy kept on this phone before a novel is deleted, replaced or restored. The newest {lib.restorePoints.keepPerNovel} of each novel.</Muted>

        {open && (
          <Panel>
            <GoldButton
              label={`Save a backup of ${open.title || 'Untitled novel'}`}
              icon="content-save-outline"
              onPress={() => shareTextFile(BackupService.fileNameFor(open.title), lib.backups.exportBackup(open.id)).catch(fail)}
            />
          </Panel>
        )}

        <Text style={styles.label}>RESTORE POINTS</Text>
        {groups.length === 0 ? (
          <Muted>None yet. A restore point is made automatically before anything replaces a novel.</Muted>
        ) : (
          groups.map(([projectId, g]) => (
            <Panel key={projectId} style={styles.group}>
              <View style={styles.groupHead}>
                <Text style={styles.novel} accessibilityRole="header">
                  {g.title || 'Untitled novel'}
                </Text>
                <Muted>{g.points.length} of {lib.restorePoints.keepPerNovel} kept</Muted>
              </View>
              {g.points.map((p) => (
                <View key={p.id} style={styles.line}>
                  <View style={styles.flex}>
                    <Text style={styles.reason}>{p.reason}</Text>
                    <Text style={styles.date}>{when(p.createdAt)}</Text>
                  </View>
                  <OutlineButton
                    label="Restore…"
                    accessibilityLabel={`Restore ${g.title || 'Untitled novel'}, ${p.reason}, ${when(p.createdAt)}`}
                    onPress={() => setPick(p)}
                  />
                </View>
              ))}
            </Panel>
          ))
        )}
      </ScrollView>

      <Sheet
        visible={pick !== null}
        onClose={() => setPick(null)}
        title="Restore this copy?"
        footer={
          <>
            <OutlineButton label="Cancel" tone="muted" onPress={() => setPick(null)} style={styles.flex} />
            <GoldButton label="Restore" onPress={restore} style={styles.flex} />
          </>
        }
      >
        {pick && (
          <Text style={styles.message}>
            Restore ‘{pick.title || 'Untitled novel'}’ to {when(pick.createdAt)}?{' '}
            {pickIsOnShelf
              ? 'The version you have now is kept as a restore point first.'
              : 'It is not in your library now, so it will be added back.'}
          </Text>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  flex: { flex: 1 },
  head: { paddingHorizontal: space.sm, paddingBottom: space.sm },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 48, paddingRight: space.md },
  backText: { fontFamily: fonts.ui, fontSize: 15, color: colors.gold },
  title: { fontFamily: fonts.display, fontSize: 20, color: colors.text, paddingHorizontal: space.sm },
  body: { padding: space.md, gap: space.md },
  label: { fontFamily: fonts.ui, fontSize: 12, letterSpacing: 1.4, color: colors.muted, marginTop: space.sm },
  group: { padding: 0, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm, padding: space.md },
  novel: { flex: 1, fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  reason: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  date: { fontFamily: fonts.numbers, fontSize: 12, color: colors.muted },
  message: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 24, color: colors.text },
});
