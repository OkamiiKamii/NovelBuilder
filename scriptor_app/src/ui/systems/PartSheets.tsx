// The editors opened from a system page's rows (a stat, the ranks, a level track, a table), in the approved sheet look:
// plain labels over raised fields, the main fields first, the rarer ones under "More options", Move and Delete at the
// foot. Each shows alone inside a Sheet the screen owns. The words and changes are src/domain/systems/screens.

import { type ComponentProps, type ComponentRef, type ReactNode, type Ref, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import type { JsonMap } from '../../domain/json';
import { maps } from '../../domain/records/jsonRecord';
import type { SysStage, SysTrack, SystemBlueprint } from '../../domain/records/system';
import { checkFormula } from '../../domain/systems/compute';
import { addKinds } from '../../domain/systems/screens/outline';
import { moved, patched, rowTools, without } from '../../domain/systems/screens/parts';
import {
  addStage,
  cellEdit,
  editList,
  editTable,
  laterKey,
  moveIn,
  moveStage,
  newNamed,
  rankPowerEdit,
  rankPowerNote,
  rankRows,
  removeFrom,
  removeStage,
  setGrants,
  stageEdit,
  stageGrants,
  stageRow,
  tableGrid,
  trackBox,
  trackEdit,
  variableEdit,
  variableRow,
} from '../../domain/systems/screens/systemsPage';
import { ActionSheet, ConfirmDelete } from '../dialogs';
import { Icon, type IconName, Muted } from '../kit';
import { colors, fonts, radius, space } from '../theme';
import { useLibrary } from '../LibraryContext';
import { typed } from './SystemEditors';
import type { OpenSystems } from './useSystems';

type Part = { sys: OpenSystems; system: SystemBlueprint };
type Named = { id: string; name: string };

const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);

// ------------------------------------------------------------------------------------------------------ small parts

/** A labelled field on a raised ground. Keeps what is typed until the field loses focus, so a save never rewrites it. */
function TextBox({
  label,
  value,
  onType,
  helper,
  below,
  mono = false,
  readOnly = false,
  inputRef,
  style,
  ...input
}: Omit<TextInputProps, 'value' | 'onChangeText' | 'style'> & {
  label?: string;
  value: string;
  onType: (text: string) => void;
  helper?: string;
  /** Drawn under the field from what is typed (a formula's result or its problem). */
  below?: (text: string) => ReactNode;
  mono?: boolean;
  readOnly?: boolean;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  style?: object;
}) {
  const [shown, setText] = useState(value);
  const typing = useRef<string | null>(null);
  // The stored value replaces the text only once nothing typed is waiting to be stored (same as SavedText, so tapping
  // back into the field within the autosave delay never reloads old text).
  useEffect(() => {
    if (typing.current === null || typing.current === value) {
      typing.current = null;
      setText(value);
    }
  }, [value]);
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        ref={inputRef}
        value={shown}
        editable={!readOnly}
        onChangeText={(v) => {
          setText(v);
          typing.current = v;
          onType(v);
        }}
        placeholderTextColor={colors.muted}
        selectionColor={colors.gold}
        cursorColor={colors.gold}
        accessibilityLabel={input.accessibilityLabel ?? label}
        style={[styles.input, mono && styles.mono, input.multiline && styles.multiline, readOnly && styles.readOnly]}
        {...input}
      />
      {below?.(shown)}
      {helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

/** A formula field that says what it comes to now, or what is wrong with it, as it is typed. */
export function FormulaBox({ system, condition, ...rest }: { system: SystemBlueprint; condition: boolean } & Omit<ComponentProps<typeof TextBox>, 'below' | 'mono' | 'autoCapitalize' | 'autoCorrect'>) {
  return (
    <TextBox
      {...rest}
      mono
      autoCapitalize="none"
      autoCorrect={false}
      below={(text) => <FormulaNote system={system} text={text} condition={condition} />}
    />
  );
}

function FormulaNote({ system, text, condition }: { system: SystemBlueprint; text: string; condition: boolean }) {
  const check = useMemo(() => checkFormula(system, text, { condition }), [system, text, condition]);
  if (check.error) return <Text style={styles.error}>{check.error}</Text>;
  return check.preview ? <Text style={styles.preview}>Right now: {check.preview}</Text> : null;
}

/** Focuses the name of a thing just added ("New …"), once its sheet has slid up. */
function useFocusNew(name: string) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!name.startsWith('New ')) return;
    const t = setTimeout(() => ref.current?.focus(), 400);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- only when the sheet opens
  return ref;
}

