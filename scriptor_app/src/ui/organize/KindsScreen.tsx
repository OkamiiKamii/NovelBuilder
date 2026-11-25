// TYPES & FIELDS (FEATURES.md #212–#218): where the novel's kinds of record (its types) and their field sets are shaped,
// on one simple page: "Make a new type" and "Start from a preset…", the types as rows (In use, Not used yet, Archived),
// and Templates. A type opens as a pop-up and a field as a smaller one (TypeSheets.tsx): name, what one of them is
// called, colour, fields, and the rarer settings under "More options". Nothing an author wrote is ever deleted: a removed
// field or type is archived. A port of flutter_app/lib/features/codex/kinds_page.dart and widgets/kind_uses_editor.dart;
// the logic is src/domain/codex/screens/{kinds,kindUses}.ts.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addCategory,
  addPreset,
  allAsTemplate,
  type KindRow,
  kindGroups,
  kindPatch,
  kindsInOrder,
  kindsWords,
  presetAdded,
  saveKind,
  savedTemplateRow,
  templateAdded,
  templateDeleted,
  templateMenu,
} from '../../domain/codex/screens/kinds';
import { kindColor } from '../../domain/codex/screens/world';
import { typePresets } from '../../domain/codex/typePresets';
import { worldPresets } from '../../domain/codex/worldPresets';
import type { JsonMap } from '../../domain/json';
import { Sheet, useFocusOnShow } from '../dialogs';
import { Field, GoldButton, Icon, IconButton, Muted, OutlineButton } from '../kit';
import { PageScroll } from '../pageScroll';
import { colors, fonts, space } from '../theme';
import { useToast } from '../toast';
import { type OpenCast, useCast } from './useCast';
import { TypeSheet, useTemplates } from './TypeSheets';

