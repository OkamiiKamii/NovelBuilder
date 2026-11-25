// The editor of one item of a system (a skill, a job, a title…), shown alone in a Sheet. Plain words, top to bottom:
// name, rank, what it does, what it costs, a fold of rarer options, the World link, and move / delete.

import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { worldEntryPath } from '../../domain/codex/screens/entryPage';
import { newId } from '../../domain/ids';
import { abilityId } from '../../domain/model/entityRef';
import type { StoryModel } from '../../domain/model/storyModel';
import type { SysItem, SystemBlueprint } from '../../domain/records/system';
import { addRankBoost, boostLines } from '../../domain/systems/screens/outline';
import {
  addCost,
  addModifier,
  editCost,
  editModifier,
  itemEdit,
  itemEditor,
  laterKey,
  moveIn,
  removeCost,
  removeModifier,
} from '../../domain/systems/screens/systemsPage';
import { formatBase } from '../../domain/systems/screens/parts';
import { entryForAbility, loggable, worldTypeOf } from '../../domain/systems/skillTies';
import { Sheet } from '../dialogs';
import { Icon, type IconName, Muted } from '../kit';
import { ChooserField, SavedText } from '../organize/parts';
import { TypePicker } from '../organize/TypePicker';
import { colors, fonts, radius, space } from '../theme';
import { useToast } from '../toast';
import { FormulaBox } from './PartSheets';
import { typed, typePickerData } from './SystemEditors';
import type { OpenSystems } from './useSystems';

const power = (p: number | null) => (p === null ? null : `×${formatBase(p)}`);

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

/** A tappable sentence that opens its fields beneath it. */
function FoldRow({ text, note, open, onToggle, children }: { text: string; note?: string | null; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={styles.fold}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${text}. ${open ? 'Close' : 'Edit'}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [styles.foldHead, pressed && { backgroundColor: colors.border }]}
      >
        <View style={styles.flex}>
          <Text style={styles.sentence}>{text}</Text>
          {note ? <Text style={styles.warn}>{note}</Text> : null}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-right'} size={18} color={colors.muted} />
      </Pressable>
      {open && <View style={styles.foldBody}>{children}</View>}
    </View>
  );
}

function Pill({ label, on, onPress, mono, hint }: { label: string; on: boolean; onPress: () => void; mono?: boolean; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, mono && styles.pillRank, on && styles.pillOn, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.pillText, mono && { fontFamily: fonts.numbers }, on && { color: colors.onGold, fontWeight: '600' }]}>{label}</Text>
    </Pressable>
  );
}

