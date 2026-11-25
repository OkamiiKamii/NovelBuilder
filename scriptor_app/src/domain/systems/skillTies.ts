// A World entry tied to one skill (an item) of a system: one thing seen from two sides. The tie is stored on the entry
// row as `ability: "<systemId>/<itemId>"` (written only when tied). Ties to an Off system show nothing from the system.

import type { JsonMap } from '../json';
import { localeCompare } from '../collation';
import { abilityId } from '../model/entityRef';
import { type AbilityRecord, type StoryModel } from '../model/storyModel';
import { builtinAliasOf, type Category, standIn } from '../records/category';
import { Entry } from '../records/entry';
import { type SysGroup, type SysItem, type SystemBlueprint, isSystemOn } from '../records/system';
import { dartToLowerCase, dartTrim } from '../text/dartString';
import { type SheetItem, SheetProfile, computeSheet } from './compute';

const same = (a: string, b: string) => dartToLowerCase(dartTrim(a)) === dartToLowerCase(dartTrim(b));

/** The skill an entry is tied to (`<systemId>/<itemId>`), or null. */
export function tiedAbilityId(entry: Entry | JsonMap): string | null {
  const v = (entry instanceof Entry ? entry.raw : entry)['ability'];
  return typeof v === 'string' && v.length > 0 ? v : null;
}

/** Where Skills go in this novel: the built-in `skill`, or the category that stands in for it. */
export function skillKindKey(categories: readonly Category[]): string {
  return categories.some((c) => c.key === 'skill' && !c.archived) ? 'skill' : (standIn('skill', categories)?.key ?? 'skill');
}

const stem = (s: string) => {
  const w = dartToLowerCase(dartTrim(s));
  return w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.endsWith('sses') ? w.slice(0, -2) : w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
};

/** The World type a group's items belong to: the one stored on the group (`worldType`) if it is still there, else the type
 * whose name or singular is the group's name ("Job" ↔ "Jobs", "Classes" ↔ "Class"), else null. */
export function worldTypeOf(_system: SystemBlueprint, group: SysGroup, categories: readonly Category[]): string | null {
  // Characters have their own pages: a group is never filed as them.
  const live = categories.filter((c) => !c.archived && c.key !== 'character');
  const stored = group.raw['worldType'];
  if (typeof stored === 'string' && live.some((c) => c.key === stored)) return stored;
  const want = stem(group.name);
  const byName = live.find((c) => stem(c.name) === want) ?? live.find((c) => stem(c.singular) === want);
  if (byName) return byName.key;
  // Another word for a built-in: a "Classes" group goes with Jobs.
  const alias = builtinAliasOf(group.name);
  return alias !== null && live.some((c) => c.key === alias) ? alias : null;
}

/** Groups of On systems whose World type is `typeKey`. */
export function groupsForType(model: StoryModel, typeKey: string): { system: SystemBlueprint; group: SysGroup }[] {
  const cats = [...model.categories.values()];
  return [...model.systems.values()].flatMap((system) => system.groupList.filter((g) => worldTypeOf(system, g, cats) === typeKey).map((group) => ({ system, group })));
}

export const skillsGroupOf = (system: SystemBlueprint) => system.groupList.find((g) => same(g.name, 'Skills')) ?? null;

/** The Leveling Job: stamped `preset: 'leveling-job'`, or (older copies) named "The Job" with a "Skills" group. */
export function isJobSystem(system: SystemBlueprint): boolean {
  return system.raw['preset'] === 'leveling-job' || (same(system.name, 'The Job') && skillsGroupOf(system) !== null);
}

/** The Job systems that still have a Skills group (`model.systems` holds only the On ones), in model order. */
export const jobSystems = (model: StoryModel): SystemBlueprint[] => [...model.systems.values()].filter((s) => isJobSystem(s) && skillsGroupOf(s) !== null);

/** What the sheet says about one item held alone: its effects, costs and warnings. */
export const itemSheet = (system: SystemBlueprint, item: SysItem): SheetItem | undefined => computeSheet(system, new SheetProfile({ itemIds: [item.id] })).items[0];

/** Short plain lines for what an item changes: "Strength ×20 at rank S", "Agility +5". Pass `sheet` when already computed. */
export function boostLines(system: SystemBlueprint, item: SysItem, sheet: SheetItem | undefined = itemSheet(system, item)): string[] {
  const rank = system.rankName(item);
  // The sheet writes "× 20"; a short line reads "×20".
  const say = (m: SysItem['modifiers'][number], line: string) => (m.byRank && rank.length > 0 ? `${line.replace('× ', '×')} at rank ${rank}` : line.replace('× ', '×'));
  // The sheet skips a modifier it cannot place; with all placed, effects and modifiers pair up.
  if (sheet !== undefined && sheet.effects.length === item.modifiers.length) return item.modifiers.map((m, i) => say(m, sheet.effects[i]));
  return item.modifiers.flatMap((m) => {
    const line = itemSheet(system.withFields({ items: [{ ...item.raw, modifiers: [m.raw] }] }), item)?.effects[0];
    return line === undefined ? [] : [say(m, line)];
  });
}