export function KindsScreen({ initial }: { initial?: string | null }) {
  const open = useCast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [key, setKey] = useState<string | null>(initial ?? null);
  const [making, setMaking] = useState(false);
  const [newName, setNewName] = useState('');
  const [presets, setPresets] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const { ref: focusRef, onShow: focusOnShow } = useFocusOnShow();

  if (!open) {
    return (
      <View style={[styles.page, styles.center, { paddingTop: insets.top }]}>
        <Icon name="book-open-variant" size={40} />
        <Text style={styles.title}>{kindsWords.noNovel}</Text>
        <Muted>{kindsWords.noNovelMessage}</Muted>
        <GoldButton label={kindsWords.goToLibrary} onPress={() => router.navigate('/')} />
      </View>
    );
  }
  const { cast } = open;
  const groups = kindGroups(kindsInOrder(cast.model.categories.values()), cast.entries);
  const make = () => {
    const change = addCategory(newName);
    if (!change) return;
    const made = open.now(change);
    if (made) {
      setNewName('');
      setMaking(false);
      setKey(made.key);
    }
  };
  const restore = (row: KindRow) => open.now(saveKind(row.kind.key, kindPatch.archived(row.kind)));
  const section = (title: string, rows: KindRow[]) =>
    rows.length > 0 && (
      <View style={styles.section}>
        <View style={styles.head}>
          <Text style={styles.heading} accessibilityRole="header">
            {title}
          </Text>
        </View>
        {rows.map((r) => (
          <Pressable
            key={r.kind.key}
            accessibilityRole="button"
            accessibilityLabel={`${r.kind.name}, ${r.line}. Edit`}
            onPress={() => setKey(r.kind.key)}
            style={({ pressed }) => [styles.line, pressed && { backgroundColor: colors.elevated }]}
          >
            <View style={[styles.dot, { backgroundColor: kindColor(r.kind) }]} />
            <Text style={[styles.name, styles.flex]} numberOfLines={1}>
              {r.kind.name}
            </Text>
            <Text style={styles.value}>{r.line}</Text>
            <Icon name="chevron-right" size={20} color={colors.muted} />
          </Pressable>
        ))}
      </View>
    );

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" label={kindsWords.backToWorld} onPress={() => (router.canGoBack() ? router.back() : router.navigate('/organize'))} />
        <View style={styles.flex}>
          <Text style={styles.title} accessibilityRole="header">
            {kindsWords.title}
          </Text>
          <Muted numberOfLines={1}>{cast.novelTitle}</Muted>
        </View>
      </View>
      <PageScroll contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <GoldButton label={kindsWords.makeType} icon="plus" onPress={() => setMaking(true)} />
        <OutlineButton label={kindsWords.fromPreset} icon="shape-plus-outline" compact tone="muted" accessibilityLabel={kindsWords.fromPresetTooltip} onPress={() => setPresets(true)} style={styles.start} />
        {section(kindsWords.inUse, groups.inUse)}
        {section(kindsWords.notUsed, groups.notUsed)}
        {groups.archived.length > 0 && (
          <View style={styles.section}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${kindsWords.archivedTypes}, ${groups.archived.length}. ${showArchived ? 'Hide' : 'Show'}`}
              accessibilityState={{ expanded: showArchived }}
              onPress={() => setShowArchived(!showArchived)}
              style={({ pressed }) => [styles.head, pressed && { backgroundColor: colors.elevated }]}
            >
              <Text style={styles.heading}>{`${kindsWords.archivedTypes} (${groups.archived.length})`}</Text>
              <Icon name={showArchived ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
            </Pressable>
            {showArchived &&
              groups.archived.map((r) => (
                <View key={r.kind.key} style={[styles.line, styles.archivedLine]}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${r.kind.name}, archived. Edit`} onPress={() => setKey(r.kind.key)} style={styles.archivedName}>
                    <View style={[styles.dot, { backgroundColor: kindColor(r.kind) }]} />
                    <Text style={[styles.name, styles.flex]} numberOfLines={1}>
                      {r.kind.name}
                    </Text>
                  </Pressable>
                  <OutlineButton label={kindsWords.restore} compact accessibilityLabel={`Restore ${r.kind.name}`} onPress={() => restore(r)} />
                </View>
              ))}
          </View>
        )}
        <View style={styles.section}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${kindsWords.templates}. Open`}
            onPress={() => setTemplates(true)}
            style={({ pressed }) => [styles.line, styles.noTop, pressed && { backgroundColor: colors.elevated }]}
          >
            <Text style={[styles.name, styles.flex]}>{kindsWords.templates}</Text>
            <Icon name="chevron-right" size={20} color={colors.muted} />
          </Pressable>
        </View>
      </PageScroll>

      <Sheet
        visible={making}
        onClose={() => setMaking(false)}
        onShow={focusOnShow}
        title={kindsWords.makeType}
        footer={<GoldButton label={kindsWords.addCategory} disabled={newName.trim().length === 0} onPress={make} style={styles.flex} />}
      >
        <Field ref={focusRef} label={kindsWords.categoryName} value={newName} onChangeText={setNewName} onSubmitEditing={make} placeholder={kindsWords.newCategoryHint} returnKeyType="done" />
      </Sheet>
      <Sheet visible={presets} onClose={() => setPresets(false)} title={kindsWords.fromPresetTooltip}>
        {typePresets.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            onPress={() => {
              setPresets(false);
              const after = open.now(addPreset(p));
              if (!after) return;
              const said = presetAdded(after, p);
              if (said.show) setKey(said.show);
              toast(said.tell);
            }}
            style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.elevated }]}
          >
            <Text style={styles.menuTitle}>{p.name}</Text>
            <Muted>{p.description}</Muted>
          </Pressable>
        ))}
      </Sheet>
      <TypeSheet open={open} kindKey={key} onClose={() => setKey(null)} />
      <TemplatesSheet open={open} visible={templates} onClose={() => setTemplates(false)} />
    </View>
  );
}

// -------------------------------------------------------------------------------------------------------- templates

function TemplatesSheet({ open, visible, onClose }: { open: OpenCast; visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const templates = useTemplates();
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const saved = templates.list();
  const menu = templateMenu(worldPresets, saved);

  const save = () => {
    if (name.trim().length === 0) return;
    const data = open.now((c) => c.schemaSnapshot());
    if (!data) return;
    const said = allAsTemplate(data);
    try {
      const t = templates.save(name, said.description, data);
      setName('');
      toast(said.tell(t.name));
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { error: true });
    }
  };
  const apply = (n: string, categories: readonly JsonMap[]) => {
    const after = open.now((c) => c.addKinds(categories));
    if (after) toast(templateAdded(n));
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={kindsWords.templates}>
      <View style={styles.sheetPage}>
        <Field label={kindsWords.templateName} value={name} onChangeText={setName} onSubmitEditing={save} placeholder={kindsWords.templateNameHint} returnKeyType="done" />
        <GoldButton label={kindsWords.saveTemplate} compact disabled={name.trim().length === 0} onPress={save} style={styles.start} />
        <OutlineButton label={kindsWords.addFromTemplate} icon="playlist-plus" compact tone="muted" accessibilityLabel={kindsWords.addFromTemplateTooltip} onPress={() => setAdding(true)} style={styles.start} />
        {saved.length > 0 && (
          <View style={styles.gapXs}>
            <Text style={styles.label}>{kindsWords.yourTemplates.toUpperCase()}</Text>
            {saved.map((t) => {
              const row = savedTemplateRow(t);
              return (
                <View key={row.id} style={styles.templateRow}>
                  <View style={styles.flex}>
                    <Text style={styles.text}>{row.title}</Text>
                    {row.subtitle.length > 0 && <Muted>{row.subtitle}</Muted>}
                  </View>
                  <OutlineButton
                    label={kindsWords.delete}
                    compact
                    tone="danger"
                    accessibilityLabel={row.deleteLabel}
                    onPress={() => {
                      templates.remove(t.id);
                      toast(templateDeleted(t.name));
                    }}
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>
      <Sheet visible={adding} onClose={() => setAdding(false)} title={kindsWords.addFromTemplateTooltip}>
        {menu.map((g) => (
          <View key={g.heading} style={styles.gapXs}>
            <Text style={styles.label}>{g.heading.toUpperCase()}</Text>
            {g.items.map((item, i) => (
              <Pressable
                key={`${g.heading}:${i}`}
                accessibilityRole="button"
                onPress={() => {
                  setAdding(false);
                  apply(item.name, item.categories);
                }}
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.elevated }]}
              >
                <Text style={styles.menuTitle}>{item.name}</Text>
                {item.description.length > 0 && <Muted>{item.description}</Muted>}
              </Pressable>
            ))}
          </View>
        ))}
      </Sheet>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.lg },
  flex: { flex: 1 },
  start: { alignSelf: 'flex-start' },
  gapXs: { gap: space.xs },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm, paddingVertical: space.sm },
  title: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  body: { padding: space.md, gap: space.md, maxWidth: 820, width: '100%', alignSelf: 'center', paddingBottom: space.xxl },
  section: { borderRadius: 10, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.surface, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: space.lg },
  heading: { flex: 1, fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.6, color: colors.text },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingLeft: space.lg, paddingRight: 14, borderTopWidth: 1, borderTopColor: colors.border },
  noTop: { borderTopWidth: 0 },
  archivedLine: { paddingRight: space.sm },
  archivedName: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontFamily: fonts.ui, fontSize: 16, fontWeight: '500', color: colors.text },
  value: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  text: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  label: { fontFamily: fonts.ui, fontSize: 11, letterSpacing: 1.4, color: colors.muted },
  sheetPage: { gap: space.lg },
  templateRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52 },
  menuItem: { paddingVertical: space.sm, paddingHorizontal: space.sm, borderRadius: 8, gap: 2 },
  menuTitle: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '700', color: colors.text },
});
