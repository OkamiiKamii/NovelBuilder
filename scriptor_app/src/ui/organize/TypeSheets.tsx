// The pop-ups of Types & fields, in the approved sheet look (plain labels over raised fields, the main things first, the
// rarer ones under "More options", Move and Archive at the foot; archiving always asks): a type's (its name, what one
// of them is called, its colour, its fields as one-line rows, "Add a field", the archived fields, "More options") and,
// opened from a field's row, the field's own (its name, what kind it holds, its choices or what it links to; required,
// help and Lowest/Highest under "More options"). Nothing is deleted: a field or a type is archived and can be restored.
// The words and changes are src/domain/codex/screens/kinds.ts and kindUses.ts.

import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { CodexChanges } from '../../domain/codex/codexChanges';
import {
  addField,
  editField,
  entryCount,
  fieldLine,
  fieldPatch,
  fieldRow,
  fieldsChange,
  kindAsTemplate,
  kindEditor,
  kindPatch,
  kindSaveKey,
  kindsWords,
  moveField,
  saveKind,
} from '../../domain/codex/screens/kinds';
import { chosenField, graphLinkTicked, kindUses, saveUses, setUse, setUseIn, slotMenu, treeTicked, viewState } from '../../domain/codex/screens/kindUses';
import { kindColor } from '../../domain/codex/screens/world';
import { type TemplateSettings, TemplateStore } from '../../domain/codex/templates';
import { plural } from '../../domain/desk/format';
import { newId } from '../../domain/ids';
import type { JsonMap } from '../../domain/json';
import { type Category, fieldKindWords, type FieldDef, fieldTypes } from '../../domain/records/category';
import { ConfirmDelete, Sheet } from '../dialogs';
import { Icon, type IconName, Muted } from '../kit';
import { useLibrary } from '../LibraryContext';
import { colors, fonts, radius, space } from '../theme';
import { useToast } from '../toast';
import { ChooserField, SavedText } from './parts';
import { TypePicker } from './TypePicker';
import type { OpenCast } from './useCast';

/** The templates kept on this device, saved through autosave like any other setting. */
export function useTemplates(): TemplateStore {
  const lib = useLibrary();
  return useMemo(() => {
    const settings: TemplateSettings = {
      read: (key) => lib.settings.read(key),
      write: (key, value) =>
        lib.saves.saveNow(`setting:${key}`, () => {
          lib.settings.write(key, value);
          lib.novels.touchSettings();
        }),
    };
    return new TemplateStore(settings, { createId: newId });
  }, [lib]);
}

// ------------------------------------------------------------------------------------------------------ small parts

function Fold({ label, children }: { label: string; children: ReactNode }) {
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

function SwitchRow({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.flex}>
        <Text style={styles.text}>{label}</Text>
        {note ? <Muted>{note}</Muted> : null}
      </View>
      <Switch value={on} onValueChange={onChange} trackColor={{ true: colors.gold, false: colors.border }} thumbColor={colors.text} accessibilityLabel={label} />
    </View>
  );
}

function Tool({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, pressed && { backgroundColor: colors.elevated }]}
    >
      <Icon name={icon} size={20} color={disabled ? colors.border : colors.text} />
    </Pressable>
  );
}

// ------------------------------------------------------------------------------------------------------- a type

