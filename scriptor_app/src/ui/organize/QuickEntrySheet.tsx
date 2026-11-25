// NEW ENTRY, in one step: the type (chosen from the TypePicker, then a compact row with "Change"), the name, and the few
// fields that type asks for up front (quickFields). "Save" makes the entry and opens it; "Save & add another" makes it and
// clears the sheet, keeping the type, so a run of species or items is typed without leaving. The rest of the fields are
// on the entry's page. For any type, an item of a system that is On can be tied (the entry takes its name), or the new
// entry can also be added to a group of a system linked to that type.

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { localeCompare } from '../../domain/collation';
import { fieldValueSet } from '../../domain/codex/screens/entryPage';
import { kindColor, newEntryWith, quickFields, worldWords } from '../../domain/codex/screens/world';
import { abilityId } from '../../domain/model/entityRef';
import { StoryModel } from '../../domain/model/storyModel';
import { stableSorted } from '../../domain/reader/stableSort';
import type { Category, FieldDef } from '../../domain/records/category';
import type { Entry } from '../../domain/records/entry';
import { groupsForType, untiedItems } from '../../domain/systems/skillTies';
import { Sheet, useFocusOnShow } from '../dialogs';
import { Field, GoldButton, Icon, OutlineButton } from '../kit';
import { useSystems } from '../systems/useSystems';
import { colors, fonts, space } from '../theme';
import { ChooserField } from './parts';
import { manySystems, skillChoiceLabel, tieChooserLabel, tieWords } from './skillTieWords';
import { TypePicker } from './TypePicker';
import type { OpenCast } from './useCast';
import { TypedValue } from './WorldEntryScreen';

// Plain inputs keep every keystroke in this sheet's state. A date is one too: the entry page's date field saves 600 ms
// after typing stops, so a Save tapped sooner would miss it. Its calendar stays on the entry page.
const typed = (type: FieldDef['type']) =>
  type === null || type === 'text' || type === 'longtext' || type === 'number' || type === 'tags' || type === 'date';