function Fold({ label = 'More options', children }: { label?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.gap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${open ? 'Hide' : 'Show'}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.fold, pressed && { backgroundColor: colors.elevated }]}
      >
        <Text style={styles.foldText}>{label}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
      </Pressable>
      {open && <View style={styles.gap}>{children}</View>}
    </View>
  );
}

function ToolIcon({ icon, label, disabled = false, danger = false, onPress }: { icon: IconName; label: string; disabled?: boolean; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, pressed && { backgroundColor: colors.elevated }]}
    >
      <Icon name={icon} size={20} color={disabled ? colors.border : danger ? colors.danger : colors.text} />
    </Pressable>
  );
}

/** A row's up, down and remove icons. */
function Tools({ name, first, last, onMove, onRemove }: { name: string; first: boolean; last: boolean; onMove: (by: number) => void; onRemove: () => void }) {
  const t = rowTools(name, first, last);
  return (
    <View style={styles.tools}>
      <ToolIcon icon="arrow-up" label={t.up} disabled={!t.canUp} onPress={() => onMove(-1)} />
      <ToolIcon icon="arrow-down" label={t.down} disabled={!t.canDown} onPress={() => onMove(1)} />
      <ToolIcon icon="delete-outline" label={t.remove} danger onPress={onRemove} />
    </View>
  );
}

function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.add, pressed && { backgroundColor: colors.elevated }]}
    >
      <Icon name="plus" size={18} color={colors.gold} />
      <Text style={styles.addText}>{label}</Text>
    </Pressable>
  );
}

/** A list of names to edit one by one: rename, move, remove, add. */
function NameList({
  label,
  noun,
  names,
  addLabel,
  onRename,
  onMove,
  onRemove,
  onAdd,
}: {
  label: string;
  noun: string;
  names: readonly Named[];
  addLabel: string;
  onRename: (id: string, name: string) => void;
  onMove: (id: string, by: number) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}) {
  return (
    <View style={styles.gap}>
      <Text style={styles.label}>{label}</Text>
      {names.map((n, i) => (
        <View key={n.id} style={styles.listRow}>
          <TextBox style={styles.flex} value={n.name} accessibilityLabel={`Name of ${noun} ${i + 1}`} onType={(v) => onRename(n.id, v)} />
          <Tools name={n.name} first={i === 0} last={i === names.length - 1} onMove={(by) => onMove(n.id, by)} onRemove={() => onRemove(n.id)} />
        </View>
      ))}
      <AddRow label={addLabel} onPress={onAdd} />
    </View>
  );
}

function Btn({ icon, text, label, disabled, danger, onPress }: { icon: IconName; text: string; label: string; disabled?: boolean; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.footBtn, danger && styles.footDanger, disabled && { opacity: 0.45 }, pressed && { backgroundColor: colors.border }]}
    >
      <Icon name={icon} size={18} color={danger ? colors.danger : colors.text} />
      <Text style={[styles.footText, danger && { color: colors.danger }]}>{text}</Text>
    </Pressable>
  );
}

/** Move up, Move down and Delete (held to confirm) at the foot of a sheet. */
function Foot({ name, first, last, onMove, onDelete }: { name: string; first: boolean; last: boolean; onMove: (by: number) => void; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  const t = rowTools(name, first, last);
  return (
    <>
      <View style={styles.foot}>
        <Btn icon="arrow-up" text="Move up" label={t.up} disabled={!t.canUp} onPress={() => onMove(-1)} />
        <Btn icon="arrow-down" text="Move down" label={t.down} disabled={!t.canDown} onPress={() => onMove(1)} />
        <Btn icon="delete-outline" text="Delete" label={t.remove} danger onPress={() => setAsking(true)} />
      </View>
      <ConfirmDelete
        visible={asking}
        title={`Delete ${name}?`}
        message={`“${name}” will be taken out of this system, and anything that uses it stops working.`}
        confirmLabel="Delete"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onDelete();
        }}
      />
    </>
  );
}

