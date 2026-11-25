// The one-page outline of a system: short sections of one-line rows in plain words, the same for any preset or custom
// system. Pure: it reads the blueprint and the story and returns text; the screen draws it and opens an editor per row.

import { newId } from '../../ids';
import { abilityId } from '../../model/entityRef';
import { maps } from '../../records/jsonRecord';
import { type SysGroup, type SysItem, type SystemBlueprint } from '../../records/system';
import { type StoryModel } from '../../model/storyModel';
import { dartToLowerCase } from '../../text/dartString';
import { type SheetItem, SheetProfile, computeSheet, groupNamed } from '../compute';
import { boostLines, tiedAbilityId, worldTypeOf } from '../skillTies';
import { type SystemChanges } from '../systemChanges';
import { formatBase } from './parts';
import { editItem } from './systemsPage';

export type OutlineRow = {
  id: string;
  kind: 'variable' | 'track' | 'rank' | 'item' | 'table' | 'sheet';
  /** The item's name. */
  title: string;
  /** The short text on the right. */
  value: string;
  /** A quiet second line. */
  detail: string | null;
  /** A quiet, plain-words problem. */
  warning: string | null;
  /** The item has a World entry tied to it. */
  inWorld?: boolean;
};

export type OutlineSection = {
  key: string;
  title: string;
  /** The one plain line shown when the section is empty (or, for Ranks, when none has a power number). */
  hint: string;
  /** Whether the screen shows the hint: no rows (Ranks: no ranks, or none with a power number). */
  showHint: boolean;
  addLabel: string;
  rows: OutlineRow[];
  /** A group held one at a time (a class, a job). */
  oneAtATime: boolean;
  /** Ranks only: "F ×1.5 · E ×2 · …". */
  strip: string | null;
  /** The World type this group is linked to (key and name), when it is one. */
  worldType: string | null;
  worldTypeName: string | null;
};

/** What the "Add" sheet of Stats and Health & energy offers. */
export const addKinds: readonly { kind: 'number' | 'resource' | 'derived' | 'choice'; title: string; example: string }[] = [
  { kind: 'number', title: 'A stat', example: 'Strength, Speed…' },
  { kind: 'resource', title: 'A pool that goes up and down', example: 'Health, Mana…' },
  { kind: 'derived', title: 'Worked out from others', example: 'Damage = Strength × 2' },
  { kind: 'choice', title: 'A choice', example: 'Element: Fire, Water…' },
];

export { boostLines };

/** "Boost a stat by its rank" in one tap: a by-rank multiplier on `variableKey`, ready to edit. */
export const addRankBoost = (systemId: string, itemId: string, variableKey: string, createId: () => string = newId) => (c: SystemChanges) =>
  editItem(systemId, itemId, (i) => ({ modifiers: [...maps(i['modifiers']), { id: createId(), target: variableKey, op: 'multiply', value: '', byRank: true }] }))(c);

/** A formula for a reader: "vitality * 10" becomes "Vitality × 10". Names are matched as formulas match them (name or key,
 * any case, whole words); anything not recognised stays as written. */
export function formulaInWords(system: SystemBlueprint, formula: string): string {
  const shown = new Map<string, string>();
  // Compute's order: tracks, then variable keys, then names; an earlier mapping is never overwritten.
  const add = (k: string, name: string) => { if (!shown.has(k)) shown.set(k, name); };
  const things = [...system.tracks, ...system.variables];
  for (const x of things) add(dartToLowerCase(x.key), x.name);
  for (const x of things) add(dartToLowerCase(x.name), x.name);
  const names = [...shown.keys()].filter((k) => k.length > 0).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // A name with spaces is written [like this] in a formula.
  const plain = formula.replace(/\[([^\]]+)\]/g, (m, n: string) => (shown.has(dartToLowerCase(n.trim())) ? n : m));
  const symbols: Record<string, string> = { '>=': '≥', '<=': '≤', '!=': '≠', '*': '×', '/': '÷' };
  // The leading group stands in for a look-behind, so a name is never cut out of a longer word.
  const named = names.length === 0 ? plain : plain.replace(new RegExp(`(^|[^\\p{L}\\p{N}_])(${names.join('|')})(?![\\p{L}\\p{N}_])`, 'giu'), (_, before: string, name: string) => before + (shown.get(dartToLowerCase(name)) ?? name));
  return named.replace(/\s*(>=|<=|!=|\*|\/)\s*/g, (_, op: string) => ` ${symbols[op]} `).replace(/\s+/g, ' ').trim();
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const withUnit = (text: string, unit: string) => (unit.length > 0 ? `${text} ${unit}` : text);
const rankPower = (p: number | null) => (p === null ? null : `×${formatBase(p)}`);

