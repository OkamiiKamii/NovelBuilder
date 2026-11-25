// A SYSTEM'S PAGE (FEATURES.md #230–#238), at /organize/systems?system=<id>&tab=<tab>&sheet=<id>: one page for any
// system. A chip for each of the novel's systems; the chosen one's name with its On/Off and a "…" menu; its live
// preview; then a short section for each part of it (stats, health & energy, levels, ranks, its groups, tables,
// characters), each line opening that thing's editor in a sheet; and "See it in your story" (the climb, the face-off,
// the system's messages, the readings of the pages). The words and rows are src/domain/systems/screens/outline.ts; the
// changes are src/domain/systems/screens/systemsPage.ts; the editors are SystemEditors.tsx. A link's `tab` scrolls to
// the matching section (variables → Stats, tracks → Levels, kits → the first group, tables, sheets → Characters), and
// its `sheet` opens that character's sheet.

import { useRouter } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { characterPath } from '../../domain/characters/screens/create';
import { worldEntryPath } from '../../domain/codex/screens/entryPage';
import { newId } from '../../domain/ids';
import { StoryModel } from '../../domain/model/storyModel';
import type { SystemChanges } from '../../domain/systems/systemChanges';
import { type OutlineRow, type OutlineSection, systemOutline } from '../../domain/systems/screens/outline';
import {
  addGroup,
  addSheet,
  addTable,
  addToGroup,
  addTrack,
  addVariable,
  deleteSystemDialog,
  describeSystem,
  editList,
  kitsWords,
  newNamed,
  removeFrom,
  removeSystem,
  removingDialog,
  renameSystem,
  sheetsTab,
  systemChipLabel,
  systemsOf,
  systemsWords,
  trackWords,
  variableEdit,
} from '../../domain/systems/screens/systemsPage';
import { ActionSheet, ConfirmDelete, PromptSheet, Sheet, useFocusOnShow } from '../dialogs';
import { Chip, Field, GoldButton, Icon, IconButton, type IconName, Muted, OutlineButton, Panel } from '../kit';
import { rememberOrganizeTab } from '../organize/OrganizeScreen';
import { PageScroll } from '../pageScroll';
import { colors, fonts, space } from '../theme';
import { useToast } from '../toast';
import { AddThingSheet } from './AddThingSheet';
import { ItemEditor } from './ItemSheet';
import { RanksEditor, TableEditor, TrackEditor, VariableEditor } from './PartSheets';
import { GroupEditor } from './SystemEditors';
import { LevelsView, NumberLedgerView, PagesNamesView } from './PageReadings';
import { AddSystemSheet } from './SystemGallery';
import { OutlineSections, StoryRows, storyViews } from './SystemOutline';
import { SystemSwitch } from './SystemSwitch';
import { ClimbView, FaceOffView, SheetEditor, SystemSpeaks } from './SheetTools';
import { LiveWindow } from './StatusWindow';
import { useSystems } from './useSystems';

type Change = (c: SystemChanges) => void;
type Ask = { title: string; message: string; confirm: string; run: () => void } | null;
/** What is open in a sheet: a thing of the system (by its row's kind and id), a group, or a story view. */
type Open = { kind: OutlineRow['kind'] | 'group' | 'story'; id: string } | null;

/** The section a link's tab scrolls to. */
const tabSection = (tab: string | null, key: string) =>
  (tab === 'variables' && key === 'stats') ||
  (tab === 'tracks' && key === 'levels') ||
  (tab === 'kits' && key.startsWith('group:')) ||
  (tab === 'tables' && key === 'tables') ||
  (tab === 'sheets' && key === 'characters');