// ------------------------------------------------------------------------------------------------------ a stat, pool, formula or choice

/** One stat, pool, worked-out value or choice. Null when it is gone (the sheet then closes). */
export function VariableEditor({ sys, system, id }: Part & { id: string }) {
  const index = system.variables.findIndex((v) => v.id === id);
  return index < 0 ? null : <VariableBody sys={sys} system={system} index={index} />;
}

function VariableBody({ sys, system, index }: Part & { index: number }) {
  const v = system.variables[index];
  const row = variableRow(system, index);
  const nameRef = useFocusNew(row.name);
  const [picking, setPicking] = useState(false);
  const lib = useLibrary();
  // Choices are found by position: land a pending rename before any change that shifts positions.
  const now = (change: ReturnType<typeof editList>) => {
    lib.saves.flush();
    sys.now(change);
  };
  const save = (field: Parameters<typeof variableEdit>[2]) => (t: string) => typed(sys, laterKey(system.id, 'var', row.id, field), variableEdit(system.id, row.id, field, t));
  const patch = (change: (m: JsonMap) => JsonMap) => editList(system.id, 'variables', (all) => all.map((m) => (m['id'] === row.id ? { ...m, ...change(m) } : m)));
  const options = v.options.map((o, i): Named => ({ id: String(i), name: o }));
  const setOptions = (key: string, change: (all: string[]) => string[]) => sys.later(laterKey(system.id, 'var', row.id, key), patch((m) => ({ options: change(strings(m['options'])) })));
  const kind = addKinds.find((k) => k.kind === row.kind);
  const unitLabel = row.kind === 'resource' ? 'Unit (HP, MP…)' : 'Unit';
  return (
    <View style={styles.page}>
      <TextBox label="Name" value={row.name} inputRef={nameRef} placeholder="Name" onType={save('name')} />

      {row.kind === 'derived' && (
        <>
          <FormulaBox
            system={system}
            condition={false}
            label="Formula"
            value={v.formula}
            placeholder="Vitality × 10"
            helper="Use the names of other stats, e.g. Vitality × 10"
            onType={save('formula')}
          />
          <TextBox label="Unit" value={v.unit} placeholder="Optional, like HP" onType={save('unit')} />
        </>
      )}
      {row.kind === 'choice' && (
        <NameList
          label="Choices"
          noun="choice"
          names={options}
          addLabel="Add a choice"
          onRename={(oid, text) => {
            if (text.trim().length > 0) setOptions(`opt:${oid}`, (all) => all.map((o, i) => (String(i) === oid ? text : o)));
          }}
          onMove={(oid, by) => {
            const at = Number(oid);
            if (at + by < 0 || at + by >= options.length) return;
            now(patch((m) => { const all = strings(m['options']); const [o] = all.splice(at, 1); all.splice(at + by, 0, o); return { options: all }; }));
          }}
          onRemove={(oid) => now(patch((m) => ({ options: strings(m['options']).filter((_, i) => String(i) !== oid) })))}
          onAdd={() => now(patch((m) => ({ options: [...strings(m['options']), 'New choice'] })))}
        />
      )}
      {(row.kind === 'number' || row.kind === 'resource') && (
        <View style={styles.pair}>
          <TextBox style={styles.flex} label="Starting value" value={row.base ?? ''} placeholder="0" keyboardType="numeric" onType={save('base')} />
          <TextBox style={styles.flex} label={unitLabel} value={v.unit} placeholder={row.kind === 'resource' ? 'HP' : 'Optional, like kg'} onType={save('unit')} />
        </View>
      )}

      <Fold>
        <View style={styles.field}>
          <Text style={styles.label}>Kind</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Kind of ${row.name}: ${kind?.title ?? ''}. Change`}
            onPress={() => setPicking(true)}
            style={({ pressed }) => [styles.input, styles.pick, pressed && { backgroundColor: colors.border }]}
          >
            <Text style={styles.pickText} numberOfLines={1}>{kind?.title ?? ''}</Text>
            <Icon name="chevron-down" size={20} color={colors.muted} />
          </Pressable>
        </View>
        <TextBox
          label="Short name for formulas"
          value={v.key}
          readOnly
          mono
          helper={`Use it to work out other numbers, like ${v.key} × 2. It stays the same when you rename this, so formulas keep working.`}
          onType={() => undefined}
        />
        <TextBox
          label="Note"
          value={v.note}
          multiline
          placeholder="A line about what this is for"
          onType={(t) => sys.later(laterKey(system.id, 'var', row.id, 'note'), patch(() => ({ note: t })))}
        />
      </Fold>

      <Foot
        name={row.name}
        first={row.first}
        last={row.last}
        onMove={(by) => sys.now(moveIn(system.id, 'variables', row.id, by))}
        onDelete={() => sys.now(removeFrom(system.id, 'variables', row.id))}
      />
      <ActionSheet
        visible={picking}
        title={`Kind of ${row.name}`}
        onClose={() => setPicking(false)}
        actions={addKinds.map((k) => ({
          label: `${k.title} (${k.example})`,
          icon: ({ number: 'numeric', resource: 'heart-outline', derived: 'function-variant', choice: 'format-list-bulleted' } as const)[k.kind],
          onPress: () => {
            const change = variableEdit(system.id, row.id, 'kind', k.kind);
            if (change) sys.now(change);
          },
        }))}
      />
    </View>
  );
}

// ------------------------------------------------------------------------------------------------------ ranks

/** Every rank in one sheet, lowest first: name and power side by side. */
export function RanksEditor({ sys, system }: { sys: OpenSystems; system: SystemBlueprint }) {
  const list = rankRows(system);
  const edit = (change: (all: JsonMap[]) => JsonMap[]) => editList(system.id, 'ranks', change);
  return (
    <View style={styles.page}>
      <Text style={styles.intro}>Ranks say how strong a skill is, from the lowest to the highest, like F up to S.</Text>
      {list.rows.length > 0 && (
        <View style={styles.gap}>
          <View style={styles.listRow}>
            <Text style={[styles.label, styles.flex]}>Name</Text>
            <Text style={[styles.label, styles.power]}>Power</Text>
            <View style={styles.toolsSpace} />
          </View>
          {list.rows.map((r) => (
            <RankRow key={r.id} sys={sys} system={system} r={r} edit={edit} />
          ))}
        </View>
      )}
      <Text style={styles.helper}>Power: how many times a stat is multiplied by a skill of this rank. Rank S with power 20 makes a skill ×20.</Text>
      <AddRow label="Add a rank" onPress={() => sys.now(edit((all) => [...all, newNamed('rank')]))} />
    </View>
  );
}

function RankRow({ sys, system, r, edit }: Part & { r: ReturnType<typeof rankRows>['rows'][number]; edit: (change: (all: JsonMap[]) => JsonMap[]) => ReturnType<typeof editList> }) {
  const [bad, setBad] = useState<string | null>(null);
  return (
    <View style={styles.gap}>
      <View style={styles.listRow}>
        <TextBox
          style={styles.flex}
          value={r.value}
          accessibilityLabel={r.label}
          onType={(v) => {
            if (v.trim().length > 0) sys.later(laterKey(system.id, 'rank', r.id), edit((all) => patched(all, r.id, { name: v.trim() })));
          }}
        />
        <TextBox
          style={styles.power}
          value={r.power.value}
          placeholder="×"
          keyboardType="numeric"
          accessibilityLabel={r.power.label}
          onType={(v) => {
            setBad(rankPowerNote(v));
            typed(sys, laterKey(system.id, 'rankPower', r.id), rankPowerEdit(system.id, r.id, v));
          }}
        />
        <Tools
          name={r.value}
          first={r.first}
          last={r.last}
          onMove={(by) => sys.now(edit((all) => moved(all, r.id, by)))}
          onRemove={() => sys.now(edit((all) => without(all, r.id)))}
        />
      </View>
      {bad !== null && <Text style={styles.error}>{`${r.value}: ${bad}`}</Text>}
    </View>
  );
}

// ------------------------------------------------------------------------------------------------------ a level track

/** One way a character grows: numbered levels, or named stages. */
export function TrackEditor({ sys, system, id }: Part & { id: string }) {
  const i = system.tracks.findIndex((t) => t.id === id);
  return i < 0 ? null : <TrackBody sys={sys} system={system} track={system.tracks[i]} first={i === 0} last={i === system.tracks.length - 1} />;
}

function TrackBody({ sys, system, track, first, last }: Part & { track: SysTrack; first: boolean; last: boolean }) {
  const box = trackBox(system, track);
  const nameRef = useFocusNew(track.name);
  const save = (field: Parameters<typeof trackEdit>[2]) => (t: string) => typed(sys, laterKey(system.id, 'track', track.id, field), trackEdit(system.id, track.id, field, t));
  const levels = track.kind === 'levels';
  return (
    <View style={styles.page}>
      <Text style={styles.intro}>
        {levels
          ? 'Levels show how a character grows: each level costs more than the one before.'
          : 'Stages are named steps a character passes through in order, like the realms of a cultivator.'}
      </Text>
      <TextBox label="Name" value={track.name} inputRef={nameRef} placeholder="Name" onType={save('name')} />

      {levels && box.curve ? (
        <>
          <View style={styles.pair}>
            <TextBox style={styles.flex} label="Top level" value={box.cap ?? ''} placeholder="No top level" keyboardType="number-pad" onType={save('cap')} />
            <TextBox style={styles.flex} label="Unit (XP…)" value={box.unit ?? ''} placeholder="XP" onType={save('unit')} />
          </View>
          <Text style={[styles.helper, styles.pullUp]}>Leave the top level empty for no top level.</Text>
          <FormulaBox
            system={system}
            condition={false}
            label="What a level costs"
            value={box.curve.value}
            placeholder={box.curve.hint}
            helper={`How much it takes to pass a level, worked out from the level. Write ${track.key} for the level, like ${box.curve.hint}.`}
            onType={save('curve')}
          />
          {box.costs && <Muted>{box.costs}</Muted>}
        </>
      ) : (
        <StageList sys={sys} system={system} track={track} />
      )}

      {levels && box.points !== null && box.sources && (
        <Fold>
          <TextBox label="Points a level" value={box.points} keyboardType="decimal-pad" helper="Points to spend on stats for each level after the first." onType={save('points')} />
          <TextBox label={box.sources.label} value={box.sources.value} placeholder="Combat, Quest, Training" onType={save('sources')} />
        </Fold>
      )}

      <Foot
        name={track.name}
        first={first}
        last={last}
        onMove={(by) => sys.now(moveIn(system.id, 'tracks', track.id, by))}
        onDelete={() => sys.now(removeFrom(system.id, 'tracks', track.id))}
      />
    </View>
  );
}

function StageList({ sys, system, track }: Part & { track: SysTrack }) {
  return (
    <View style={styles.gap}>
      <Text style={styles.label}>Stages, first to last</Text>
      {track.stages.map((stage, i) => (
        <StageItem key={stage.id} sys={sys} system={system} track={track} stage={stage} index={i} />
      ))}
      <AddRow label="Add a stage" onPress={() => sys.now(addStage(system.id, track.id))} />
    </View>
  );
}

function StageItem({ sys, system, track, stage, index }: Part & { track: SysTrack; stage: SysStage; index: number }) {
  const [open, setOpen] = useState(false);
  const [giving, setGiving] = useState(false);
  const row = stageRow(track, index);
  const grants = stageGrants(system, stage);
  const key = (field: string) => laterKey(system.id, 'stage', stage.id, field);
  return (
    <View style={styles.gap}>
      <View style={styles.listRow}>
        <ToolIcon icon={open ? 'chevron-up' : 'chevron-down'} label={`${open ? 'Hide' : 'Show'} what ${stage.name} needs and gives`} onPress={() => setOpen(!open)} />
        <TextBox
          style={styles.flex}
          value={stage.name}
          accessibilityLabel={`Name of stage ${index + 1}`}
          onType={(v) => typed(sys, key('name'), stageEdit(system.id, track.id, stage.id, 'name', v))}
        />
        <Tools
          name={stage.name}
          first={row.first}
          last={row.last}
          onMove={(by) => sys.now(moveStage(system.id, track.id, stage.id, by))}
          onRemove={() => sys.now(removeStage(system.id, track.id, stage.id))}
        />
      </View>
      {open && (
        <View style={[styles.gap, styles.detail]}>
          {row.requires && (
            <FormulaBox
              system={system}
              condition
              label="What it takes to reach it"
              value={row.requires.value}
              placeholder={row.requires.hint}
              helper="Optional. Leave empty if it needs nothing."
              onType={(v) => typed(sys, key('requires'), stageEdit(system.id, track.id, stage.id, 'requires', v))}
            />
          )}
          <TextBox
            label="Note"
            value={row.note.value}
            multiline
            placeholder={row.note.hint}
            onType={(v) => typed(sys, key('note'), stageEdit(system.id, track.id, stage.id, 'note', v))}
          />
          <Text style={styles.label}>{grants.label}</Text>
          <View style={styles.wrap}>
            {grants.none && <Muted>{grants.none}</Muted>}
            {grants.given.map((g) => (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityLabel={g.removeTooltip}
                onPress={() => sys.now(setGrants(system.id, track.id, stage.id, stage.grants.filter((x) => x !== g.id)))}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{g.name}</Text>
                <Icon name="close" size={16} color={colors.muted} />
              </Pressable>
            ))}
            {grants.giveTooltip && (
              <Pressable accessibilityRole="button" accessibilityLabel={grants.giveTooltip} onPress={() => setGiving(true)} style={[styles.chip, styles.chipAdd]}>
                <Icon name="plus" size={16} color={colors.gold} />
                <Text style={[styles.chipText, { color: colors.gold }]}>Give</Text>
              </Pressable>
            )}
          </View>
          {grants.makeFirst && <Muted>{grants.makeFirst}</Muted>}
          <ActionSheet
            visible={giving}
            title={grants.giveTooltip ?? ''}
            onClose={() => setGiving(false)}
            actions={grants.offered.flatMap((g) =>
              g.items.map((i) => ({
                label: `${i.name} · ${g.group}`,
                icon: 'star-four-points-outline' as IconName,
                onPress: () => sys.now(setGrants(system.id, track.id, stage.id, [...stage.grants, i.id])),
              })),
            )}
          />
        </View>
      )}
    </View>
  );
}

// ------------------------------------------------------------------------------------------------------ a table

function Cell({ label, value, onType }: { label: string; value: string; onType: (v: string) => void }) {
  return <TextBox style={styles.cellBox} value={value} accessibilityLabel={label} placeholder="—" onType={onType} />;
}

/** One table: its name, rows, columns and the grid of cells. */
export function TableEditor({ sys, system, id }: Part & { id: string }) {
  const i = system.matrices.findIndex((x) => x.id === id);
  return i < 0 ? null : <TableBody sys={sys} system={system} i={i} />;
}

function TableBody({ sys, system, i }: Part & { i: number }) {
  const m = system.matrices[i];
  const grid = tableGrid(system, m.id);
  const nameRef = useFocusNew(m.name);
  const edit = (key: 'rows' | 'columns', change: (all: JsonMap[]) => JsonMap[]) => editTable(system.id, m.id, (t) => ({ [key]: change(maps(t[key])) }));
  const list = (key: 'rows' | 'columns', noun: string, label: string, names: readonly Named[]) => (
    <NameList
      label={label}
      noun={noun}
      names={names}
      addLabel={`Add a ${noun}`}
      onRename={(rid, name) => {
        if (name.trim().length > 0) sys.later(laterKey(system.id, 'table', m.id, noun, rid), edit(key, (all) => patched(all, rid, { name: name.trim() })));
      }}
      onMove={(rid, by) => sys.now(edit(key, (all) => moved(all, rid, by)))}
      onRemove={(rid) => sys.now(edit(key, (all) => without(all, rid)))}
      onAdd={() => sys.now(edit(key, (all) => [...all, newNamed(noun)]))}
    />
  );
  return (
    <View style={styles.page}>
      <Text style={styles.intro}>A table is a grid, like which element beats which. Name its rows and columns, then fill in each cell.</Text>
      <TextBox
        label="Name"
        value={m.name}
        inputRef={nameRef}
        placeholder="Name"
        onType={(v) => {
          if (v.trim().length > 0) sys.later(laterKey(system.id, 'table', m.id), editTable(system.id, m.id, () => ({ name: v.trim() })));
        }}
      />
      {list('rows', 'row', 'Rows', m.rows)}
      {list('columns', 'column', 'Columns', m.columns)}
      {grid && grid.rows.length > 0 && grid.columns.length > 0 && (
        <View style={styles.gap}>
          <Text style={styles.label}>Cells</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator style={styles.grid} contentContainerStyle={styles.gridContent}>
            <View style={styles.gap}>
              <View style={styles.gridRow}>
                <View style={styles.gridHeadBox} />
                {grid.columns.map((c) => (
                  <Text key={c.id} style={[styles.gridHead, styles.cellW]} numberOfLines={1}>
                    {c.name}
                  </Text>
                ))}
              </View>
              {grid.rows.map((r) => (
                <View key={r.id} style={styles.gridRow}>
                  <Text style={[styles.gridHead, styles.gridHeadBox]} numberOfLines={1}>
                    {r.name}
                  </Text>
                  {r.cells.map((cell) => (
                    <Cell
                      key={cell.columnId}
                      label={cell.label}
                      value={cell.value}
                      onType={(v) => sys.later(laterKey(system.id, 'cell', m.id, r.id, cell.columnId), cellEdit(system.id, m.id, r.id, cell.columnId, v))}
                    />
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}
      <Foot
        name={m.name}
        first={i === 0}
        last={i === system.matrices.length - 1}
        onMove={(by) => sys.now(moveIn(system.id, 'matrices', m.id, by))}
        onDelete={() => sys.now(removeFrom(system.id, 'matrices', m.id))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.lg },
  gap: { gap: space.sm },
  pair: { flexDirection: 'row', gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' },
  field: { gap: 6 },
  label: { fontFamily: fonts.ui, fontSize: 14, fontWeight: '600', color: colors.muted },
  intro: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.muted },
  helper: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.muted },
  pullUp: { marginTop: -space.sm },
  error: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18, color: colors.danger },
  preview: { fontFamily: fonts.ui, fontSize: 13, color: colors.success },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
    color: colors.text,
    fontFamily: fonts.ui,
    fontSize: 16,
  },
  mono: { fontFamily: fonts.numbers, fontSize: 14.5 },
  multiline: { minHeight: 76, paddingTop: 12, textAlignVertical: 'top' },
  readOnly: { color: colors.muted },
  pick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  pickText: { flex: 1, fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  fold: {
    minHeight: 48,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
  },
  foldText: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '500', color: colors.text },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tools: { flexDirection: 'row', alignItems: 'center' },
  toolsSpace: { width: 120 },
  tool: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  power: { width: 76 },
  add: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  addText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '600', color: colors.gold },
  foot: { flexDirection: 'row', gap: space.sm },
  footBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
  },
  footDanger: { borderColor: colors.danger },
  footText: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '500', color: colors.text },
  detail: { paddingLeft: space.md, marginLeft: space.sm, borderLeftWidth: 1, borderLeftColor: colors.border },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipAdd: { borderColor: colors.gold },
  chipText: { fontFamily: fonts.ui, fontSize: 14, color: colors.text },
  grid: { borderRadius: radius.field, borderWidth: 1, borderColor: colors.border },
  gridContent: { padding: space.sm },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  gridHeadBox: { width: 110 },
  gridHead: { fontFamily: fonts.ui, fontSize: 13, fontWeight: '700', color: colors.gold },
  cellW: { width: 120 },
  cellBox: { width: 120 },
});