export type SkillTie = {
  abilityId: string;
  system: SystemBlueprint;
  item: SysItem;
  group: string;
  groupName: string;
  /** The item's group allows one at a time (a class, a job). */
  oneAtATime: boolean;
  rank: string | null;
  /** Short plain lines: "Strength ×20 at rank S". */
  boosts: string[];
  cost: string[];
  cooldown: string;
  /** Characters whose sheet on that system holds the skill and has not switched it off. */
  holders: { entryId: string; name: string }[];
};

/** What the system says about a skill, from the entry's side. Null when untied, dangling, or the system is Off. */
export function tieOf(model: StoryModel, entryId: string): SkillTie | null {
  const entry = model.entries.get(entryId);
  const id = entry === undefined ? null : tiedAbilityId(entry);
  const ability = id === null ? undefined : model.abilities.get(id);
  if (id === null || ability === undefined || !isSystemOn(ability.system)) return null;
  const { system, item } = ability;
  const sheet = itemSheet(system, item);
  const boosts = boostLines(system, item, sheet);
  const costs = sheet?.costs ?? [];
  const holders: SkillTie['holders'] = [];
  for (const s of model.sheets) {
    const who = model.entries.get(s.entryId);
    if (s.systemId === system.id && s.itemIds.includes(item.id) && !s.offIds.includes(item.id) && who !== undefined) {
      holders.push({ entryId: who.id, name: who.name });
    }
  }
  return { abilityId: id, system, item, group: ability.group, groupName: ability.group, oneAtATime: system.groupList.find((g) => g.id === item.groupId)?.single === true, rank: system.rankName(item) || null, boosts, cost: costs.map((c) => c.label), cooldown: item.cooldown, holders };
}

export const skillTieOf = tieOf;

/** The entry tied to a skill, if any. */
export function entryForAbility(model: StoryModel, abilityId: string): Entry | null {
  for (const e of model.entries.values()) if (tiedAbilityId(e) === abilityId) return e;
  return null;
}

/** Items of On systems that no entry is tied to (system, group, item order); only groups whose World type is `typeKey` when given. */
export function untiedItems(model: StoryModel, typeKey?: string): AbilityRecord[] {
  const tied = new Set<string>();
  for (const e of model.entries.values()) {
    const id = tiedAbilityId(e);
    if (id !== null) tied.add(id);
  }
  const cats = [...model.categories.values()];
  const out: AbilityRecord[] = [];
  for (const system of model.systems.values()) {
    for (const g of system.groupList) {
      if (typeKey !== undefined && worldTypeOf(system, g, cats) !== typeKey) continue;
      for (const item of system.items) {
        const id = abilityId(system.id, item.id);
        const ability = model.abilities.get(id);
        if (item.groupId === g.id && ability !== undefined && !tied.has(id) && loggable(system, item)) out.push(ability);
      }
    }
  }
  return out;
}

/** Untied skills: the items of groups that belong to the Skills type. */
export const untiedSkills = (model: StoryModel): AbilityRecord[] => untiedItems(model, skillKindKey([...model.categories.values()]));

/** Whether an item can be logged in World from its system: any item of a system that is On. */
export const loggable = (system: SystemBlueprint, _item: SysItem): boolean => isSystemOn(system);

export type SkillSortItem = {
  entry: Entry;
  from: Category;
  to: Category;
  abilityId: string;
  ability: AbilityRecord;
  choices: [{ action: 'keep'; label: string }, { action: 'move'; label: string }];
};

/** Power entries named like a skill nobody is tied to, not yet decided (`skillSorted`): offered "Move to Skills and
 * tie". A separate decision from the merged-type sort, so a `typeSorted` Power is still offered. */
export function skillsToSort(model: StoryModel): SkillSortItem[] {
  const to = model.categories.get(skillKindKey([...model.categories.values()]));
  const from = model.categories.get('power');
  if (to === undefined || to.archived || from === undefined) return [];
  const skills = untiedSkills(model);
  const claimed = new Set<string>();
  const items: SkillSortItem[] = [];
  for (const entry of model.entries.values()) {
    if (entry.category !== 'power' || tiedAbilityId(entry) !== null || entry.raw['skillSorted'] === true) continue;
    const ability = skills.find((a) => !claimed.has(abilityId(a.system.id, a.item.id)) && same(a.item.name, entry.name));
    if (ability === undefined) continue;
    const id = abilityId(ability.system.id, ability.item.id);
    claimed.add(id);
    items.push({
      entry, from, to, abilityId: id, ability,
      choices: [{ action: 'keep', label: `Keep as ${from.singular}` }, { action: 'move', label: `Move to ${to.name} and tie` }],
    });
  }
  return items.sort((a, b) => localeCompare(a.entry.name, b.entry.name));
}
