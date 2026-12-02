// The group editor of a system's page, shown alone in a Sheet, and `typed`, the autosave helper the other sheets share
// (ItemSheet.tsx, PartSheets.tsx). The pure parts are src/domain/systems/screens/systemsPage.ts.

import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import type { StoryModel } from '../../domain/model/storyModel';
import type { SystemBlueprint } from '../../domain/records/system';
import { worldTypeOf } from '../../domain/systems/skillTies';
import type { SystemChanges } from '../../domain/systems/systemChanges';
import { patched } from '../../domain/systems/screens/parts';
import { editList, groupBox, kitsWords, laterKey } from '../../domain/systems/screens/systemsPage';
import { Sheet } from '../dialogs';
import { OutlineButton } from '../kit';
import { SavedText } from '../organize/parts';
import { TypePicker } from '../organize/TypePicker';
import { colors, fonts, space } from '../theme';
import type { OpenSystems } from './useSystems';

type Change = (c: SystemChanges) => void;
type Part = { sys: OpenSystems; system: SystemBlueprint };

/** Saves a typed change through autosave (nothing when the change is refused before it is made, a blank name). */
export const typed = (sys: OpenSystems, key: string, change: Change | null) => {
  if (change) sys.later(key, change);
};

/** The World types to pick from, and how many entries each holds (what TypePicker shows). */
export function typePickerData(model: StoryModel) {
  const counts = new Map<string, number>();
  for (const e of model.entries.values()) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  return { kinds: [...model.categories.values()].filter((c) => !c.archived), counts };
}

export function GroupEditor({ sys, system, model, id, onRemove }: Part & { model: StoryModel; id: string; onRemove: (box: ReturnType<typeof groupBox>) => void }) {
  const [picking, setPicking] = useState(false);
  const g = system.groupList.find((x) => x.id === id);
  if (!g) return null;
  const box = groupBox(system, g.id);
  const stored = typeof g.raw['worldType'] === 'string' ? g.raw['worldType'] : null;
  const typeKey = worldTypeOf(system, g, [...model.categories.values()]);
  const typeName = typeKey === null ? null : (model.categories.get(typeKey)?.name ?? null);
  const setType = (key: string | null) => sys.now((c) => c.setGroupWorldType(system.id, g.id, key));
  const { kinds, counts } = typePickerData(model);
  return (
    <View style={styles.gapSm}>
      <SavedText
        label={kitsWords.groupName}
        value={box.name}
        onSave={(v) => {
          if (v.trim().length > 0) sys.later(laterKey(system.id, 'group', g.id), editList(system.id, 'groups', (all) => patched(all, g.id, { name: v.trim() })));
        }}
      />
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>{kitsWords.single}</Text>
        <Switch
          value={box.single}
          onValueChange={(v) => sys.now(editList(system.id, 'groups', (all) => patched(all, g.id, { single: v })))}
          trackColor={{ true: colors.gold, false: colors.border }}
          thumbColor={colors.text}
          accessibilityLabel={`${box.name}: ${kitsWords.single}`}
        />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>{kitsWords.leveled}</Text>
        <Switch
          value={box.leveled}
          onValueChange={(v) => sys.now(editList(system.id, 'groups', (all) => patched(all, g.id, { leveled: v })))}
          trackColor={{ true: colors.gold, false: colors.border }}
          thumbColor={colors.text}
          accessibilityLabel={`${box.name}: ${kitsWords.leveled}`}
        />
      </View>
      <View style={styles.gapXs}>
        <Text style={styles.label}>World type</Text>
        <View style={styles.typeRow}>
          <Text style={styles.switchText}>{typeName ?? 'Not linked'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Change the World type of ${box.name}`} onPress={() => setPicking(true)} style={styles.change}>
            <Text style={styles.changeText}>Change</Text>
          </Pressable>
          {stored !== null && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Unlink ${box.name} from World`} onPress={() => setType(null)} style={styles.change}>
              <Text style={styles.changeText}>Unlink</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.helper}>{typeName === null ? 'Link a type so things in this group can be added to World.' : `Things in this group are added to World as ${typeName}.`}</Text>
      </View>
      {picking && (
        <Sheet visible title="Which World type?" onClose={() => setPicking(false)}>
          <TypePicker
            kinds={kinds}
            counts={counts}
            value={typeKey}
            onPick={(key) => {
              setPicking(false);
              setType(key);
            }}
          />
        </Sheet>
      )}
      <OutlineButton label={box.removeLabel} icon="delete-outline" compact tone="danger" accessibilityLabel={box.removeSemantics} onPress={() => onRemove(box)} style={styles.start} />
    </View>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  gapSm: { gap: space.sm },
  gapXs: { gap: space.xs },
  label: { fontFamily: fonts.ui, fontSize: 14, fontWeight: '600', color: colors.muted },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 44 },
  change: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  changeText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '600', color: colors.gold },
  helper: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.muted },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  switchText: { flex: 1, fontFamily: fonts.ui, fontSize: 14.5, color: colors.text },
});