export function TypeSheet({ open, kindKey, onClose }: { open: OpenCast; kindKey: string | null; onClose: () => void }) {
  const toast = useToast();
  const templates = useTemplates();
  const [fieldId, setFieldId] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const { cast } = open;
  const kinds = [...cast.model.categories.values()];
  const kind = kinds.find((k) => k.key === kindKey);
  if (!kind) return null;
  const count = entryCount(cast.entries, kind);
  const view = kindEditor(kind, cast.entries, count);

  /** A change of the field set, now or (typing) a moment later. */
  const fields = (change: (stored: JsonMap[]) => JsonMap[], later?: string) => {
    const run = fieldsChange(kind.key, change);
    if (later) open.later(kindSaveKey(kind.key, later), (c) => void run(c));
    else open.now(run);
  };
  const edit = (id: string, patch: JsonMap | null, later?: string) => {
    if (patch === null) return;
    fields((stored) => editField(stored, id, patch), later ? `${id}:${later}` : undefined);
  };
  const typing = (what: 'name' | 'singular') => (v: string) => {
    const patch = kindPatch[what](v);
    if (patch) open.later(kindSaveKey(kind.key, what), (c) => void saveKind(kind.key, patch)(c));
  };
  const field = fieldId === null ? undefined : view.active.find((f) => f.id === fieldId);

  return (
    <Sheet
      visible
      onClose={() => {
        setFieldId(null);
        onClose();
      }}
      title={kind.name}
    >
      <View style={styles.page}>
        {view.caption && <Muted>{view.caption}</Muted>}
        <SavedText label={kindsWords.categoryName} value={view.name} onSave={typing('name')} />
        <SavedText label={kindsWords.singular} value={view.singular} onSave={typing('singular')} />
        <View style={styles.gap}>
          <Text style={styles.label}>{kindsWords.colour.toUpperCase()}</Text>
          <View style={styles.swatches}>
            {view.colours.map((c) => (
              <Pressable
                key={c.color}
                accessibilityRole="button"
                accessibilityLabel={c.label}
                accessibilityState={{ selected: c.chosen }}
                onPress={() => open.now(saveKind(kind.key, kindPatch.color(c.color)))}
                style={[styles.swatch, { backgroundColor: kindColor({ color: c.color } as Category) }, c.chosen && styles.swatchOn]}
              >
                {c.chosen && <Icon name="check" size={20} color={colors.onGold} />}
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.gap}>
          <Text style={styles.label}>{kindsWords.fields.toUpperCase()}</Text>
          <View style={styles.group}>
            {view.active.map((def, i) => (
              <View key={def.id} style={[styles.line, i > 0 && styles.lineTop]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${def.name}. ${fieldLine(def)}. Edit`}
                  onPress={() => setFieldId(def.id)}
                  style={({ pressed }) => [styles.lineMain, pressed && { backgroundColor: colors.border }]}
                >
                  <Text style={[styles.lineName, styles.flex]} numberOfLines={1}>
                    {def.name}
                  </Text>
                  <Text style={styles.lineValue} numberOfLines={1}>
                    {fieldLine(def)}
                  </Text>
                </Pressable>
                <Tool icon="arrow-up" label={`Move ${def.name} up`} disabled={i === 0} onPress={() => fields((s) => moveField(s, def.id, -1))} />
                <Tool icon="arrow-down" label={`Move ${def.name} down`} disabled={i === view.active.length - 1} onPress={() => fields((s) => moveField(s, def.id, 1))} />
              </View>
            ))}
            {view.active.length === 0 && <Text style={styles.empty}>{kindsWords.noFields}</Text>}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={kindsWords.addField}
              onPress={() => {
                const id = newId();
                fields((stored) => addField(stored, id));
                setFieldId(id);
              }}
              style={({ pressed }) => [styles.addLine, view.active.length > 0 && styles.lineTop, pressed && { backgroundColor: colors.border }]}
            >
              <Icon name="plus" size={18} color={colors.gold} />
              <Text style={styles.addText}>{kindsWords.addField}</Text>
            </Pressable>
          </View>
        </View>

        {view.archived.length > 0 && (
          <Fold label={`${kindsWords.archivedTitle} (${view.archived.length})`}>
            <Muted>{kindsWords.archivedCaption}</Muted>
            <View style={styles.group}>
              {view.archived.map((a, i) => (
                <View key={a.def.id} style={[styles.line, i > 0 && styles.lineTop, styles.archivedLine]}>
                  <View style={styles.flex}>
                    <Text style={styles.lineName}>{a.title}</Text>
                    <Muted>{a.subtitle}</Muted>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={a.restoreLabel}
                    onPress={() => edit(a.def.id, fieldPatch.restore())}
                    style={({ pressed }) => [styles.restore, pressed && { backgroundColor: colors.border }]}
                  >
                    <Text style={styles.footText}>{kindsWords.restore}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </Fold>
        )}

        <Fold label={kindsWords.moreOptions}>
          {view.graph && <SwitchRow label={kindsWords.graph} note={kindsWords.graphTooltip} on={view.graph.on} onChange={(on) => open.now(saveKind(kind.key, kindPatch.graph(on)))} />}
          {view.saveTemplate && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={view.saveTemplate}
              onPress={() => {
                const t = kindAsTemplate(kind, [CodexChanges.kindTemplate(kind)]);
                const saved = templates.save(t.name, t.description, t.categories);
                toast(t.tell(saved.name));
              }}
              style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: colors.border }]}
            >
              <Icon name="bookmark-plus-outline" size={20} />
              <Text style={styles.text}>{kindsWords.saveAsTemplate}</Text>
            </Pressable>
          )}
          {!view.isCharacter && <KindUsesBox open={open} kind={kind} />}
        </Fold>

        {view.archive && (
          <>
            <Btn
              icon={kind.archived ? 'archive-arrow-up-outline' : 'archive-outline'}
              text={kind.archived ? kindsWords.restoreType : kindsWords.archiveType}
              label={kind.archived ? kindsWords.restoreType : kindsWords.archiveType}
              danger={!kind.archived}
              onPress={() => (kind.archived ? open.now(saveKind(kind.key, kindPatch.archived(kind))) : setAsking(true))}
            />
            <ConfirmDelete
              visible={asking}
              {...kindsWords.archiveTypeAsk(kind.name, plural(count, 'entry is', 'entries are'))}
              confirmLabel={kindsWords.archiveField}
              onClose={() => setAsking(false)}
              onConfirm={() => {
                setAsking(false);
                open.now(saveKind(kind.key, kindPatch.archived(kind)));
              }}
            />
          </>
        )}
      </View>
      {field && (
        <FieldSheet
          open={open}
          kinds={kinds}
          def={field}
          first={view.active[0]?.id === field.id}
          last={view.active[view.active.length - 1]?.id === field.id}
          edit={edit}
          move={(by) => fields((s) => moveField(s, field.id, by))}
          onClose={() => setFieldId(null)}
        />
      )}
    </Sheet>
  );
}

// ------------------------------------------------------------------------------------------------------- a field

function FieldSheet({
  open,
  kinds,
  def,
  first,
  last,
  edit,
  move,
  onClose,
}: {
  open: OpenCast;
  kinds: Category[];
  def: FieldDef;
  first: boolean;
  last: boolean;
  edit: (id: string, patch: JsonMap | null, later?: string) => void;
  move: (by: number) => void;
  onClose: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [linking, setLinking] = useState(false);
  const row = fieldRow(def, { first, last, kinds });
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of open.cast.entries) m.set(e.category, (m.get(e.category) ?? 0) + 1);
    return m;
  }, [open.cast.entries]);
  const ask = kindsWords.archiveFieldAsk(row.name);
  const linkName = row.linksTo ? (row.linksTo.choices.find((c) => c.value === row.linksTo!.value)?.label ?? kindsWords.anyKind) : '';
  const pickLink = (v: string) => {
    setLinking(false);
    edit(row.id, fieldPatch.target(v));
  };
  return (
    <Sheet visible onClose={onClose} title={row.name.length > 0 ? row.name : kindsWords.newFieldName}>
      <View style={styles.page}>
        <SavedText label={kindsWords.fieldName} value={row.name} onSave={(v) => edit(row.id, fieldPatch.name(v), 'name')} />
        <ChooserField
          label={kindsWords.whatKind}
          value={row.type}
          choices={fieldTypes.map((t) => ({ value: t, label: fieldKindWords[t] }))}
          onChoose={(t) => edit(row.id, fieldPatch.type(t))}
        />
        {row.choices !== null && <SavedText label={kindsWords.choices} value={row.choices} multiline minLines={2} onSave={(v) => edit(row.id, fieldPatch.options(v), 'options')} />}
        {row.linksTo && (
          <View style={styles.gap}>
            <Text style={styles.label}>{kindsWords.linksTo.toUpperCase()}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${kindsWords.linksTo}: ${linkName}. Change`}
              onPress={() => setLinking(true)}
              style={({ pressed }) => [styles.pick, pressed && { backgroundColor: colors.border }]}
            >
              <Text style={[styles.text, styles.flex]} numberOfLines={1}>
                {linkName}
              </Text>
              <Icon name="chevron-down" size={20} color={colors.muted} />
            </Pressable>
            <Sheet visible={linking} onClose={() => setLinking(false)} title={kindsWords.linksTo}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: row.linksTo.value === '' }}
                onPress={() => pickLink('')}
                style={[styles.anyRow, row.linksTo.value === '' && styles.anyRowOn]}
              >
                <Text style={[styles.anyText, styles.flex]}>{kindsWords.anyKind}</Text>
                {row.linksTo.value === '' && <Icon name="check" size={20} />}
              </Pressable>
              {/* Characters are not World types, so the picker leaves them out; a link can still be to them only. */}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: row.linksTo.value === 'character' }}
                onPress={() => pickLink('character')}
                style={[styles.anyRow, row.linksTo.value === 'character' && styles.anyRowOn]}
              >
                <Text style={[styles.anyText, styles.flex]}>Characters</Text>
                {row.linksTo.value === 'character' && <Icon name="check" size={20} />}
              </Pressable>
              <TypePicker kinds={kinds.filter((k) => !k.archived)} counts={counts} value={row.linksTo.value || null} onPick={pickLink} />
            </Sheet>
          </View>
        )}
        {row.numbers && (
          <View style={styles.pair}>
            <View style={styles.flex}>
              <SavedText label={kindsWords.lowest} value={row.numbers.min} keyboardType="numeric" onSave={(v) => edit(row.id, fieldPatch.min(v), 'min')} />
            </View>
            <View style={styles.flex}>
              <SavedText label={kindsWords.highest} value={row.numbers.max} keyboardType="numeric" onSave={(v) => edit(row.id, fieldPatch.max(v), 'max')} />
            </View>
          </View>
        )}
        <Fold label={kindsWords.moreOptions}>
          <SwitchRow label={kindsWords.required} note={kindsWords.requiredTooltip} on={row.required} onChange={(on) => edit(row.id, fieldPatch.required(on))} />
          <SavedText label={kindsWords.help} value={row.help} multiline onSave={(v) => edit(row.id, fieldPatch.help(v), 'help')} />
        </Fold>
        <View style={styles.foot}>
          <Btn icon="arrow-up" text={kindsWords.moveUp} label={row.up.tooltip} disabled={!row.up.enabled} onPress={() => move(-1)} />
          <Btn icon="arrow-down" text={kindsWords.moveDown} label={row.down.tooltip} disabled={!row.down.enabled} onPress={() => move(1)} />
          <Btn icon="archive-outline" text={kindsWords.archiveField} label={row.archiveTooltip} danger onPress={() => setAsking(true)} />
        </View>
        <ConfirmDelete
          visible={asking}
          title={ask.title}
          message={ask.message}
          confirmLabel={kindsWords.archiveField}
          onClose={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            onClose();
            edit(row.id, fieldPatch.archive());
          }}
        />
      </View>
    </Sheet>
  );
}