function itemRow(system: SystemBlueprint, item: SysItem, single: boolean, sheet: SheetItem | undefined, inWorld: boolean): OutlineRow {
  const costs = sheet?.costs.map((c) => c.label) ?? [];
  const parts = [...boostLines(system, item, sheet), ...(costs.length > 0 ? [`Costs ${costs.join(', ')}`] : []), ...(item.cooldown.length > 0 ? [`Cooldown ${item.cooldown}`] : [])];
  const byRank = item.modifiers.some((m) => m.byRank);
  let warning: string | null = null;
  if (byRank && system.rankPower(item) === null) warning = item.rankId === null || system.rankName(item).length === 0 ? 'Give it a rank' : `Rank ${system.rankName(item)} has no power number`;
  else if (item.modifiers.length === 0 && item.costs.length === 0 && !single) warning = 'Boosts nothing yet';
  return { id: item.id, kind: 'item', title: item.name, value: system.rankName(item), detail: parts.length > 0 ? parts.join(' · ') : null, warning, inWorld };
}

/** The sections of a system's page, in order, each present even when empty. */
export function systemOutline(system: SystemBlueprint, model: StoryModel): OutlineSection[] {
  const section = (key: string, title: string, hint: string, addLabel: string, rows: OutlineRow[], extra: Partial<OutlineSection> = {}): OutlineSection => ({
    key, title, hint, showHint: rows.length === 0, addLabel, rows, oneAtATime: false, strip: null, worldType: null, worldTypeName: null, ...extra,
  });
  const blank = computeSheet(system);
  // One pass for every item's effects and costs, as if all were held. shortcut: a boost whose value reads what is held ("Class: Mage") sees every item held; per-item sheets cost 400 x O(items).
  const sheets = new Map(computeSheet(system, new SheetProfile({ itemIds: system.items.map((i) => i.id) })).items.map((s) => [s.item.id, s]));
  const worked = new Map(blank.rows.map((r) => [r.variable.id, r]));
  const variables = system.variables;

  const variableRow = (v: SystemBlueprint['variables'][number]): OutlineRow => {
    const base = { id: v.id, kind: 'variable' as const, title: v.name, inWorld: false };
    if (v.kind === 'choice') return { ...base, value: v.options[0] ?? '', detail: v.options.length > 0 ? `One of: ${v.options.join(', ')}` : null, warning: null };
    if (v.kind === 'derived') {
      const row = worked.get(v.id);
      return { ...base, value: row === undefined || row.error !== null ? '—' : row.display, detail: `Worked out: ${formulaInWords(system, v.formula)}`, warning: row?.error ?? null };
    }
    return { ...base, value: withUnit(formatBase(v.base), v.unit), detail: null, warning: null };
  };
  // A worked-out value in a pool unit (HP, MP: capitals) that is not a pool's "Max …"/"Most …" is a pool itself (Health =
  // vitality * 10 HP). shortcut: units like "per minute" or "slots" are not pools, so only capital abbreviations count.
  const derivedPool = (v: SystemBlueprint['variables'][number]) => v.kind === 'derived' && /^\p{Lu}{2,}$/u.test(v.unit) && !/^(max|most)\s/i.test(v.name);

  const stats = variables.filter((v) => v.kind !== 'resource' && !derivedPool(v)).map(variableRow);

  // Mirrors the status window: a pool's most is the "Max <name>" that is worked out.
  const pools = variables
    .filter((v) => v.kind === 'resource' || derivedPool(v))
    .map((v): OutlineRow => {
      if (v.kind === 'derived') return variableRow(v);
      const most = variables.find((m) => m.kind === 'derived' && dartToLowerCase(m.name) === dartToLowerCase(`max ${v.name}`));
      const shown = most === undefined ? undefined : worked.get(most.id);
      return {
        id: v.id, kind: 'variable', title: v.name, inWorld: false, value: withUnit(formatBase(v.base), v.unit),
        detail: shown === undefined || shown.error !== null ? null : `Most: ${shown.display}`, warning: null,
      };
    });

  const levels = system.tracks.map((t): OutlineRow => {
    const base = { id: t.id, kind: 'track' as const, title: t.name, warning: null, inWorld: false };
    if (t.kind === 'stages') {
      const names = t.stages.map((s) => s.name);
      return { ...base, value: count(names.length, 'stage', 'stages'), detail: names.length > 0 ? `${names.slice(0, 4).join(' → ')}${names.length > 4 ? ' → …' : ''}` : null };
    }
    return { ...base, value: t.cap > 0 ? `1 → ${t.cap}` : 'No top level', detail: t.curve.length > 0 ? `Next level costs: ${withUnit(formulaInWords(system, t.curve), t.curveUnit)}` : null };
  });

  const ranked = system.rankList;
  const anyPower = ranked.some((r) => r.power !== null);

  // Ties read once for the whole outline, not per row.
  const tiedIds = new Set([...model.entries.values()].map(tiedAbilityId).filter((x) => x !== null));
  const cats = [...model.categories.values()];
  const typeOf = (g: SysGroup) => worldTypeOf(system, g, cats);
  const nameOf = (key: string | null) => (key === null ? null : model.categories.get(key)?.name ?? null);
  const groups = system.groupList.map((g) =>
    section(`group:${g.id}`, g.name, `Nothing in ${g.name} yet.`, `Add to ${g.name}`, system.items.filter((i) => i.groupId === g.id).map((i) => itemRow(system, i, g.single, sheets.get(i.id), tiedIds.has(abilityId(system.id, i.id)))), { oneAtATime: g.single, worldType: typeOf(g), worldTypeName: nameOf(typeOf(g)) }),
  );
  const loose = system.items.filter((i) => !system.groupList.some((g) => g.id === i.groupId));

  const skillGroups = new Set(system.groupList.filter((g) => groupNamed(g, 'skill')).map((g) => g.id));
  const characters = model.sheets
    .filter((s) => s.systemId === system.id && model.entries.has(s.entryId))
    .map((s): OutlineRow => {
      const held = s.itemIds.filter((id) => !s.offIds.includes(id));
      const mine = system.items.filter((i) => held.includes(i.id));
      const level = computeSheet(system, SheetProfile.of(s)).tracks.find((t) => t.track.kind === 'levels')?.level;
      const skills = mine.filter((i) => skillGroups.has(i.groupId)).length;
      return {
        id: s.id, kind: 'sheet', inWorld: false, title: model.entries.get(s.entryId)!.name, value: level == null ? '' : `Level ${level}`,
        detail: skillGroups.size > 0 ? count(skills, 'skill', 'skills') : `${count(mine.length, 'thing', 'things')} held`, warning: null,
      };
    });

  return [
    section('stats', 'Stats', 'Stats are the numbers about a character, like Strength or Speed.', 'Add a stat', stats),
    section('pools', 'Health & energy', 'Pools go up and down, like Health or Mana.', 'Add a pool', pools),
    section('levels', 'Levels', 'Levels show how a character grows: a level number, or named stages like realms.', 'Add a level track', levels),
    section(
      'ranks', 'Ranks',
      ranked.length > 0 && !anyPower
        ? 'No power numbers yet. Add one to let a skill multiply a stat.'
        : 'Ranks set how strong a skill is. Give a rank a power number and a skill can multiply a stat by it.',
      'Add a rank', [], // the strip is the one place ranks show; tapping it opens them all
      { showHint: !anyPower, strip: ranked.length > 0 ? ranked.map((r) => [r.name, rankPower(r.power)].filter((x) => x !== null).join(' ')).join(' · ') : null },
    ),
    ...groups,
    ...(loose.length > 0 ? [section('group:other', 'Other', 'Things that belong to no group.', 'Add an item', loose.map((i) => itemRow(system, i, false, sheets.get(i.id), tiedIds.has(abilityId(system.id, i.id)))))] : []),
    section('tables', 'Tables', 'A table is a grid, like which element beats which.', 'Add a table',
      system.matrices.map((m): OutlineRow => ({ id: m.id, kind: 'table', title: m.name, inWorld: false, value: `${m.rows.length} × ${m.columns.length}`, detail: null, warning: null }))),
    section('characters', 'Characters', 'No characters on this system yet. Add one to see their level and skills.', 'Add a character', characters),
  ];
}