export function QuickEntrySheet({ open, kinds, onClose, onSaved }: { open: OpenCast; kinds: readonly Category[]; onClose: () => void; onSaved: (entryId: string) => void }) {
  const { ref: focusRef, onShow: focusOnShow } = useFocusOnShow();
  const router = useRouter();
  const [added, setAdded] = useState('');
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [refused, setRefused] = useState(false);
  const [round, setRound] = useState(0);
  const [tieTo, setTieTo] = useState('');
  const [addTo, setAddTo] = useState(''); // "systemId|groupId" of the group to also add the entry to
  const sys = useSystems();
  const sysModel = useMemo(() => (sys ? StoryModel.fromSnapshot(sys.snapshot) : null), [sys?.snapshot]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of open.cast.entries) m.set(e.category, (m.get(e.category) ?? 0) + 1);
    return m;
  }, [open.cast.entries]);
  const kind = kinds.find((k) => k.key === key);
  const fields = kind ? quickFields(kind) : [];
  const set = (id: string, v: string) => setValues((prev) => ({ ...prev, [id]: v }));
  // Worked out once per type, not on every keystroke.
  const kindKey = kind?.key ?? null;
  const items = useMemo(() => (sysModel && kindKey ? untiedItems(sysModel, kindKey) : []), [sysModel, kindKey]);
  const groups = useMemo(() => (sysModel && kindKey ? groupsForType(sysModel, kindKey) : []), [sysModel, kindKey]);
  const tying = tieTo !== '' && items.some((a) => abilityId(a.system.id, a.item.id) === tieTo);
  const groupKey = (g: (typeof groups)[number]) => `${g.system.id}|${g.group.id}`;
  const target = groups.find((g) => groupKey(g) === addTo);
  const pick = (k: string) => {
    setKey(k);
    setValues({});
    setTieTo('');
    setAddTo('');
    setAdded('');
    setRound(round + 1);
  };

  const save = (another: boolean) => {
    if (!kind) return;
    if (!tying && name.trim().length === 0) {
      setRefused(true);
      return;
    }
    // Tags are typed with commas and stored one per line.
    const stored = { ...values };
    for (const f of fields) if (f.type === 'tags' && stored[f.id]) stored[f.id] = stored[f.id]!.split(',').map((x) => x.trim()).filter(Boolean).join('\n');
    let made: Entry | undefined;
    if (tying) {
      // The entry takes the item's name; what was typed in the fields goes through the codex path.
      made = sys!.now((c) => c.logInWorld(tieTo, kind.key));
      if (made) for (const [defId, v] of Object.entries(stored)) if (v.trim().length > 0) open.now(fieldValueSet(made.id, defId, v));
    } else {
      made = open.now((c) => newEntryWith(c, kind.key, name.trim(), stored));
      if (made && target) sys!.now((c) => c.logInSystem(made!.id, target.system.id, target.group.id));
    }
    if (!made) return;
    if (!another) {
      onClose();
      onSaved(made.id);
      return;
    }
    // The toast host lives under a Modal, so the confirmation sits in the sheet.
    setAdded(`Added “${made.name}”.`);
    setName('');
    setTieTo('');
    setAddTo('');
    setValues({});
    setRefused(false);
    setRound(round + 1);
  };

  const one = groups.length === 1 ? groups[0]! : null;
  return (
    <Sheet
      visible
      title={worldWords.newEntry}
      onClose={onClose}
      onShow={focusOnShow}
      footer={<GoldButton label={kind ? 'Save' : 'Pick a type to save'} icon="check" disabled={!kind} onPress={() => save(false)} style={styles.save} />}
    >
      {!kind ? (
        <TypePicker
          kinds={kinds}
          counts={counts}
          value={null}
          onPick={pick}
          onMakeNew={() => {
            onClose();
            router.navigate('/organize/kinds' as never);
          }}
        />
      ) : (
        <View style={styles.chosen}>
          <View style={[styles.dot, { backgroundColor: kindColor(kind) }]} />
          <Text style={styles.chosenText}>{kind.singular}</Text>
          <OutlineButton label="Change" compact tone="muted" accessibilityLabel={`Change the type, now ${kind.singular}`} onPress={() => setKey('')} />
        </View>
      )}
      {kind && items.length > 0 && (
        <View style={styles.tieGap}>
          <ChooserField
            label={tieChooserLabel(items)}
            value={tieTo}
            choices={[{ value: '', label: 'A new entry' }, ...items.map((a) => ({ value: abilityId(a.system.id, a.item.id), label: skillChoiceLabel(a, manySystems(items)) }))]}
            helper={tieWords.chooserHelper}
            onChoose={setTieTo}
          />
        </View>
      )}
      {kind && !tying && (
        <Field
          ref={focusRef}
          label="Name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setRefused(false);
            setAdded('');
          }}
          returnKeyType="done"
          hint={refused ? 'Give the entry a name first.' : added || undefined}
          style={refused ? styles.bad : undefined}
        />
      )}
      {kind && !tying && one && (
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={tieWords.alsoAddIn(one.group.name, one.system.name)}
          accessibilityState={{ checked: addTo !== '' }}
          onPress={() => setAddTo(addTo === '' ? groupKey(one) : '')}
          style={styles.toggle}
        >
          <Icon name={addTo !== '' ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={addTo !== '' ? colors.gold : colors.muted} />
          <Text style={styles.toggleText}>{tieWords.alsoAddIn(one.group.name, one.system.name)}</Text>
        </Pressable>
      )}
      {kind && !tying && groups.length > 1 && (
        <ChooserField
          label="Also add to a system"
          value={addTo}
          choices={[{ value: '', label: tieWords.noAdd }, ...groups.map((g) => ({ value: groupKey(g), label: tieWords.alsoAddIn(g.group.name, g.system.name) }))]}
          onChoose={setAddTo}
        />
      )}
      {fields.map((f) => {
        const label = f.required ? `${f.name} (required)` : f.name;
        const v = values[f.id] ?? '';
        return typed(f.type) ? (
          <Field
            key={`${round}${f.id}`}
            label={label}
            value={v}
            onChangeText={(t) => set(f.id, t)}
            keyboardType={f.type === 'number' ? 'numeric' : undefined}
            hint={f.type === 'tags' ? 'Comma separated' : f.type === 'date' ? 'yyyy-mm-dd' : undefined}
          />
        ) : (
          <TypedValue
            key={`${round}${f.id}`}
            label={label}
            type={f.type!}
            value={v}
            options={f.options}
            entries={stableSorted(
              open.cast.entries.filter((e) => f.target === null || e.category === f.target),
              (a, b) => localeCompare(a.name, b.name),
            )}
            onType={(t) => set(f.id, t)}
            onChoose={(t) => set(f.id, t)}
          />
        );
      })}
      <View style={styles.more}>
        {kind && <OutlineButton label="Save & add another" icon="plus" onPress={() => save(true)} style={styles.save} />}
        <OutlineButton label="Cancel" tone="muted" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  save: { flex: 1 },
  more: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  chosenText: { flex: 1, fontFamily: fonts.display, fontSize: 16, fontWeight: '700', color: colors.text },
  tieGap: { marginTop: space.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  toggleText: { flex: 1, fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  bad: { borderWidth: 1, borderColor: colors.danger },
});