export function SystemScreen({ systemId, tab, sheetId, itemId = null }: { systemId: string | null; tab: string | null; sheetId: string | null; itemId?: string | null }) {
  const sys = useSystems();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<string | null>(systemId);
  const [open, setOpen] = useState<Open>(sheetId ? { kind: 'sheet', id: sheetId } : itemId ? { kind: 'item', id: itemId } : null);
  const [adding, setAdding] = useState<string | null>(null);
  const [addingTrack, setAddingTrack] = useState(false);
  const [addingSheet, setAddingSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [describing, setDescribing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [folded, setFolded] = useState(true);
  const [ask, setAsk] = useState<Ask>(null);
  const scroll = useRef<ComponentRef<typeof PageScroll>>(null);
  const scrollTo = useRef<string | null>(itemId ? `item:${itemId}` : (tab ?? (sheetId ? 'sheets' : null)));
  useEffect(() => setChosen(systemId), [systemId]);
  const model = useMemo(() => (sys ? StoryModel.fromSnapshot(sys.snapshot) : null), [sys]);
  const { systems, system } = model ? systemsOf(model, chosen) : { systems: [], system: null };
  const outline = useMemo(() => {
    const picked = model ? systemsOf(model, chosen).system : null;
    return model && picked ? systemOutline(picked, model) : [];
  }, [model, chosen]);

  const back = () => {
    rememberOrganizeTab('systems');
    router.navigate('/organize');
  };
  if (!sys || !model) {
    return (
      <Page top={insets.top} title="No novel open" onBack={() => router.navigate('/')}>
        <Muted>Systems work inside one novel. Open one from your Library.</Muted>
      </Page>
    );
  }
  if (!system) {
    return (
      <Page top={insets.top} title={systemsWords.title} onBack={back}>
        <Muted>This novel has no system yet. Begin one from Organize › Systems.</Muted>
        <OutlineButton label="Organize › Systems" icon="arrow-left" compact onPress={back} style={styles.start} />
      </Page>
    );
  }

  /** A thing made, then opened for editing. Nothing opens when the change is refused. */
  const create = (kind: NonNullable<Open>['kind'], id: string, change: Change) => {
    if (sys.now((c) => (change(c), true as const)) !== undefined) setOpen({ kind, id });
  };
  const remove = (ids: string[], what: string, change: Change) => {
    setOpen(null);
    // Always asked: Delete sits next to Move down in the sheet.
    const asked = removingDialog(model, system, new Set(ids), what) ?? { title: `Delete ${what}?`, message: 'This can’t be undone.', confirm: 'Delete' };
    setAsk({ title: asked.title, message: asked.message, confirm: asked.confirm, run: () => sys.now(change) });
  };

  const onAdd = (s: OutlineSection) => {
    const id = newId();
    if (s.key === 'stats' || s.key === 'pools') setAdding(s.key);
    else if (s.key === 'levels') setAddingTrack(true);
    else if (s.key === 'ranks') create('rank', id, editList(system.id, 'ranks', (all) => [...all, newNamed('rank', () => id)]));
    else if (s.key === 'tables') create('table', id, addTable(system.id, () => id));
    else if (s.key === 'characters') {
      if (sheetsTab(model, system, null).free.length === 0) toast(sheetsTab(model, system, null).empty ?? 'Every character and entry already has a sheet here.');
      else setAddingSheet(true);
    } else if (s.key === 'group:other') create('item', id, editList(system.id, 'items', (all) => [...all, { id, name: 'New item' }]));
    else create('item', id, addToGroup(system.id, { id: s.key.slice(6), name: s.title }, () => id));
  };
  const onLayout = (key: string, y: number) => {
    const target = scrollTo.current;
    // An item's link lands on the group that holds it.
    if (tabSection(target, key) || (target?.startsWith('item:') && outline.find((s) => s.key === key)?.rows.some((r) => r.id === target.slice(5)))) {
      scrollTo.current = null;
      scroll.current?.scrollTo({ y: Math.max(0, y - space.md), animated: false });
    }
  };

  const named = (id: string) => outline.flatMap((s) => s.rows).find((r) => r.id === id)?.title ?? '';
  let title = '';
  let body: ReactNode = null;
  if (open?.kind === 'variable') {
    title = named(open.id);
    body = <VariableEditor sys={sys} system={system} id={open.id} />;
  } else if (open?.kind === 'track') {
    title = named(open.id);
    body = <TrackEditor sys={sys} system={system} id={open.id} />;
  } else if (open?.kind === 'rank') {
    // Every rank in one sheet, whichever was opened or added.
    title = 'Ranks';
    body = <RanksEditor sys={sys} system={system} />;
  } else if (open?.kind === 'table') {
    title = named(open.id);
    body = <TableEditor sys={sys} system={system} id={open.id} />;
  } else if (open?.kind === 'item') {
    const item = system.items.find((i) => i.id === open.id);
    if (item) {
      title = item.name;
      body = <ItemEditor sys={sys} system={system} model={model} item={item} onRemove={() => remove([item.id], item.name, removeFrom(system.id, 'items', item.id))} />;
    }
  } else if (open?.kind === 'group') {
    const g = system.groupList.find((x) => x.id === open.id);
    if (g) {
      title = g.name;
      body = (
        <GroupEditor
          sys={sys}
          system={system}
          model={model}
          id={g.id}
          onRemove={(box) =>
            remove(box.itemIds, box.removeWhat, (c) => {
              removeFrom(system.id, 'groups', g.id)(c);
              editList(system.id, 'items', (all) => all.filter((i) => i['groupId'] !== g.id))(c);
            })
          }
        />
      );
    }
  } else if (open?.kind === 'sheet') {
    // A sheet opens here, with a way on to the character's own page.
    const picked = sheetsTab(model, system, open.id).selected;
    if (picked) {
      title = picked.name;
      body = (
        <View style={styles.gap}>
          <OutlineButton
            label={picked.open}
            icon="open-in-new"
            compact
            onPress={() => router.navigate((picked.character ? characterPath(picked.sheet.entryId) : worldEntryPath(picked.sheet.entryId)) as never)}
            style={styles.start}
          />
          <SheetEditor key={picked.sheet.id} sys={sys} systemId={system.id} sheetId={picked.sheet.id} />
        </View>
      );
    }
  } else if (open?.kind === 'story') {
    title = storyViews.find((v) => v.key === open.id)?.title ?? '';
    body =
      open.id === 'climb' ? (
        <ClimbView sys={sys} systemId={system.id} sheetId={null} />
      ) : open.id === 'faceoff' ? (
        <FaceOffView sys={sys} systemId={system.id} />
      ) : open.id === 'speaks' ? (
        <SystemSpeaks sys={sys} systemId={system.id} sheetId={null} onWrite={() => setOpen(null)} />
      ) : open.id === 'ledger' ? (
        <NumberLedgerView sys={sys} systemId={system.id} />
      ) : open.id === 'levels' ? (
        <LevelsView sys={sys} />
      ) : (
        <PagesNamesView sys={sys} systemId={system.id} />
      );
  }

  const stats = outline.find((s) => s.key === 'stats');
  const summary = [...(stats?.rows ?? [])].slice(0, 6).map((r) => `${r.title} ${r.value}`).join(' · ');
  const free = sheetsTab(model, system, null);

  return (
    <Page top={insets.top} title={systemsWords.title} subtitle={String(sys.snapshot.project['title'] ?? '')} onBack={back} scrollRef={scroll}>
      <View style={styles.wrap}>
        {systems.map((s) => (
          <View key={s.id} style={s.off && !(s.id === system.id) && styles.dim}>
            <Chip label={systemChipLabel(s)} selected={s.id === system.id} onPress={() => setChosen(s.id)} />
          </View>
        ))}
      </View>

      <View style={styles.nameRow}>
        <Text style={styles.name} accessibilityRole="header">
          {system.name}
        </Text>
        <SystemSwitch sys={sys} system={system} />
        <IconButton icon="dots-horizontal" label="More: rename, description, add or delete a system" onPress={() => setMenu(true)} />
      </View>
      {system.description.length > 0 && <Muted numberOfLines={3}>{system.description}</Muted>}
      {system.off && (
        <View style={styles.banner} accessibilityRole="alert">
          <Text style={styles.bannerTitle}>{systemsWords.turnedOff}</Text>
          <Muted>{systemsWords.turnedOffNote}</Muted>
        </View>
      )}

      <Panel style={styles.preview} glow={false}>
        <Pressable accessibilityRole="button" accessibilityLabel="Live preview" accessibilityState={{ expanded: !folded }} onPress={() => setFolded(!folded)} style={styles.previewHead}>
          <View style={styles.flex}>
            <Text style={styles.previewTitle}>Live preview</Text>
            {summary.length > 0 && (
              <Text style={styles.previewSummary} numberOfLines={1}>
                {summary}
              </Text>
            )}
          </View>
          <Icon name={folded ? 'chevron-down' : 'chevron-up'} size={20} color={colors.muted} />
        </Pressable>
        {!folded && <LiveWindow key={`window-${system.id}`} sys={sys} systemId={system.id} />}
      </Panel>

      <OutlineSections sections={outline} onOpen={(_, r) => setOpen({ kind: r.kind, id: r.id })} onAdd={onAdd} onEditGroup={(s) => setOpen({ kind: 'group', id: s.key.slice(6) })} onLayout={onLayout} />
      <OutlineButton
        label={kitsWords.addGroup}
        icon="plus"
        compact
        onPress={() => {
          const id = newId();
          create('group', id, addGroup(system.id, () => id));
        }}
        style={styles.start}
      />
      <StoryRows onOpen={(key) => setOpen({ kind: 'story', id: key })} />

      {body !== null && (
        <Sheet visible onClose={() => setOpen(null)} title={title} wide={open?.kind === 'story' || open?.kind === 'table'}>
          {body}
        </Sheet>
      )}
      {adding !== null && (
        <AddThingSheet
          title={adding === 'stats' ? 'Add a stat' : 'Add a pool'}
          initial={adding === 'stats' ? 'number' : 'resource'}
          onClose={() => setAdding(null)}
          onAdd={(kind, name) => {
            const id = newId();
            create('variable', id, (c) => {
              addVariable(system.id, kind, () => id)(c);
              variableEdit(system.id, id, 'name', name)?.(c);
            });
            // A number or a pool is done once named; a formula or a choice needs its fields.
            if (kind === 'number' || kind === 'resource') setOpen(null);
            setAdding(null);
          }}
        />
      )}
      <ActionSheet
        visible={addingTrack}
        title="Add a level track"
        onClose={() => setAddingTrack(false)}
        actions={(['levels', 'stages'] as const).map((k) => ({
          label: trackWords[k],
          icon: 'stairs-up' as IconName,
          onPress: () => {
            const id = newId();
            create('track', id, addTrack(system.id, k, () => id));
          },
        }))}
      />
      <ActionSheet
        visible={addingSheet}
        title={free.addTooltip}
        onClose={() => setAddingSheet(false)}
        actions={free.free.map((e) => ({
          label: e.name,
          icon: 'account-outline' as IconName,
          onPress: () => {
            const made = sys.now(addSheet(system.id, e.id));
            if (made) setOpen({ kind: 'sheet', id: made.id });
          },
        }))}
      />
      <ActionSheet
        visible={menu}
        title={system.name}
        onClose={() => setMenu(false)}
        actions={[
          { label: 'Rename', icon: 'pencil-outline', onPress: () => setRenaming(true) },
          { label: 'Description', icon: 'text-long', onPress: () => setDescribing(true) },
          { label: systemsWords.addSystem, icon: 'plus', onPress: () => setChoosing(true) },
          {
            label: systemsWords.delete,
            icon: 'delete-outline',
            tone: 'danger',
            onPress: () => {
              const d = deleteSystemDialog(system);
              setAsk({
                title: d.title,
                message: d.message,
                confirm: d.confirm,
                run: () => {
                  if (sys.now(removeSystem(system.id)) !== undefined) {
                    setChosen(null);
                    toast(d.done);
                  }
                },
              });
            },
          },
        ]}
      />
      <PromptSheet
        visible={renaming}
        title="Rename"
        label={systemsWords.name}
        initial={system.name}
        confirmLabel="Save"
        onClose={() => setRenaming(false)}
        onSubmit={(v) => {
          const change = renameSystem(system.id, v);
          if (change) sys.now(change);
          setRenaming(false);
        }}
      />
      {describing && (
        <DescribeSheet
          initial={system.description}
          onClose={() => setDescribing(false)}
          onSave={(text) => {
            sys.now(describeSystem(system.id, text));
            setDescribing(false);
          }}
        />
      )}
      {choosing && <AddSystemSheet sys={sys} model={model} onClose={() => setChoosing(false)} onMade={(id) => setChosen(id)} />}
      {ask && (
        <ConfirmDelete
          visible
          title={ask.title}
          message={ask.message}
          confirmLabel={ask.confirm}
          onClose={() => setAsk(null)}
          onConfirm={() => {
            ask.run();
            setAsk(null);
          }}
        />
      )}
    </Page>
  );
}

/** What the system is, in as many lines as it takes (the "Description" of the "…" menu). */
function DescribeSheet({ initial, onSave, onClose }: { initial: string; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(initial);
  const { ref, onShow } = useFocusOnShow();
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Description"
      onShow={onShow}
      footer={
        <>
          <OutlineButton label="Cancel" onPress={onClose} tone="muted" style={styles.flex} />
          <GoldButton label="Save" onPress={() => onSave(text.trim())} style={styles.flex} />
        </>
      }
    >
      <Field ref={ref} label={systemsWords.description} value={text} onChangeText={setText} multiline />
    </Sheet>
  );
}

function Page({
  top,
  title,
  subtitle,
  onBack,
  scrollRef,
  children,
}: {
  top: number;
  title: string;
  subtitle?: string;
  onBack: () => void;
  scrollRef?: React.Ref<ComponentRef<typeof PageScroll>>;
  children: ReactNode;
}) {
  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.head}>
        <IconButton icon="arrow-left" label="Back" onPress={onBack} />
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <PageScroll ref={scrollRef} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {children}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.6 },
  banner: { gap: 2, padding: space.md, borderRadius: 10, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 3, borderLeftColor: colors.gold, backgroundColor: colors.surface },
  bannerTitle: { fontFamily: fonts.ui, fontSize: 15, fontWeight: '700', color: colors.text },
  page: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm, paddingTop: space.sm },
  title: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  subtitle: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  body: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
  flex: { flex: 1 },
  start: { alignSelf: 'flex-start' },
  gap: { gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { flex: 1, fontFamily: fonts.display, fontSize: 23, letterSpacing: 0.6, color: colors.text },
  preview: { gap: space.sm, paddingVertical: space.xs },
  previewHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60 },
  previewTitle: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.6, color: colors.text },
  previewSummary: { fontFamily: fonts.numbers, fontSize: 12.5, color: colors.muted, marginTop: 2 },
});
