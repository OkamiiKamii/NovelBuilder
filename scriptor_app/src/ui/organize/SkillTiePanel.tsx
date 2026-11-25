// The two World entry panels of a system link, for an entry of any type: "From <system>" on a linked entry (what the
// system says about it, who holds it, Open in the system, Untie) and "Link to a system" on an unlinked one (tie it to an
// existing item of its type, or add it to a linked group). The logic is src/domain/systems/skillTies.ts; the changes are
// systemChanges.ts.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { characterPath } from '../../domain/characters/screens/create';
import { abilityId } from '../../domain/model/entityRef';
import type { StoryModel } from '../../domain/model/storyModel';
import type { Entry } from '../../domain/records/entry';
import { type SkillTie, groupsForType, untiedItems } from '../../domain/systems/skillTies';
import { systemsPath } from '../../domain/systems/screens/systemsPage';
import { ActionSheet, ConfirmDelete } from '../dialogs';
import { GoldButton, Muted, OutlineButton, Panel } from '../kit';
import { colors, fonts, space } from '../theme';
import { useToast } from '../toast';
import type { OpenSystems } from '../systems/useSystems';
import { ChooserField } from './parts';
import { linkWords, manySystems, skillChoiceLabel, tieChooserLabel, tieWords, undoTie } from './skillTieWords';

/** "From <system>": the system's side of a linked entry. */
export function FromSystemPanel({ sys, entry, tie }: { sys: OpenSystems; entry: Entry; tie: SkillTie }) {
  const router = useRouter();
  const toast = useToast();
  const [untying, setUntying] = useState(false);
  return (
    <Panel style={styles.panel}>
      <Text style={styles.kicker}>{tieWords.from(tie.system.name).toUpperCase()}</Text>
      {tie.oneAtATime && <Muted>{linkWords.oneAtATime(tie.groupName)}</Muted>}
      {tie.rank !== null && <Text style={styles.text}>{`Rank ${tie.rank}`}</Text>}
      {tie.boosts.map((b, i) => (
        <Text key={`b${i}`} style={styles.text}>
          {linkWords.grants(b)}
        </Text>
      ))}
      {tie.cost.map((c, i) => (
        <Text key={`c${i}`} style={styles.text}>
          {c}
        </Text>
      ))}
      {tie.cooldown.length > 0 && <Text style={styles.text}>{tie.cooldown}</Text>}
      <Text style={styles.label}>{tieWords.heldBy.toUpperCase()}</Text>
      {tie.holders.length === 0 && <Muted>{tieWords.noneYet}</Muted>}
      {tie.holders.map((h) => (
        <Pressable
          key={h.entryId}
          accessibilityRole="button"
          accessibilityLabel={h.name}
          onPress={() => router.navigate(characterPath(h.entryId) as never)}
          style={({ pressed }) => [styles.holder, pressed && { backgroundColor: colors.elevated }]}
        >
          <Text style={styles.holderName} numberOfLines={2}>
            {h.name}
          </Text>
        </Pressable>
      ))}
      <OutlineButton
        label={tieWords.openIn(tie.system.name)}
        icon="open-in-new"
        onPress={() => router.navigate(systemsPath({ systemId: tie.system.id, itemId: tie.item.id }) as never)}
        style={styles.start}
      />
      <OutlineButton label={tieWords.untie} icon="link-variant-off" compact tone="muted" onPress={() => setUntying(true)} style={styles.start} />
      <ConfirmDelete
        visible={untying}
        title={linkWords.untieTitle}
        message={tieWords.untieMessage(entry.name, tie.item.name, tie.system.name)}
        confirmLabel={tieWords.untie}
        onConfirm={() => {
          setUntying(false);
          if (sys.now((c) => (c.untieSkill(entry.id), true))) toast(tieWords.untied);
        }}
        onClose={() => setUntying(false)}
      />
    </Panel>
  );
}

/** "Link to a system": an unlinked entry, tied to an existing item of its type or added to a linked group. Nothing when
 * its type has neither. */
export function TieToSystemPanel({ sys, model, entry }: { sys: OpenSystems; model: StoryModel; entry: Entry }) {
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const items = untiedItems(model, entry.category);
  const groups = groupsForType(model, entry.category);
  if (items.length === 0 && groups.length === 0) return null;
  const withSystem = manySystems(items);
  const add = (g: (typeof groups)[number]) => {
    if (sys.now((c) => c.logInSystem(entry.id, g.system.id, g.group.id)) !== undefined) toast(tieWords.logged(g.system.name));
  };
  const addLabel = (g: (typeof groups)[number]) => linkWords.addTo(g.group.name, g.system.name);
  return (
    <Panel style={styles.panel}>
      <Text style={styles.kicker}>{linkWords.title.toUpperCase()}</Text>
      {items.length > 0 && (
        <ChooserField
          label={tieChooserLabel(items)}
          value=""
          choices={[{ value: '', label: tieWords.none }, ...items.map((a) => ({ value: abilityId(a.system.id, a.item.id), label: skillChoiceLabel(a, withSystem) }))]}
          helper={tieWords.chooserHelper}
          onChoose={(id) => {
            const a = items.find((s) => abilityId(s.system.id, s.item.id) === id);
            // The entry takes the item's name; Undo gives back the one it had.
            const old = entry.name;
            if (a && sys.now((c) => (c.tieSkill(entry.id, id), true))) {
              toast(tieWords.tied(a.system.name), { action: { label: tieWords.undo, run: () => void sys.now(undoTie(entry.id, old)) } });
            }
          }}
        />
      )}
      {groups.length > 0 && (
        <GoldButton label={groups.length === 1 ? addLabel(groups[0]!) : linkWords.addToWhich} icon="plus" onPress={() => (groups.length === 1 ? add(groups[0]!) : setPicking(true))} style={styles.start} />
      )}
      <ActionSheet
        visible={picking}
        title={linkWords.addToWhich}
        actions={groups.map((g) => ({ label: addLabel(g), icon: 'plus', onPress: () => add(g) }))}
        onClose={() => setPicking(false)}
      />
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space.sm },
  start: { alignSelf: 'flex-start' },
  kicker: { fontFamily: fonts.ui, fontSize: 12, letterSpacing: 1.6, color: colors.gold },
  label: { fontFamily: fonts.ui, fontSize: 12, letterSpacing: 1.2, color: colors.muted },
  text: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, color: colors.text },
  holder: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm, borderRadius: 4 },
  holderName: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '700', color: colors.gold },
});
