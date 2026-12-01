// THE LIBRARY (FEATURES.md section 4, laid out as the Library mock-up): a slim title row with search and a menu, the
// Continue strip, stage chips, one row for the order and the view, then the novels as cards, a list or a shelf; a gold
// "New" button floats over them. The menu (...) holds backups, templates, collections, the daily habit and help; on wide
// screens the Library Overview and Quick Actions stand beside the novels. It stands outside every novel, so the areas'
// bar is not shown here; each novel's Recent Activity is in its Analytics (owner, 2026-11-19).

import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackupService, type ImportPreview } from '../../data/backupService';
import { ReviewMark } from '../../domain/collab/reviewFiles';
import { SnapshotError } from '../../domain/snapshot/novelSnapshot';
import { openReviewCopy } from '../collab/useCollab';
import { pickTextFile, shareTextFile } from '../../data/files';
import { openNovelSettingKey } from '../../data/settingsStore';
import { requestEnd } from '../write/pendingFind';
import { startWritingSprint } from '../write/Sprint';
import { allowReminders, planReminders } from '../reminders';
import { reminderLabel, reminderSetting, type ReminderTime } from '../../domain/goals/reminder';
import { lastNodeSetting } from '../write/WriteScreen';
import {
  type CollectionKey,
  inCollection,
  defaultLibrarySort,
  type LibrarySort,
  librarySorts,
  matchesSearch,
  passesStage,
  readingTime,
  type StageFilter,
  stageChips,
  stageStillShown,
  sortNovels,
  wantsFirstBook,
} from '../../domain/libraryView';
import { type Novel, type NovelStatus, novelStatusLabel } from '../../domain/novel';
import { ActionSheet, ConfirmDelete, PromptSheet, Sheet } from '../dialogs';
import { openSearch, openTutorial } from '../search/opener';
import { Chip, GoldButton, Icon, type IconName, IconButton, Muted, Panel, SectionTitle } from '../kit';
import { EmptyState } from '../states';
import { useLibrary, useLibraryRevision } from '../LibraryContext';
import { colors, fonts, radius, sizeClassOf, space, tints } from '../theme';
import { useToast } from '../toast';
import { BackupSheet, CollectionPicker, ImportSheet, TemplatesSheet } from './LibrarySheets';
import { FirstBook } from './FirstBook';
import { MoreMenu, NewMenu, type NovelAction, type NovelMenuGroups, NovelMenu } from './LibraryMenus';
import { ContinueStrip, DailyHabit, pickUpPlace } from './PickUp';
import { ShelfView } from './ShelfView';
import { NovelCard, NovelRow } from './NovelCard';
import { NovelForm, type NovelFormResult } from './NovelForm';

type LibraryView = 'grid' | 'list' | 'shelf';
const views: { key: LibraryView; icon: IconName; label: string }[] = [
  { key: 'grid', icon: 'view-grid', label: 'Show as cards' },
  { key: 'list', icon: 'format-list-bulleted', label: 'Show as a list' },
  { key: 'shelf', icon: 'bookshelf', label: 'Show on a shelf' },
];
const holdHint = 'Tap a book to open it. Press and hold for its menu.';
const viewSetting = 'library.view';
const authorSetting = 'library.lastAuthor';

