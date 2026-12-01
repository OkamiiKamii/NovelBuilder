// SETTINGS (FEATURES.md section 5, laid out as the owner's mock-up): a compact writer rank, then rows in groups: the
// open novel, your work, help, privacy and data, about.

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackupService } from '../data/backupService';
import { shareTextFile } from '../data/files';
import { addSampleNovel, sampleNovelTitle } from '../data/sampleNovel';
import { openNovelSettingKey } from '../data/settingsStore';
import { readReminder, reminderLabel, reminderSetting } from '../domain/goals/reminder';
import { firstLetterChoices, writingFonts } from '../domain/writingPrefs';
import { useWritingPrefs } from './write/deskState';
import { Muted } from './kit';
import { useLibrary, useLibraryRevision } from './LibraryContext';
import { SavePill } from './SavePill';
import { openTutorial } from './search/opener';
import { RankCard } from './settings/RankSheet';
import { InfoRow, NavRow, SettingsGroup, SwitchRow } from './settings/SettingsRows';
import { colors, fonts, sizeClassOf, space } from './theme';
import { useToast } from './toast';
import { tutorialShownKey } from './tutorial/TutorialSheet';

export function SettingsScreen() {
  const lib = useLibrary();
  const revision = useLibraryRevision();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const phone = sizeClassOf(width) === 'compact';
  const [path, setPath] = useState(false);
  const tutorialOn = lib.settings.read(tutorialShownKey) !== false;

  const { open, points } = useMemo(() => {
    const id = lib.settings.read(openNovelSettingKey);
    return {
      open: typeof id === 'string' ? lib.library.novel(id) : null,
      points: lib.restorePoints.list(),
    };
    // revision: read again after every write.
  }, [lib, revision]);

  const [prefs] = useWritingPrefs();
  const reminder = readReminder(lib.settings.read(reminderSetting));
  const writingNote = [
    `${writingFonts.find((f) => f.key === prefs.font)?.label ?? ''} ${prefs.fontSize}`,
    prefs.setLikeABook ? `Big first letter: ${(firstLetterChoices.find((c) => c.value === prefs.firstLetter)?.label ?? '').toLowerCase()}` : null,
    reminder ? `Nudge at ${reminderLabel(reminder)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const count =`${points.length} restore ${points.length === 1 ? 'point' : 'points'}`;
  const fail = (e: unknown) => toast(`${e instanceof Error ? e.message : String(e)}. Nothing was changed.`, { error: true });
  // The same write as the tutorial's own switch (TutorialSheet.tsx).
  const setTutorial = (v: boolean) => {
    lib.saves.saveNow(`setting:${tutorialShownKey}`, () => {
      lib.settings.write(tutorialShownKey, v);
      lib.novels.touchSettings();
    });
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={{
        paddingTop: insets.top + space.md,
        paddingBottom: (phone ? 0 : insets.bottom) + space.xl,
        paddingHorizontal: phone ? space.md : space.xl,
      }}
    >
      <Text style={styles.title} accessibilityRole="header">
        Settings
      </Text>
      <RankCard />

      {open && (
        <SettingsGroup title={open.title || 'Untitled novel'}>
          <NavRow
            icon="book-open-page-variant-outline"
            label="Book details"
            note="Title, author, blurb, cover"
            first
            onPress={() => router.navigate('/write/book')}
          />
          <NavRow
            icon="content-save-outline"
            label="Save a backup"
            note="Share a copy of this novel as a file"
            chevron={false}
            onPress={() => shareTextFile(BackupService.fileNameFor(open.title), lib.backups.exportBackup(open.id)).catch(fail)}
          />
          <NavRow
            icon="close"
            label="Close novel"
            chevron={false}
            onPress={() => {
              lib.saves.saveNow(`setting:${openNovelSettingKey}`, () => lib.settings.write(openNovelSettingKey, null));
              router.navigate('/');
            }}
          />
        </SettingsGroup>
      )}

      <SettingsGroup title="WRITING">
        <NavRow icon="text-box-edit-outline" label="Writing & reminders" note={writingNote} first onPress={() => router.navigate('/settings/writing')} />
      </SettingsGroup>

      <SettingsGroup title="YOUR WORK">
        <NavRow icon="restore" label="Backups & restore points" note={count} first onPress={() => router.navigate('/settings/backups')} />
        <NavRow
          icon="swap-vertical"
          label="Import & export"
          note="Bring a book in, or take a copy out"
          onPress={() => router.navigate('/settings/import-export')}
        />
        <NavRow
          icon="book-plus-outline"
          label="Add the sample novel"
          note={`“${sampleNovelTitle}”, a short book to try things on`}
          chevron={false}
          onPress={() => {
            try {
              const file: unknown = require('../../assets/sample/the-drowned-road.novel.json');
              addSampleNovel(lib.novels, file, Date.now(), lib.library.uniqueTitle(sampleNovelTitle));
              toast('The sample novel is in your library');
            } catch (e) {
              fail(e);
            }
          }}
        />
      </SettingsGroup>

      <SettingsGroup title="HELP">
        <NavRow icon="help-circle-outline" label="Tutorial" first onPress={openTutorial} />
        <SwitchRow
          icon="lifebuoy"
          label="Show the tutorial button"
          note={tutorialOn ? 'Help in Write, Organize and Analytics' : 'Hidden. Open it from here any time.'}
          value={tutorialOn}
          onChange={setTutorial}
        />
      </SettingsGroup>

      <SettingsGroup title="PRIVACY & DATA">
        <InfoRow icon="content-save-check-outline" first>
          <SavePill compact />
        </InfoRow>
        <InfoRow icon="shield-lock-outline">
          <Muted>No account, no cloud, no AI. Everything stays on this phone.</Muted>
        </InfoRow>
        <NavRow
          icon="database-outline"
          label="Library file"
          value={path ? 'Hide' : 'Show path'}
          expanded={path}
          chevron={false}
          onPress={() => setPath(!path)}
        />
        {path && (
          <View style={styles.pathBox}>
            <Text style={styles.path} selectable>
              {lib.db.location ?? 'In memory'}
            </Text>
          </View>
        )}
      </SettingsGroup>

      <SettingsGroup title="ABOUT">
        <InfoRow icon="information-outline" first>
          <Text style={styles.line}>Scriptor 0.1</Text>
          <Muted>The React Native version of Novel Builder · Look: System Monolith, Outfit & Merriweather</Muted>
        </InfoRow>
        <InfoRow icon="format-font">
          <Muted>Typefaces: Outfit, Merriweather, Cinzel and JetBrains Mono (SIL Open Font License).</Muted>
        </InfoRow>
      </SettingsGroup>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: 20, color: colors.text, marginBottom: space.md },
  line: { fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  pathBox: { paddingHorizontal: space.md, paddingBottom: space.md, paddingLeft: space.md + 22 + space.md },
  path: { fontFamily: fonts.numbers, fontSize: 12, color: colors.muted },
});