// ------------------------------------------------------------------------------------------- what each view reads

function KindUsesBox({ open, kind }: { open: OpenCast; kind: Category }) {
  const box = kindUses(kind, open.cast.model.links);
  const save = (change: (stored: JsonMap) => JsonMap) => open.now(saveUses(kind.key, change));
  const pick = (menu: ReturnType<typeof slotMenu>, onPick: (v: string | null) => void) => (
    <ChooserField label={menu.label} value={menu.value} choices={menu.choices} onChoose={(v) => onPick(chosenField(v))} />
  );
  const note = (text: string) => <Muted>{text}</Muted>;
  const state = (s: ReturnType<typeof viewState>) => (s.kind === 'note' ? <Muted>{s.text}</Muted> : <Issues items={s.items} />);
  const group = (title: string, children: ReactNode) => (
    <View style={styles.useGroup} accessible={false} accessibilityLabel={title}>
      <Text style={styles.groupTitle}>{title}</Text>
      {children}
    </View>
  );
  return (
    <View style={styles.gap}>
      <Text style={styles.groupTitle}>{box.title}</Text>
      <Muted>{box.caption}</Muted>
      {group(
        'On a timeline',
        <>
          {pick(box.timeline.start, (v) => save(setUseIn('timeline', 'start', v)))}
          {pick(box.timeline.end, (v) => save(setUseIn('timeline', 'end', v)))}
          {note('A Number is a year of the story’s calendar; a Date is a day.')}
          {state(box.timeline.state)}
        </>,
      )}
      {group(
        'On a map',
        <>
          {pick(box.map.x, (v) => save(setUseIn('map', 'x', v)))}
          {pick(box.map.y, (v) => save(setUseIn('map', 'y', v)))}
          {state(box.map.state)}
        </>,
      )}
      {group(
        'By rank',
        <>
          {pick(box.rank.menu, (v) => save(setUse('rank', v)))}
          {note('A Choice (one) ranks by the order of its choices, lowest first.')}
          {state(box.rank.state)}
        </>,
      )}
      {group(
        'By who holds it',
        <>
          <ChooserField
            label="Connection that means holding it"
            value={box.ownership.holding.value}
            choices={box.ownership.holding.choices}
            onChoose={(v) => save(setUseIn('ownership', 'type', chosenField(v)))}
          />
          {pick(box.ownership.field, (v) => save(setUseIn('ownership', 'field', v)))}
          {note('A holder is the record a connection of this type comes from: “Mira owns the Ember Crown”.')}
          {state(box.ownership.state)}
        </>,
      )}
      {group(
        'In the ability tree',
        <>
          <Tick label="Its records are abilities, skills, classes or the like" on={box.tree} onPress={() => save(treeTicked(!box.tree))} />
          {note(
            'Kept for the Ability paths view in Visualize, with the paths you record between them: prerequisites, upgrades, ' +
              'evolutions, fusions, replacements, exclusions.',
          )}
        </>,
      )}
      {group(
        'In the knowledge graph',
        <>
          {pick(box.graph.label, (v) => save(setUse('graphLabel', v)))}
          {box.graph.links.length > 0 && (
            <>
              <Muted>Link fields drawn as connections:</Muted>
              {box.graph.links.map((l) => (
                <Tick key={l.id} label={l.name} accessibilityLabel={l.label} on={l.on} onPress={() => save(graphLinkTicked(kind, l.id, !l.on))} />
              ))}
            </>
          )}
          {box.graph.issues.length > 0 && <Issues items={box.graph.issues} />}
        </>,
      )}
    </View>
  );
}

