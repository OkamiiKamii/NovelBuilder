// The group editor of a system's page, shown alone in a Sheet, and `typed`, the autosave helper the other sheets share
// (ItemSheet.tsx, PartSheets.tsx). The pure parts are src/domain/systems/screens/systemsPage.ts.

import { StyleSheet, Switch, Text, View } from 'react-native';

import type { SystemBlueprint } from '../../domain/records/system';
import type { SystemChanges } from '../../domain/systems/systemChanges';
import { patched } from '../../domain/systems/screens/parts';
import { editList, groupBox, kitsWords, laterKey } from '../../domain/systems/screens/systemsPage';
import { OutlineButton } from '../kit';
import { SavedText } from '../organize/parts';
import { colors, fonts, space } from '../theme';
import type { OpenSystems } from './useSystems';

type Change = (c: SystemChanges) => void;
type Part = { sys: OpenSystems; system: SystemBlueprint };

/** Saves a typed change through autosave (nothing when the change is refused before it is made, a blank name). */
export const typed = (sys: OpenSystems, key: string, change: Change | null) => {
  if (change) sys.later(key, change);
};

export function GroupEditor({ sys, system, id, onRemove }: Part & { id: string; onRemove: (box: ReturnType<typeof groupBox>) => void }) {
  const g = system.groupList.find((x) => x.id === id);
  if (!g) return null;
  const box = groupBox(system, g.id);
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
      <OutlineButton label={box.removeLabel} icon="delete-outline" compact tone="danger" accessibilityLabel={box.removeSemantics} onPress={() => onRemove(box)} style={styles.start} />
    </View>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  gapSm: { gap: space.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  switchText: { flex: 1, fontFamily: fonts.ui, fontSize: 14.5, color: colors.text },
});
