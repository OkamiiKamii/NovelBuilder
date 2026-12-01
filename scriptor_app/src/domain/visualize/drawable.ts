// Which Visualize views have something to draw for this novel, read from the story model alone (no chapter text).
// Counts only, never a drawing: a false "something to draw" is fine, a false "nothing" is not.

import { abilityTree } from '../abilities/paths';
import { factionsOf } from '../factions/ties';
import { ownedItems } from '../factions/ownership';
import type { JsonMap } from '../json';
import type { StoryModel } from '../model/storyModel';
import { isPlace } from '../places/explore';
import { twoOrders } from '../timeline/narrative';
import { kindsOf } from './kinds';
import { progressionRows } from './summaries';

const hasCharacter = (m: StoryModel) => [...m.entries.values()].some((e) => e.category === 'character');

const rules: Record<string, (m: StoryModel, snapshots?: readonly unknown[]) => boolean> = {
  timeline: (m) => m.events.size > 0,
  order: (m) => twoOrders(m).events.length > 0,
  // The map's page offers the first tie when there are characters but no ties.
  relationships: hasCharacter,
  plot: (m) => m.threads.size > 0,
  structure: (m) => m.order.chapters.length > 0,
  graph: (m) => m.entries.size + m.events.size + m.nodes.size + m.threads.size + m.abilities.size > 0,
  places: (m) => [...m.entries.values()].some(isPlace),
  // Without the snapshot rows (not in the model) a character with only snapshots is missed.
  progression: (m, snaps) => progressionRows(m, (snaps ?? []) as JsonMap[]).length > 0,
  history: hasCharacter,
  appearances: (m) => hasCharacter(m) && m.order.chapters.length > 0,
  // shortcut: secrets live outside the model; any character may hold one, so say yes when a character exists.
  knowledge: hasCharacter,
  // The built-in kinds always exist, so the page is never empty of kinds; it draws when some kind has records.
  kinds: (m) => kindsOf(m).some((k) => k.count > 0),
  abilities: (m) => abilityTree(m).nodes.length > 0,
  journeys: (m) => m.journeys.length > 0,
  factions: (m) => factionsOf(m).length > 0,
  ownership: (m) => ownedItems(m).length > 0,
  // Every chart needs chapters, characters or events.
  charts: (m) => m.order.chapters.length > 0 || m.events.size > 0 || hasCharacter(m),
};

/** Keys of the views (visualViews) that would draw something for this novel. `progressSnapshots` is
 * `snapshot.rows('progressSnapshots')`; leave it out and a character with only snapshots is not counted. */
export function drawableViews(model: StoryModel, progressSnapshots?: readonly unknown[]): ReadonlySet<string> {
  return new Set(Object.keys(rules).filter((k) => rules[k](model, progressSnapshots)));
}
