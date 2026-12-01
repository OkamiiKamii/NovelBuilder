// WRITING & REMINDERS (Settings): the page's look, two switches for while writing, and the daily habit. Every choice is the
// one the Write desk already keeps (write/deskState.ts), so changing it here changes the Desk and back.

import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openNovelSettingKey } from '../../data/settingsStore';
import { nudgesKey } from '../../domain/desk/nudges';
import { freshInkKey } from '../../domain/desk/freshInk';
import { readReminder, reminderChoices, reminderLabel, reminderSetting, type ReminderTime } from '../../domain/goals/reminder';
import { rememberAnalyticsTab } from '../analytics/AnalyticsScreen';
import { Chip, Icon, Muted } from '../kit';
import { useLibrary, useLibraryRevision } from '../LibraryContext';
import { setReminder } from '../reminders';
import { colors, fonts, space } from '../theme';
import { useToast } from '../toast';
import { atmospheres, type AtmosphereKey, WritingSettingsBody } from '../write/DeskSheets';
import { useDeskChoice, useDeskSetting, useWritingPrefs } from '../write/deskState';
import { NavRow, SettingsGroup, SwitchRow } from './SettingsRows';

export function WritingScreen() {
  const lib = useLibrary();
  const revision = useLibraryRevision();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [prefs, change, form] = useWritingPrefs();
  const [atmosphere, setAtmosphere] = useDeskChoice<AtmosphereKey>('write.atmosphere', atmospheres.map((a) => a.key), 'none');
  const [freshInk, setFreshInk] = useDeskSetting(freshInkKey, true);
  const [nudges, setNudges] = useDeskSetting(nudgesKey, true);
  const [typewriter, setTypewriter] = useDeskSetting('write.typewriter', true);

  const { reminder, openNovel, daily } = useMemo(() => {
    const id = lib.settings.read(openNovelSettingKey);
    const isOpen = typeof id === 'string' && lib.library.novel(id) !== null;
    return {
      reminder: readReminder(lib.settings.read(reminderSetting)),
      openNovel: isOpen,
      daily: isOpen ? lib.manuscript.wordGoals(id as string).daily : null,
    };
    // revision: read again after every write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, revision]);

  const remind = (time: ReminderTime | null) => void setReminder(lib, time, toast);
  const isAt = (t: ReminderTime) => reminder !== null && reminder.hour === t.hour && reminder.minute === t.minute;
  // A time chosen elsewhere that is none of the three still shows, so the row never reads "Off" by mistake.
  const custom = reminder !== null && !reminderChoices.some((c) => isAt(c.time));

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
          Writing & reminders
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]} keyboardShouldPersistTaps="handled">
        <SettingsGroup title="THE PAGE">
          <View style={styles.pad}>
            <WritingSettingsBody
              prefs={prefs}
              onChange={change}
              atmosphere={atmosphere}
              onAtmosphere={setAtmosphere}
              freshInk={freshInk}
              onFreshInk={setFreshInk}
            />
            {form === 'phone' && <Muted>On this phone. A tablet or a computer keeps its own page.</Muted>}
          </View>
        </SettingsGroup>

        <SettingsGroup title="WHILE WRITING">
          <SwitchRow
            first
            icon="lightbulb-on-outline"
            label="Stuck? nudges"
            note="A gentle line if you stop for a while"
            value={nudges}
            onChange={setNudges}
          />
          <SwitchRow
            icon="keyboard-outline"
            label="Typewriter in focus"
            note="Keeps the line you are writing in the middle"
            value={typewriter}
            onChange={setTypewriter}
          />
        </SettingsGroup>

        <SettingsGroup title="DAILY HABIT">
          <View style={styles.pad}>
            <View style={styles.nudgeHead}>
              <View style={styles.flex}>
                <Text style={styles.name}>Daily nudge</Text>
                <Muted>A reminder to sit down and write, never on a day you have written</Muted>
              </View>
              <Text style={styles.value}>{reminder ? reminderLabel(reminder) : 'Off'}</Text>
            </View>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Daily nudge time">
              {reminderChoices.map((c) => (
                <Chip
                  key={c.label}
                  label={`${c.label} · ${reminderLabel(c.time)}`}
                  selected={isAt(c.time)}
                  onPress={() => !isAt(c.time) && remind(c.time)}
                />
              ))}
              {custom && <Chip label={reminderLabel(reminder)} selected onPress={() => undefined} />}
              <Chip label="Off" selected={reminder === null} onPress={() => reminder !== null && remind(null)} />
            </View>
          </View>
          {openNovel && (
            <NavRow
              icon="target"
              label="Daily goal"
              note="Set in Analytics, under Goals & deadlines"
              value={daily ? `${daily.toLocaleString('en-US')} words a day` : 'Not set'}
              onPress={() => {
                // The Goals page is state inside the Analytics screen, so this opens Today, where "Goals & deadlines" is.
                rememberAnalyticsTab('progress');
                router.navigate('/analytics');
              }}
            />
          )}
        </SettingsGroup>
      </ScrollView>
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
  body: { paddingHorizontal: space.md },
  pad: { padding: space.md, gap: space.sm },
  nudgeHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  value: { fontFamily: fonts.numbers, fontSize: 14, color: colors.gold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