const clock = () => Date.now();

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function LibraryScreen() {
  const lib = useLibrary();
  const revision = useLibraryRevision();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const size = sizeClassOf(width);
  const phone = size === 'compact';

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [stage, setStage] = useState<StageFilter>('all');
  const [collection, setCollection] = useState<CollectionKey | null>(null);
  const [sort, setSort] = useState<LibrarySort>(defaultLibrarySort);
  const [view, setViewState] = useState<LibraryView>(() => {
    const v = lib.settings.read(viewSetting);
    return v === 'list' || v === 'shelf' ? v : 'grid';
  });

  const [form, setForm] = useState<{ editing: Novel | null; setupFrom: string | null } | null>(null);
  // The home-screen shortcut "New novel" (scriptor:///?new=1): the form, open.
  const { new: newAsked } = useLocalSearchParams<{ new?: string }>();
  useEffect(() => {
    if (newAsked !== '1') return;
    setForm({ editing: null, setupFrom: null });
    router.setParams({ new: undefined });
  }, [newAsked]); // eslint-disable-line react-hooks/exhaustive-deps
  const [menuFor, setMenuFor] = useState<Novel | null>(null);
  const [deleting, setDeleting] = useState<Novel | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [habitOpen, setHabitOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [collectFor, setCollectFor] = useState<Novel | null>(null);
  const [naming, setNaming] = useState<{ id: string | null; name: string; thenAdd?: string } | null>(null);
  const [collectionMenu, setCollectionMenu] = useState<{ id: string; name: string } | null>(null);

  const data = useMemo(() => {
    const novels = lib.library.novels();
    lib.collections.prune(new Set(novels.map((n) => n.id)));
    const stats = lib.novels.stats();
    return {
      novels,
      stats,
      custom: lib.collections.list(),
      restorePoints: lib.restorePoints.list(),
      pickUp: pickUpPlace(lib, novels),
      now: clock(),
    };
    // revision: read again after every write.
  }, [lib, revision]);

  const wordsOf = useCallback((id: string) => data.stats.get(id)?.words ?? 0, [data.stats]);
  const active = useMemo(() => data.novels.filter((n) => !n.archived), [data.novels]);
  const chips = useMemo(() => stageChips(data.novels), [data.novels]);
  // The chosen chip is dropped for All when its last novel leaves that stage.
  const stageNow = stageStillShown(stage, chips);
  // Really reset it, so a later Undo cannot bring back a filter the writer no longer sees.
  if (stageNow !== stage) setStage(stageNow);
  const shown = useMemo(
    () =>
      sortNovels(
        data.novels.filter(
          (n) =>
            passesStage(n, stageNow) && matchesSearch(n, query) && (collection === null || inCollection(n, collection, data.custom)),
        ),
        sort,
        wordsOf,
      ),
    [data, stageNow, query, collection, sort, wordsOf],
  );

  const totals = useMemo(
    () =>
      active.reduce(
        (t, n) => ({ words: t.words + wordsOf(n.id), chapters: t.chapters + (data.stats.get(n.id)?.chapters ?? 0) }),
        { words: 0, chapters: 0 },
      ),
    [active, wordsOf, data.stats],
  );

  const setView = (v: LibraryView) => {
    setViewState(v);
    lib.saves.saveNow(`setting:${viewSetting}`, () => lib.settings.write(viewSetting, v));
  };

  // ---- actions

  const attempt = (what: () => void, failure: string) => {
    try {
      what();
      return true;
    } catch (e) {
      toast(`${failure} (${message(e)}). Nothing was changed.`, { error: true });
      return false;
    }
  };

  /** Opens the novel in Write (or `to`, another of its areas): at `chapterId` when given, otherwise where the writer
   * left it. */
  const openNovel = (novel: Novel, chapterId?: string | null, to: '/write' | '/analytics' = '/write') => {
    attempt(() => {
      lib.settings.write(openNovelSettingKey, novel.id);
      if (chapterId) lib.settings.write(lastNodeSetting(novel.id), chapterId);
      lib.library.markOpened(novel.id);
    }, 'It could not be opened');
    router.navigate(to);
  };

  const startWriting = (novel: Novel) => {
    attempt(() => {
      const { previousStatus, chapterId } = lib.library.startWriting(novel.id);
      toast(`“${novel.title}” is now Drafting`, {
        action: { label: 'Undo', run: () => attempt(() => lib.library.setStatus(novel.id, previousStatus), 'Undo failed') },
      });
      openNovel(novel, chapterId);
    }, 'It could not be started');
  };

  const submitForm = ({ details, setupFrom, begin }: NovelFormResult) => {
    const editing = form?.editing ?? null;
    if (editing) {
      if (attempt(() => lib.library.updateDetails(editing.id, details), 'The details could not be saved')) {
        setForm(null);
        toast('Details saved');
      }
      return;
    }
    attempt(() => {
      const { novel, chapterId } = lib.library.create(details, { setupFrom: setupFrom ?? undefined, firstChapter: begin });
      lib.settings.write(authorSetting, novel.author);
      setForm(null);
      if (begin) openNovel(novel, chapterId);
      else toast(`Made “${novel.title}”`);
    }, 'The novel could not be made');
  };

  const saveBackup = async (novel: Novel) => {
    try {
      await shareTextFile(BackupService.fileNameFor(novel.title), lib.backups.exportBackup(novel.id));
    } catch (e) {
      toast(`The backup could not be saved (${message(e)}).`, { error: true });
    }
  };

  const importFile = async () => {
    try {
      const file = await pickTextFile();
      if (!file) return;
      setBackupsOpen(false);
      setPreview(lib.backups.previewImport(file.text));
    } catch (e) {
      toast(`${message(e)} Your library is unchanged.`, { error: true });
    }
  };

  const archive = (novel: Novel, archived: boolean) => {
    if (!attempt(() => lib.library.setArchived(novel.id, archived), 'It could not be changed')) return;
    toast(archived ? `Archived “${novel.title}”` : `Restored “${novel.title}”`, {
      action: { label: 'Undo', run: () => attempt(() => lib.library.setArchived(novel.id, !archived), 'Undo failed') },
    });
  };

  const changeStage = (novel: Novel, status: NovelStatus) => {
    const before = novel.status;
    if (!attempt(() => lib.library.setStatus(novel.id, status), 'The stage could not be changed')) return;
    toast(`“${novel.title}” is now ${novelStatusLabel(status)}`, {
      action: {
        label: 'Undo',
        // Only while the stage is still the one this change set: a later change is not overwritten.
        run: () =>
          attempt(() => {
            if (lib.library.novels().find((x) => x.id === novel.id)?.status === status) lib.library.setStatus(novel.id, before);
          }, 'Undo failed'),
      },
    });
  };

  const remove = (novel: Novel) => {
    setDeleting(null);
    attempt(() => {
      const point = lib.library.delete(novel.id);
      if (lib.settings.read(openNovelSettingKey) === novel.id) lib.settings.write(openNovelSettingKey, null);
      toast(`Deleted “${novel.title}”`, {
        action: { label: 'Undo', run: () => attempt(() => lib.library.undoDelete(point), 'Undo failed') },
      });
    }, 'It could not be deleted');
  };

  const menuActions = (n: Novel): NovelMenuGroups => {
    const start: NovelAction = {
      label: 'Start writing it',
      icon: 'feather',
      hint: 'Make it Drafting and open its first chapter',
      onPress: () => startWriting(n),
      hidden: n.isReviewCopy || !(n.status === 'planning' || n.status === 'on-hold'),
    };
    const open: NovelAction = { label: n.status === 'complete' ? 'View' : 'Continue', icon: 'play-circle-outline', onPress: () => openNovel(n) };
    // An idea with nothing written leads with Start writing it; otherwise Continue leads and Start stays a plain row.
    const idea = !start.hidden && wordsOf(n.id) === 0;
    return {
      primary: [idea ? start : open],
      about: [
        idea ? open : start,
        { label: 'Numbers', icon: 'chart-bar', hint: 'Words, pace and progress', onPress: () => openNovel(n, null, '/analytics') },
        { label: 'Edit details', icon: 'pencil-outline', hint: 'Title, synopsis, target, cover', onPress: () => setForm({ editing: n, setupFrom: null }), hidden: n.isReviewCopy },
      ],
      keep: [
        {
          label: n.pinned ? 'Remove from Favorites' : 'Add to Favorites',
          icon: n.pinned ? 'star-off-outline' : 'star-outline',
          onPress: () => attempt(() => lib.library.setPinned(n.id, !n.pinned), 'It could not be changed'),
          hidden: n.archived,
        },
        { label: 'Add to collection', icon: 'folder-plus-outline', onPress: () => setCollectFor(n) },
        {
          label: 'Duplicate',
          icon: 'content-copy',
          hint: 'A separate copy to try things in',
          onPress: () => attempt(() => toast(`Made “${lib.library.duplicate(n.id).title}”`), 'It could not be duplicated'),
          hidden: n.isReviewCopy,
        },
      ],
      end: [
        {
          label: n.archived ? 'Restore from archive' : 'Archive',
          icon: 'archive-outline',
          hint: n.archived ? 'Show it in the Library again' : 'Hide it from the Library, keep everything',
          onPress: () => archive(n, !n.archived),
        },
        { label: 'Save a backup', icon: 'content-save-outline', hint: 'A copy you can restore later', onPress: () => saveBackup(n) },
        { label: 'Delete…', icon: 'delete-outline', hint: 'Remove this novel from this phone', tone: 'danger', onPress: () => setDeleting(n) },
      ],
    };
  };
  type Tile = { key: CollectionKey; label: string; icon: IconName; color: string };
  const tiles: Tile[] = [
    { key: { kind: 'favorites' }, label: 'Favorites', icon: 'star', color: colors.gold },
    { key: { kind: 'drafts' }, label: 'My Drafts', icon: 'bookmark-outline', color: colors.gold },
    { key: { kind: 'completed' }, label: 'Completed', icon: 'check-circle', color: colors.success },
    { key: { kind: 'on-hold' }, label: 'On Hold', icon: 'pause', color: colors.gold },
    ...data.custom.map((c): Tile => ({ key: { kind: 'custom', id: c.id }, label: c.name, icon: 'folder', color: colors.gold })),
  ];
  const collectionTiles = tiles.map((t) => ({
    ...t,
    count: data.novels.filter((n) => inCollection(n, t.key, data.custom)).length,
  }));

  const sameKey = (a: CollectionKey | null, b: CollectionKey) =>
    a !== null && a.kind === b.kind && (a.kind !== 'custom' || (b.kind === 'custom' && a.id === b.id));

  // ---- layout

  // No rail in the Library: only the side column on wide screens takes width from the novels.
  const mainWidth = width - (size === 'expanded' ? 320 : 0);
  const gutter = phone ? space.md : space.lg;
  // As many columns as hold a card of at least 170, two to four.
  const columns = Math.max(2, Math.min(4, Math.floor((mainWidth - gutter * 2 + space.md) / (170 + space.md))));
  const cardWidth = Math.floor((mainWidth - gutter * 2 - space.md * (columns - 1)) / columns);

  const remind = (time: ReminderTime | null) => {
    void (async () => {
      if (time !== null && !(await allowReminders())) {
        toast('Notifications are off for Scriptor. Turn them on in Android’s settings to get the nudge.', { error: true });
        return;
      }
      lib.saves.saveNow(`setting:${reminderSetting}`, () => {
        lib.settings.write(reminderSetting, time);
        lib.novels.touchSettings();
      });
      await planReminders(lib);
      toast(time ? `A nudge each day at ${reminderLabel(time)}, never on a day you have written.` : 'No more daily nudge.');
    })();
  };
  const pledge = (words: number) => {
    if (!data.pickUp) return;
    if (attempt(() => lib.manuscript.setWordGoal(data.pickUp!.novel.id, 'daily', words), 'The goal could not be saved')) {
      toast(`Today's goal: ${words.toLocaleString('en-US')} words. The ring on Write fills as you write.`);
    }
  };
  const habitHint =
    [
      data.pickUp?.reminder ? `Nudge at ${reminderLabel(data.pickUp.reminder)}` : null,
      data.pickUp?.goal ? `${data.pickUp.goal.toLocaleString('en-US')} words a day` : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Your goal and a daily nudge';
  const newNovel = () => setForm({ editing: null, setupFrom: null });
  const showSearch = searching || query !== '';
  const sortLabel = librarySorts.find((s) => s.key === sort)?.label;

  const header = (
    <View style={{ paddingTop: insets.top + space.sm }}>
      <View style={styles.titleRow}>
        <Text style={styles.heading} accessibilityRole="header">
          Library
        </Text>
        <IconButton
          icon={showSearch ? 'close' : 'magnify'}
          label={showSearch ? 'Close search' : 'Search novels'}
          onPress={() => {
            setQuery('');
            setSearching(!showSearch);
          }}
          color={colors.gold}
        />
        <IconButton icon="dots-horizontal" label="Library menu" onPress={() => setMoreOpen(true)} />
      </View>
      {showSearch && (
        <View style={styles.search}>
          <Icon name="magnify" size={22} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your novels…"
            placeholderTextColor={colors.muted}
            selectionColor={colors.gold}
            accessibilityLabel="Search your novels"
            style={styles.searchInput}
            returnKeyType="search"
            autoFocus
          />
          {query.length > 0 && <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} size={18} color={colors.muted} />}
        </View>
      )}

      {query === '' && wantsFirstBook(data.novels) ? (
        <FirstBook
          wide={!phone}
          onBegin={(title) =>
            attempt(() => {
              const author = lib.settings.read(authorSetting);
              const { novel, chapterId } = lib.library.create(
                { title, author: typeof author === 'string' ? author : '' },
                { firstChapter: true },
              );
              openNovel(novel, chapterId);
            }, 'The novel could not be made')
          }
        />
      ) : data.pickUp && query === '' && (
        <ContinueStrip
          place={data.pickUp}
          onContinue={() => {
            const { novel, chapter } = data.pickUp!;
            requestEnd(chapter.id);
            openNovel(novel, chapter.id);
          }}
          onSprint={() => {
            const { novel, chapter } = data.pickUp!;
            requestEnd(chapter.id);
            openNovel(novel, chapter.id);
            startWritingSprint(lib, 15);
          }}
        />
      )}

      {data.novels.length > 0 && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsScroll}>
            {chips.map((c) => (
              <Chip key={c.key} label={`${c.label} ${c.count}`} selected={stageNow === c.key} onPress={() => setStage(c.key)} />
            ))}
          </ScrollView>
          {collection && (
            <View style={styles.showing}>
              <Icon name="filter-variant" size={18} color={colors.sky} />
              <Text style={styles.showingText}>Collection: {collectionTiles.find((t) => sameKey(collection, t.key))?.label}</Text>
              <IconButton icon="close" label="Show every novel" onPress={() => setCollection(null)} size={18} color={colors.sky} />
            </View>
          )}
          <View style={styles.controls}>
            <Text style={styles.count} numberOfLines={1}>
              {shown.length} {shown.length === 1 ? 'novel' : 'novels'}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Sort novels: ${sortLabel}`} onPress={() => setSortOpen(true)} style={styles.sort}>
              <Text style={styles.sortText}>{sortLabel}</Text>
              <Icon name="menu-down" size={20} color={colors.muted} />
            </Pressable>
            <View style={styles.segments} accessibilityRole="radiogroup">
              {views.map((v) => (
                <Pressable
                  key={v.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: view === v.key }}
                  accessibilityLabel={v.label}
                  onPress={() => setView(v.key)}
                  style={[styles.segment, view === v.key && styles.segmentOn]}
                >
                  <Icon name={v.icon} size={20} color={view === v.key ? colors.gold : colors.muted} />
                </Pressable>
              ))}
            </View>
          </View>
        </>
      )}
    </View>
  );

  const novelsBlock =
    data.novels.length === 0 ? (
      <EmptyState
        icon="book-plus-outline"
        title="Your library is empty"
        message="Start your first novel, or import a backup from Scriptor or Novel Builder."
        action={<GoldButton label="New Novel" icon="plus" onPress={newNovel} style={styles.emptyButton} />}
      />
    ) : shown.length === 0 ? (
      <EmptyState
        icon="magnify-close"
        title="No novels match"
        message="Your novels are unchanged; they are only hidden by the search or filters."
        action={
          <GoldButton
            label="Clear search and filters"
            onPress={() => {
              setQuery('');
              setStage('all');
              setSearching(false);
              setCollection(null);
            }}
            style={styles.emptyButton}
          />
        }
      />
    ) : view === 'grid' ? (
      <>
        <View style={styles.grid}>
          {shown.map((n) => (
            <NovelCard
              key={n.id}
              novel={n}
              stats={data.stats.get(n.id)}
              width={cardWidth}
              now={data.now}
              onOpen={() => openNovel(n)}
              onMenu={() => setMenuFor(n)}
            />
          ))}
        </View>
        <Text style={styles.hint}>{holdHint}</Text>
      </>
    ) : view === 'shelf' ? (
      <ShelfView novels={shown} stats={data.stats} onOpen={(n) => openNovel(n)} onMenu={(n) => setMenuFor(n)} />
    ) : (
      <>
        <View style={styles.list}>
          {shown.map((n) => (
            <NovelRow key={n.id} novel={n} stats={data.stats.get(n.id)} now={data.now} onOpen={() => openNovel(n)} onMenu={() => setMenuFor(n)} />
          ))}
        </View>
        <Text style={styles.hint}>{holdHint}</Text>
      </>
    );

  const collectionsList = (
    <>
      {collectionTiles.map((t) => (
        <Pressable
          key={t.key.kind === 'custom' ? t.key.id : t.key.kind}
          accessibilityRole="button"
          accessibilityState={{ selected: sameKey(collection, t.key) }}
          accessibilityLabel={`${t.label}, ${t.count} ${t.count === 1 ? 'novel' : 'novels'}${t.key.kind === 'custom' ? '. Hold to rename or remove.' : ''}`}
          onPress={() => {
            setCollection(sameKey(collection, t.key) ? null : t.key);
            setCollectionsOpen(false);
          }}
          onLongPress={() => t.key.kind === 'custom' && setCollectionMenu({ id: t.key.id, name: t.label })}
          style={[styles.collection, sameKey(collection, t.key) && styles.collectionOn]}
        >
          <Icon name={t.icon} size={26} color={t.color} />
          <View style={styles.collectionText}>
            <Text style={styles.collectionName} numberOfLines={1}>
              {t.label}
            </Text>
            <Muted>
              ({t.count} {t.count === 1 ? 'Novel' : 'Novels'})
            </Muted>
          </View>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New collection"
        onPress={() => {
          setCollectionsOpen(false);
          setNaming({ id: null, name: '' });
        }}
        style={[styles.collection, styles.collectionNew]}
      >
        <Icon name="folder-plus-outline" size={26} color={colors.sky} />
        <View style={styles.collectionText}>
          <Text style={styles.collectionName}>Custom Collection</Text>
          <Muted>Make your own</Muted>
        </View>
      </Pressable>
    </>
  );

  const overview = (
    <Panel style={styles.block}>
      <SectionTitle icon="chart-bar" title="Library Overview" />
      <OverviewLine icon="book-open-page-variant-outline" text={`${active.length} ${active.length === 1 ? 'Novel' : 'Novels'}`} />
      <OverviewLine icon="file-document-outline" text={`${totals.words.toLocaleString('en-US')} Words`} />
      <OverviewLine icon="feather" text={`${totals.chapters.toLocaleString('en-US')} Chapters`} />
      <OverviewLine icon="clock-outline" text={`${readingTime(totals.words)} Reading`} />
    </Panel>
  );

  const quickActions = (
    <Panel style={styles.block}>
      <SectionTitle icon="lightning-bolt" title="Quick Actions" />
      <QuickAction icon="file-document-edit-outline" label="Create Novel" onPress={newNovel} />
      <QuickAction icon="download-outline" label="Import from File" onPress={importFile} />
      <QuickAction icon="cloud-upload-outline" label="Backups" onPress={() => setBackupsOpen(true)} />
      <QuickAction icon="view-dashboard-outline" label="Manage Templates" onPress={() => setTemplatesOpen(true)} />
    </Panel>
  );

  // No bottom bar in the Library: the page keeps clear of the system's navigation and of the floating New button.
  const bottomPad = insets.bottom + 96;

  return (
    <View style={styles.page}>
      <View style={styles.columns}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[{ paddingHorizontal: gutter, paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
        >
          {header}
          {novelsBlock}
        </ScrollView>
        {size === 'expanded' && (
          <ScrollView style={styles.side} contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingBottom: bottomPad }}>
            {overview}
            {quickActions}
          </ScrollView>
        )}
      </View>
      <GoldButton
        label="New"
        icon="plus"
        accessibilityLabel="New: a blank novel, from a template, or import a file"
        onPress={() => setNewOpen(true)}
        style={[styles.fab, { right: gutter + (size === 'expanded' ? 320 : 0), bottom: insets.bottom + space.lg }]}
      />

      <NovelForm
        visible={form !== null}
        editing={form?.editing ?? null}
        setupFrom={form?.setupFrom ?? null}
        defaultAuthor={String(lib.settings.read(authorSetting) ?? '')}
        otherNovels={active}
        onSubmit={submitForm}
        onClose={() => setForm(null)}
      />
      <NovelMenu
        novel={menuFor}
        words={menuFor ? wordsOf(menuFor.id) : 0}
        groups={menuFor ? menuActions(menuFor) : null}
        onStage={(status) => menuFor && changeStage(menuFor, status)}
        onClose={() => setMenuFor(null)}
      />
      <ConfirmDelete
        visible={deleting !== null}
        title="Delete this novel?"
        message={`“${deleting?.title ?? ''}” and everything in it will be deleted. A restore point is kept first, so you can undo it, or bring it back later from Backups → Restore points.`}
        confirmLabel="Delete"
        onConfirm={() => deleting && remove(deleting)}
        onClose={() => setDeleting(null)}
      />
      <ImportSheet
        preview={preview}
        onClose={() => setPreview(null)}
        onAsCopy={() => {
          const p = preview;
          setPreview(null);
          if (p) attempt(() => toast(`Imported “${lib.library.importAsCopy(p).title}”`), 'It could not be imported');
        }}
        onOpenReview={() => {
          const p = preview;
          setPreview(null);
          if (!p) return;
          const mark = ReviewMark.of(p.snapshot.project);
          try {
            const id = openReviewCopy(lib, p.snapshot);
            lib.settings.write(openNovelSettingKey, id);
            router.navigate('/write');
            toast(`Opened the review copy of “${mark?.title ?? p.title}”. It is in Write.`);
          } catch (e) {
            toast(
              e instanceof SnapshotError
                ? `This review copy cannot be opened: ${e.reason}.`
                : `The review copy could not be opened, and nothing was changed (${message(e)}).`,
              { error: true },
            );
          }
        }}
        onReplace={() => {
          const p = preview;
          setPreview(null);
          if (!p) return;
          attempt(() => {
            const point = lib.backups.importBackup(p);
            toast(point ? `Replaced “${p.title}”. Your version is kept as a restore point.` : `Imported “${p.title}”`, {
              action: point ? { label: 'Undo', run: () => attempt(() => lib.backups.restore(point), 'Undo failed') } : undefined,
            });
          }, 'It could not be imported');
        }}
      />
      <BackupSheet
        visible={backupsOpen}
        novels={active}
        restorePoints={data.restorePoints}
        onSave={saveBackup}
        onImport={importFile}
        onRestore={(p) =>
          attempt(() => {
            lib.backups.restore(p.id);
            setBackupsOpen(false);
            toast(`Restored “${p.title}”. The version it replaced is kept as a restore point.`);
          }, 'It could not be restored')
        }
        onClose={() => setBackupsOpen(false)}
      />
      <TemplatesSheet
        visible={templatesOpen}
        novels={active}
        onUse={(id) => {
          setTemplatesOpen(false);
          setForm({ editing: null, setupFrom: id });
        }}
        onClose={() => setTemplatesOpen(false)}
      />
      <ActionSheet
        visible={sortOpen}
        title="Sort by"
        actions={librarySorts.map((s) => ({
          label: s.label,
          icon: s.key === sort ? 'check' : 'sort',
          onPress: () => setSort(s.key),
        }))}
        onClose={() => setSortOpen(false)}
      />
      <NewMenu
        visible={newOpen}
        onBlank={newNovel}
        onTemplate={() => setTemplatesOpen(true)}
        onImport={importFile}
        onClose={() => setNewOpen(false)}
      />
      <MoreMenu
        visible={moreOpen}
        habitHint={habitHint}
        on={{
          backups: () => setBackupsOpen(true),
          templates: () => setTemplatesOpen(true),
          collections: () => setCollectionsOpen(true),
          overview: () => setOverviewOpen(true),
          habit: () => setHabitOpen(true),
          search: openSearch,
          help: openTutorial,
          settings: () => router.navigate('/settings'),
        }}
        onClose={() => setMoreOpen(false)}
      />
      <Sheet visible={collectionsOpen} onClose={() => setCollectionsOpen(false)} title="Collections">
        {collectionsList}
      </Sheet>
      <Sheet visible={overviewOpen} onClose={() => setOverviewOpen(false)} title="Library overview">
        {overview}
      </Sheet>
      <Sheet visible={habitOpen} onClose={() => setHabitOpen(false)} title="Daily habit">
        {data.pickUp ? (
          <DailyHabit place={data.pickUp} onPledge={pledge} onRemind={remind} />
        ) : (
          <Muted>Open a novel and write in it first. Its week, goal and daily nudge show here.</Muted>
        )}
      </Sheet>
      <CollectionPicker
        novel={collectFor}
        collections={data.custom}
        onToggle={(id, member) => collectFor && attempt(() => lib.collections.setMember(id, collectFor.id, member), 'It could not be changed')}
        onNew={() => {
          const n = collectFor;
          setCollectFor(null);
          setNaming({ id: null, name: '', thenAdd: n?.id });
        }}
        onClose={() => setCollectFor(null)}
      />
      <PromptSheet
        visible={naming !== null}
        title={naming?.id ? 'Rename collection' : 'New collection'}
        label="Name"
        initial={naming?.name ?? ''}
        confirmLabel={naming?.id ? 'Rename' : 'Make it'}
        onSubmit={(name) => {
          const n = naming;
          setNaming(null);
          if (!n) return;
          attempt(() => {
            if (n.id) lib.collections.rename(n.id, name);
            else {
              const made = lib.collections.create(name);
              if (n.thenAdd) lib.collections.setMember(made.id, n.thenAdd, true);
              toast(`Made the collection “${made.name}”`);
            }
          }, 'The collection could not be saved');
        }}
        onClose={() => setNaming(null)}
      />
      <ActionSheet
        visible={collectionMenu !== null}
        title={collectionMenu?.name ?? 'Collection'}
        actions={[
          { label: 'Rename', icon: 'pencil-outline', onPress: () => collectionMenu && setNaming({ id: collectionMenu.id, name: collectionMenu.name }) },
          {
            label: 'Remove the collection',
            icon: 'folder-remove-outline',
            tone: 'danger',
            onPress: () => {
              const c = collectionMenu;
              if (!c) return;
              const before = lib.collections.list();
              attempt(() => lib.collections.remove(c.id), 'It could not be removed');
              if (collection?.kind === 'custom' && collection.id === c.id) setCollection(null);
              toast(`Removed “${c.name}”. Its novels stay in your library.`, {
                action: { label: 'Undo', run: () => attempt(() => lib.settings.write('library.collections', before), 'Undo failed') },
              });
            },
          },
        ]}
        onClose={() => setCollectionMenu(null)}
      />
    </View>
  );
}

function OverviewLine({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.overviewLine}>
      <Icon name={icon} size={24} color={colors.muted} />
      <Text style={styles.overviewText}>{text}</Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }): ReactNode {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quick, pressed && { backgroundColor: colors.elevated }]}>
      <Icon name={icon} size={20} color={colors.sky} />
      <Text style={styles.quickText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  columns: { flex: 1, flexDirection: 'row' },
  flex: { flex: 1 },
  side: { width: 320, flexGrow: 0, paddingRight: space.lg, paddingLeft: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  heading: { flex: 1, fontFamily: fonts.display, fontWeight: '600', fontSize: 23, letterSpacing: 0.7, color: colors.text },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingLeft: space.md,
    marginBottom: space.md,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
  },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.ui, fontSize: 16, paddingVertical: space.sm },
  chipsScroll: { flexGrow: 0 },
  chips: { gap: space.sm, paddingBottom: space.md },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  count: { flex: 1, fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  sort: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingLeft: space.sm },
  sortText: { fontFamily: fonts.ui, fontWeight: '500', fontSize: 14, color: colors.text },
  segments: { flexDirection: 'row', borderRadius: radius.field, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated, overflow: 'hidden' },
  hint: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: space.md },
  segment: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: tints.panelSolid },
  fab: { position: 'absolute', minWidth: 104 },
  showing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
    paddingLeft: space.md,
    marginBottom: space.md,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.sky,
  },
  showingText: { fontFamily: fonts.ui, fontSize: 14, color: colors.sky },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  list: { gap: space.sm },
  emptyButton: { marginTop: space.md },
  block: { marginTop: space.lg },
  collection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    padding: space.md,
    marginBottom: space.sm,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.elevated,
  },
  collectionOn: { borderColor: colors.gold },
  collectionNew: { borderStyle: 'dashed', borderColor: colors.sky },
  // The words beside the icon shrink to the tile, so a long name or bold text never runs past its edge.
  collectionText: { flexShrink: 1 },
  collectionName: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
  overviewLine: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  overviewText: { fontFamily: fonts.ui, fontSize: 17, color: colors.text },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 46,
    paddingHorizontal: space.md,
    marginBottom: space.sm,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickText: { fontFamily: fonts.ui, fontSize: 15, color: colors.text },
});