function ToolButton({ label, icon, onPress, disabled, danger }: { label: string; icon: IconName; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, danger && { borderColor: colors.danger }, disabled && { opacity: 0.4 }, pressed && { backgroundColor: colors.border }]}
    >
      <Icon name={icon} size={16} color={color} />
      <Text style={[styles.toolText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function ItemEditor({ sys, system, model, item, onRemove }: { sys: OpenSystems; system: SystemBlueprint; model: StoryModel; item: SysItem; onRemove: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [more, setMore] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const id = abilityId(system.id, item.id);
  const entry = entryForAbility(model, id);
  const group = system.groupList.find((g) => g.id === item.groupId);
  const typeKey = group ? worldTypeOf(system, group, [...model.categories.values()]) : null;
  const typeName = typeKey === null ? null : (model.categories.get(typeKey)?.name ?? null);
  const ed = itemEditor(system, item);
  const key = (field: string) => laterKey(system.id, 'item', item.id, field);
  const save = (field: Parameters<typeof itemEdit>[2]) => (v: string) => typed(sys, key(field), itemEdit(system.id, item.id, field, v));
  const toggle = (what: string) => setOpenId((cur) => (cur === what ? null : what));

  const lines = boostLines(system, item);
  const rank = system.rankName(item);
  const ownPower = system.rankPower(item);
  const single = system.groupList.find((g) => g.id === item.groupId)?.single ?? false;
  const stats = system.variables.filter((v) => v.kind === 'number');
  const targetName = (k: string | null) => ed.targets.find((t) => t.value === k)?.label ?? 'a stat';
  const firstKey = ed.targets[0]?.value ?? '';
  const targetChoices = (current: string | null) => [...(current === null ? [{ value: '', label: '—' }] : []), ...ed.targets];

  // Moving swaps with the neighbour in the same group (the list holds every group's items).
  const all = system.items;
  const at = all.findIndex((i) => i.id === item.id);
  const prev = all.slice(0, at).reverse().find((i) => i.groupId === item.groupId);
  const next = all.slice(at + 1).find((i) => i.groupId === item.groupId);
  const move = (to: SysItem | undefined) => to && sys.now(moveIn(system.id, 'items', item.id, all.findIndex((i) => i.id === to.id) - at));

  const rankNote = (byRank: boolean) => (!byRank || ownPower !== null ? null : rank.length === 0 ? 'Choose a rank above for this to work.' : `Rank ${rank} has no power number yet.`);

  return (
    <View style={styles.page}>
      <SavedText label="Name" value={item.name} onSave={save('name')} />

      <View style={styles.block}>
        <Heading>Rank</Heading>
        {system.rankList.length === 0 ? (
          <Muted>This system has no ranks yet. Add some in Ranks on the system page.</Muted>
        ) : (
          <>
            <View style={styles.wrap}>
              <Pill label="No rank" on={ed.rank.value === ''} onPress={() => sys.now(itemEdit(system.id, item.id, 'rankId', '')!)} />
              {system.rankList.map((r) => (
                <Pill
                  key={r.id}
                  mono
                  label={[r.name, power(r.power)].filter((x) => x !== null).join(' ')}
                  hint={`Rank ${r.name}${r.power === null ? ', no power number' : `, power ${power(r.power)}`}`}
                  on={ed.rank.value === r.id}
                  onPress={() => sys.now(itemEdit(system.id, item.id, 'rankId', r.id)!)}
                />
              ))}
            </View>
            {rank.length > 0 && <Muted>{ownPower === null ? `Rank ${rank} has no power number yet. Give it one in Ranks.` : `At rank ${rank} this has a power of ${power(ownPower)}.`}</Muted>}
          </>
        )}
      </View>

      <View style={styles.block}>
        <Heading>What it does</Heading>
        {ed.modifiers.map((m, i) => (
          <FoldRow
            key={m.id}
            text={lines.length === ed.modifiers.length ? lines[i] : m.summary}
            note={rankNote(m.byRank) ?? m.problem}
            open={openId === m.id}
            onToggle={() => toggle(m.id)}
          >
            <ChooserField label="Stat" value={m.target ?? ''} choices={targetChoices(m.target)} onChoose={(v) => sys.now(editModifier(system.id, item.id, m.id, { target: v }))} />
            <ChooserField label="How" value={m.op} choices={ed.ops} onChoose={(v) => sys.now(editModifier(system.id, item.id, m.id, { op: v }))} />
            <ChooserField
              label="Amount"
              value={m.amountMode}
              choices={ed.amountChoices}
              onChoose={(v) => sys.now(editModifier(system.id, item.id, m.id, { byRank: v === 'rank' }))}
            />
            {!m.byRank && (
              <SavedText label={m.valueLabel} value={m.value} placeholder="e.g. 5" onSave={(v) => sys.later(key(`mod:${m.id}`), editModifier(system.id, item.id, m.id, { value: v }))} />
            )}
            {m.preview !== null && <Muted>{m.preview}</Muted>}
            <ToolButton label="Remove this boost" icon="close" onPress={() => sys.now(removeModifier(system.id, item.id, m.id))} />
          </FoldRow>
        ))}
        {ed.modifiers.length === 0 && ed.costs.length === 0 && !single && <Text style={styles.hint}>Boosts nothing yet</Text>}
        {stats.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Boost a stat by its rank"
            accessibilityState={{ expanded: picking }}
            onPress={() => setPicking((p) => !p)}
            style={({ pressed }) => [styles.gold, pressed && { opacity: 0.85 }]}
          >
            <Icon name="plus" size={18} color={colors.onGold} />
            <Text style={styles.goldText}>Boost a stat by its rank</Text>
          </Pressable>
        )}
        {picking && (
          <View style={styles.block}>
            <Muted>Pick the stat it boosts</Muted>
            <View style={styles.wrap}>
              {stats.map((v) => (
                <Pill
                  key={v.id}
                  label={v.name}
                  on={false}
                  onPress={() => {
                    setPicking(false);
                    sys.now(addRankBoost(system.id, item.id, v.key));
                  }}
                />
              ))}
            </View>
          </View>
        )}
        {ed.canAdd && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Another kind of boost"
            onPress={() => {
              const nid = newId();
              sys.now(addModifier(system.id, item.id, firstKey, () => nid));
              setOpenId(nid);
            }}
            style={styles.quiet}
          >
            <Text style={styles.quietText}>Another kind of boost</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.block}>
        <Heading>What it costs</Heading>
        {ed.costs.map((c) => (
          <FoldRow key={c.id} text={`Costs ${c.amount.length > 0 ? c.amount : '…'} ${targetName(c.target)}`} open={openId === c.id} onToggle={() => toggle(c.id)}>
            <ChooserField label="Paid from" value={c.target ?? ''} choices={targetChoices(c.target)} onChoose={(v) => sys.now(editCost(system.id, item.id, c.id, { target: v }))} />
            <SavedText label="How much" value={c.amount} placeholder="e.g. 10" onSave={(v) => sys.later(key(`cost:${c.id}`), editCost(system.id, item.id, c.id, { amount: v }))} />
            <ToolButton label="Remove this cost" icon="close" onPress={() => sys.now(removeCost(system.id, item.id, c.id))} />
          </FoldRow>
        ))}
        {ed.canAdd && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a cost"
            onPress={() => {
              const nid = newId();
              sys.now(addCost(system.id, item.id, firstKey, () => nid));
              setOpenId(nid);
            }}
            style={styles.quiet}
          >
            <Text style={styles.quietText}>Add a cost</Text>
          </Pressable>
        )}
        <SavedText label="Cooldown" value={item.cooldown} placeholder="e.g. once a day" onSave={save('cooldown')} />
      </View>

      <View style={styles.block}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More options"
          accessibilityState={{ expanded: more }}
          onPress={() => setMore((m) => !m)}
          style={styles.moreHead}
        >
          <Text style={styles.moreText}>More options</Text>
          <Icon name={more ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
        </Pressable>
        {more && (
          <View style={styles.block}>
            {ed.parent.options.length > 1 && (
              <ChooserField label="Grows out of" value={ed.parent.value} choices={ed.parent.options} onChoose={(v) => sys.now(itemEdit(system.id, item.id, 'parentId', v)!)} />
            )}
            <FormulaBox
              system={system}
              label="Who can have it"
              placeholder="e.g. level >= 50"
              value={item.requires}
              condition
              helper="Leave empty if anyone can have it. Otherwise write a rule with stat names, like level >= 50."
              onType={save('requires')}
            />
            <SavedText label="Description" value={item.description} placeholder="What it is, in a line or two" multiline onSave={save('description')} />
            <SavedText label="Affinity" value={item.affinity} placeholder="e.g. Fire" onSave={save('affinity')} />
            <SavedText label="Evolution" value={item.evolution} placeholder="e.g. Becomes Inferno after 1,000 uses" onSave={save('evolution')} />
          </View>
        )}
      </View>

      {loggable(system, item) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${entry ? 'Open' : 'Add'} ${item.name} ${entry ? 'in' : 'to'} World`}
          onPress={() => {
            if (entry) router.navigate(worldEntryPath(entry.id) as never);
            else if (typeKey === null) setChoosing(true);
            else if (sys.now((c) => c.logInWorld(id))) toast(`“${item.name}” added to World.`);
          }}
          style={({ pressed }) => [styles.world, !entry && styles.worldNew, pressed && { opacity: 0.85 }]}
        >
          <Icon name="book-open-variant" size={22} color={entry ? colors.sky : colors.onGold} />
          <View style={styles.flex}>
            <Text style={[styles.worldTitle, !entry && { color: colors.onGold, fontWeight: '600' }]}>{entry ? 'Open in World' : 'Add to World'}</Text>
            <Text style={[styles.worldNote, !entry && { color: colors.onGold }]}>
              {entry ? 'See its page in World' : `Make its World entry, in ${typeName ?? 'a type you choose'}, to write its description, features and ranks`}
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={entry ? colors.muted : colors.onGold} />
        </Pressable>
      )}
      {choosing && (
        <Sheet visible title="Which World type?" onClose={() => setChoosing(false)}>
          <Muted>{`Everything in ${group?.name ?? 'this group'} will go to World as this type.`}</Muted>
          <TypePicker
            {...typePickerData(model)}
            value={null}
            onPick={(key) => {
              setChoosing(false);
              if (sys.now((c) => c.logInWorld(id, key))) toast(`“${item.name}” added to World.`);
            }}
          />
        </Sheet>
      )}

      <View style={styles.tools}>
        <ToolButton label="Move up" icon="arrow-up" disabled={!prev} onPress={() => move(prev)} />
        <ToolButton label="Move down" icon="arrow-down" disabled={!next} onPress={() => move(next)} />
        <ToolButton label="Delete" icon="delete-outline" danger onPress={onRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  page: { gap: space.lg },
  block: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heading: { fontFamily: fonts.ui, fontSize: 14, fontWeight: '600', color: colors.muted },
  hint: { fontFamily: fonts.ui, fontSize: 14, color: colors.gold },
  warn: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.gold },
  sentence: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 22, color: colors.text },
  fold: { borderRadius: radius.field, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated, overflow: 'hidden' },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingVertical: space.sm, paddingLeft: 14, paddingRight: space.md },
  foldBody: { gap: space.xs, padding: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  pill: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.border },
  pillRank: { borderRadius: radius.field, paddingHorizontal: 10 },
  pillOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  pillText: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  gold: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderRadius: radius.field, backgroundColor: colors.gold },
  goldText: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '600', color: colors.onGold },
  quiet: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: space.xs },
  quietText: { fontFamily: fonts.ui, fontSize: 15, color: colors.muted },
  moreHead: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border },
  moreText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '600', color: colors.text },
  world: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 14, borderRadius: radius.field, borderWidth: 1, borderColor: colors.border },
  worldNew: { backgroundColor: colors.gold, borderColor: colors.gold },
  worldTitle: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '500', color: colors.text },
  worldNote: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  tools: { flexDirection: 'row', gap: space.sm },
  tool: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.field, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated, paddingHorizontal: space.xs },
  toolText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '500' },
});