function Tick({ label, on, onPress, accessibilityLabel }: { label: string; on: boolean; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.tick, pressed && { backgroundColor: colors.elevated }]}
    >
      <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={on ? colors.gold : colors.muted} />
      <Text style={[styles.text, styles.flex]}>{label}</Text>
    </Pressable>
  );
}

function Issues({ items }: { items: string[] }) {
  return (
    <View style={styles.issues}>
      {items.map((m) => (
        <View key={m} style={styles.issue}>
          <Icon name="information-outline" size={16} color={colors.danger} />
          <Text style={styles.issueText}>{m}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.lg },
  gap: { gap: space.sm },
  pair: { flexDirection: 'row', gap: space.md },
  label: { fontFamily: fonts.ui, fontSize: 11, letterSpacing: 1.4, color: colors.muted },
  text: { fontFamily: fonts.ui, fontSize: 16, color: colors.text },
  empty: { fontFamily: fonts.ui, fontSize: 14, color: colors.muted, padding: space.md },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: 4 },
  swatch: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 2, borderColor: colors.text },
  group: { borderRadius: radius.field, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  lineTop: { borderTopWidth: 1, borderTopColor: colors.border },
  lineMain: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg },
  lineName: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '500', color: colors.text },
  lineValue: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted, maxWidth: '42%' },
  archivedLine: { paddingLeft: space.lg, paddingRight: space.sm, paddingVertical: space.sm, gap: space.sm },
  restore: { minHeight: 44, minWidth: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, borderWidth: 1, borderColor: colors.border },
  tool: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  addLine: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.lg },
  addText: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '600', color: colors.gold },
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
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  actionRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 14, borderRadius: radius.field, borderWidth: 1, borderColor: colors.border },
  pick: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: 14,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
  },
  anyRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' },
  anyRowOn: { borderColor: colors.gold, backgroundColor: colors.elevated },
  anyText: { fontFamily: fonts.display, fontSize: 15, fontWeight: '700', color: colors.text },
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
  useGroup: { gap: space.sm, marginTop: space.sm },
  groupTitle: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '700', color: colors.text },
  tick: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, borderRadius: 6 },
  issues: { gap: space.xs },
  issue: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  issueText: { flex: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.danger },
});
