// The Organize home: one live line per section and "Pick up where you left off". Reads only what is already loaded
// (the story model); no chapter text. Counts and routes come from the owning code, not new rules.

import { entryPath } from '../characters/screens/create';
import { plural } from '../desk/format';
import { openedLabel } from '../libraryView';
import type { StoryModel } from '../model/storyModel';
import { systemsOf } from '../systems/screens/systemsPage';
import { eventPath } from '../timeline/timelineService';
import { isBuilt, visualViews } from '../visualize/views';

const WEEK = 7 * 86400000;

export type OrganizeLines = {
  characters: string;
  world: string;
  systems: string;
  plan: string;
  visualize: string;
  modules: string;
  /** Null when the count is not known: show "Checks and warnings". */
  review: string | null;
};

export type OrganizeHomeInput = {
  model: StoryModel;
  now: number;
  /** Names of the genre modules that are on (managerView(...).onIds, named from the library's `available()`). */
  moduleNames: readonly string[];
  /** Open warnings, only if the review has already been made (useReview().data); null/absent otherwise: the review
   * reads the whole book, so the home never makes it. */
  openWarnings?: number | null;
  /** How many views have something to draw (step 3); absent leaves the line as "17 views". */
  viewsWithContent?: number | null;
};

const join = (parts: (string | null)[]) => parts.filter((p): p is string => p !== null).join(' · ');

export function organizeHome({ model, now, moduleNames, openWarnings = null, viewsWithContent = null }: OrganizeHomeInput): OrganizeLines {
  let people = 0;
  let fresh = 0;
  let entries = 0;
  const types = new Set<string>();
  for (const e of model.entries.values()) {
    if (e.category === 'character') {
      people++;
      if (e.createdAt > 0 && e.createdAt <= now && now - e.createdAt < WEEK) fresh++;
    } else {
      entries++;
      types.add(e.category);
    }
  }
  const systems = systemsOf(model, null).systems;
  const events = model.events.size;
  const threads = model.threads.size;
  const views = visualViews.filter(isBuilt).length;
  return {
    characters:
      people === 0 ? 'No one yet' : join([`${people} ${people === 1 ? 'person' : 'people'}`, fresh > 0 ? `${fresh} new this week` : null]),
    world: entries === 0 ? 'Nothing yet' : `${plural(entries, 'entry', 'entries')} · ${plural(types.size, 'type')}`,
    systems: systems.length === 0 ? 'No systems yet' : join([plural(systems.length, 'system'), systems[0].name || null]),
    plan:
      events + threads === 0
        ? 'Nothing planned yet'
        : join([events > 0 ? plural(events, 'event') : null, threads > 0 ? plural(threads, 'thread') : null]),
    visualize: join([plural(views, 'view'), viewsWithContent === null ? null : `${viewsWithContent} with something to draw`]),
    modules: moduleNames.length === 0 ? 'None on' : moduleNames.length === 1 ? `${moduleNames[0]} on` : `${moduleNames.length} on`,
    review: openWarnings === null ? null : openWarnings === 0 ? 'In good order' : `${openWarnings} ${openWarnings === 1 ? 'thing' : 'things'} to look at`,
  };
}

export type RecentRecord = {
  id: string;
  /** "Character", the entry's type ("Faction"), or "Event". */
  kind: string;
  name: string;
  editedAt: number;
  /** The route to push. */
  target: string;
};

/** The records changed most recently (newest first): characters, world entries and events that carry an updated time. */
export function recentRecords(model: StoryModel, limit = 3): RecentRecord[] {
  const all: RecentRecord[] = [];
  for (const e of model.entries.values()) {
    if (e.updatedAt <= 0) continue;
    const character = e.category === 'character';
    all.push({
      id: e.id,
      kind: character ? 'Character' : model.categories.get(e.category)?.singular || 'Entry',
      name: e.name || 'Unnamed',
      editedAt: e.updatedAt,
      target: entryPath(e.id, { character }),
    });
  }
  for (const ev of model.events.values()) {
    const at = ev.raw['updatedAt'];
    if (typeof at !== 'number' || at <= 0) continue;
    all.push({ id: ev.id, kind: 'Event', name: ev.name || 'Untitled event', editedAt: at, target: eventPath(ev.id) });
  }
  return all.sort((a, b) => b.editedAt - a.editedAt).slice(0, Math.max(0, limit));
}

/** "edited just now", "edited 5 min ago", "edited 2 h ago", "edited yesterday", "edited 4 days ago", "edited 12 Mar". */
export const editedLabel = (at: number, now: number): string => `edited${openedLabel(at, now).slice('Opened'.length)}`;
