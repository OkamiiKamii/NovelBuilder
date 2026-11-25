// A system's groups linked to World types: any item of any system can be logged in World, and any entry added to a group.

import { ChangeRefused } from '../../src/domain/codex/codexChanges';
import { StoryModel } from '../../src/domain/model/storyModel';
import { Category, resolveCategories } from '../../src/domain/records/category';
import { maps } from '../../src/domain/records/jsonRecord';
import { SystemBlueprint } from '../../src/domain/records/system';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import { systemOutline } from '../../src/domain/systems/screens/outline';
import { groupsForType, tiedAbilityId, untiedItems, worldTypeOf } from '../../src/domain/systems/skillTies';
import { SystemChanges } from '../../src/domain/systems/systemChanges';
import { allSystemPresets, levelingJobPreset } from '../../src/domain/systems/systemPresets';
import { readJson, samplePath } from '../fixtures';

let ids = 0;
const changes = () => new SystemChanges(NovelSnapshot.fromJson(readJson(samplePath)), { now: 1700000000000, createId: () => `wl${ids++}` });
const model = (c: SystemChanges) => StoryModel.fromSnapshot(c.snapshot);
const cat = (key: string, name: string, singular: string, extra = {}) => new Category({ key, name, singular, color: '#123456', builtin: false, order: 50, fields: [], ...extra });
const putCat = (c: SystemChanges, key: string, name: string, singular: string, extra = {}) =>
  c.put('loreSchemas', { id: `s-${key}`, projectId: c.projectId, key, name, singular, color: '#123456', builtin: false, order: 50, fields: [], ...extra });
const entryOf = (c: SystemChanges) => c.snapshot.rows('loreEntries').find((r) => r['category'] === 'character')!['id'] as string;
const groupOf = (sys: { groupList: { id: string; name: string }[] }, name: string) => sys.groupList.find((g) => g.name === name)!;

function game(c: SystemChanges) {
  const sys = c.createSystem(allSystemPresets[0].content);
  const classes = groupOf(sys, 'Classes');
  const warrior = sys.items.find((i) => i.groupId === classes.id)!;
  return { sys, classes, warrior, id: `${sys.id}/${warrior.id}` };
}

describe('worldTypeOf', () => {
  const sys = undefined;
  const group = (name: string, extra = {}) => ({ raw: { id: 'g', name, ...extra }, id: 'g', name, single: false }) as never;
  const kinds = [cat('job', 'Jobs', 'Job'), cat('title', 'Titles', 'Title'), cat('skill', 'Skills', 'Skill'), cat('old', 'Old', 'Old', { archived: true })];

  test('stored key wins when the type is there', () => {
    expect(worldTypeOf(sys as never, group('Anything', { worldType: 'title' }), kinds)).toBe('title');
  });
  test('by name, singular or plural, any case', () => {
    expect(worldTypeOf(sys as never, group('job'), kinds)).toBe('job');
    expect(worldTypeOf(sys as never, group(' JOBS '), kinds)).toBe('job');
    expect(worldTypeOf(sys as never, group('Title'), kinds)).toBe('title');
    expect(worldTypeOf(sys as never, group('Skills'), kinds)).toBe('skill');
    expect(worldTypeOf(sys as never, group('Classes'), [cat('c', 'Class', 'Class')])).toBe('c');
    expect(worldTypeOf(sys as never, group('Class'), [cat('c', 'Classes', 'Class')])).toBe('c');
  });
  test('a stored key that is missing or archived falls back to the name, else null', () => {
    expect(worldTypeOf(sys as never, group('Jobs', { worldType: 'gone' }), kinds)).toBe('job');
    expect(worldTypeOf(sys as never, group('Old', { worldType: 'old' }), kinds)).toBeNull();
    expect(worldTypeOf(sys as never, group('Stuff'), kinds)).toBeNull();
  });
});

describe('setGroupWorldType', () => {
  test('sets, clears, and is kept through updateSystem and a copy', () => {
    const c = changes();
    const { sys, classes } = game(c);
    c.setGroupWorldType(sys.id, classes.id, 'job');
    const stored = () => maps(c.snapshot.rows('systems').find((r) => r['id'] === sys.id)!['groups']).find((g) => g['id'] === classes.id)!;
    expect(stored()['worldType']).toBe('job');
    c.updateSystem(sys.id, () => ({ description: 'x' }));
    expect(stored()['worldType']).toBe('job');
    const copy = c.createSystem(c.snapshot.rows('systems').find((r) => r['id'] === sys.id)!);
    expect(maps(copy.raw['groups']).find((g) => g['name'] === 'Classes')!['worldType']).toBe('job');
    c.setGroupWorldType(sys.id, classes.id, null);
    expect('worldType' in stored()).toBe(false);
    expect(() => c.setGroupWorldType(sys.id, 'nope', 'job')).toThrow(ChangeRefused);
  });
});

describe('logInWorld across systems', () => {
  test('a job of a one-at-a-time group goes under a type named like its group', () => {
    const c = changes();
    putCat(c, 'custom-jobs', 'Classes', 'Class');
    const { sys, classes, id } = game(c);
    expect(classes.single).toBe(true);
    const made = c.logInWorld(id);
    expect(made.category).toBe('custom-jobs');
    expect(tiedAbilityId(made)).toBe(id);
    expect(c.logInWorld(id).id).toBe(made.id);
    expect(untiedItems(model(c)).some((a) => a.system.id === sys.id && a.item.id === id.split('/')[1])).toBe(false);
  });

  test('with typeKey, a group with no type is linked to it; with neither it is refused', () => {
    const c = changes();
    putCat(c, 'custom-odd', 'Oddities', 'Oddity');
    const { sys, classes, id } = game(c);
    // "Classes" is another word for the built-in Jobs; a name that matches no type has none.
    c.updateSystem(sys.id, (cur) => ({ groups: maps(cur.raw['groups']).map((g) => (g['id'] === classes.id ? { ...g, name: 'Mysteries' } : g)) }));
    expect(() => c.logInWorld(id)).toThrow('Choose a World type for Mysteries first.');
    expect(() => c.logInWorld(id, 'missing')).toThrow(ChangeRefused);
    expect(c.logInWorld(id, 'custom-odd').category).toBe('custom-odd');
    const g = model(c).systems.get(sys.id)!.groupList.find((x) => x.id === classes.id)!;
    expect(g.raw['worldType']).toBe('custom-odd');
    expect(groupsForType(model(c), 'custom-odd').map((x) => [x.system.id, x.group.id])).toEqual([[sys.id, classes.id]]);
  });

  test('typeKey does not override a group that already has a type; an Off system is refused', () => {
    const c = changes();
    putCat(c, 'custom-jobs', 'Classes', 'Class');
    putCat(c, 'custom-odd', 'Oddities', 'Oddity');
    const { sys, id } = game(c);
    expect(c.logInWorld(id, 'custom-odd').category).toBe('custom-jobs');
    c.setSystemOff(sys.id, true);
    expect(() => c.logInWorld(`${sys.id}/other`)).toThrow(ChangeRefused);
    expect(groupsForType(model(c), 'custom-jobs')).toEqual([]);
  });

  test('untiedItems filters by type', () => {
    const c = changes();
    putCat(c, 'custom-jobs', 'Classes', 'Class');
    const { sys } = game(c);
    const names = untiedItems(model(c), 'custom-jobs').map((a) => a.group);
    expect(names.length).toBeGreaterThan(0);
    expect(new Set(names)).toEqual(new Set(['Classes']));
    expect(untiedItems(model(c)).length).toBeGreaterThan(names.length);
    expect(sys.id).toBeDefined();
  });
});

describe('logInSystem into a chosen group', () => {
  test('into the game preset’s Classes and The Job’s Skills', () => {
    const c = changes();
    const { sys, classes } = game(c);
    const e = entryOf(c);
    const id = c.logInSystem(e, sys.id, classes.id);
    const item = c.systems().find((s) => s.id === sys.id)!.items.find((i) => `${sys.id}/${i.id}` === id)!;
    expect([item.groupId, item.name]).toEqual([classes.id, c.snapshot.rows('loreEntries').find((r) => r['id'] === e)!['name']]);
    expect(() => c.logInSystem(e, sys.id, classes.id)).toThrow(ChangeRefused);

    const job = c.createSystem(levelingJobPreset.content);
    const skills = groupOf(job, 'Skills');
    const other = c.snapshot.rows('loreEntries').filter((r) => r['category'] === 'character')[1]['id'] as string;
    expect(c.logInSystem(other, job.id, skills.id).startsWith(`${job.id}/`)).toBe(true);
  });

  test('refused for an Off system, an unknown system or group', () => {
    const c = changes();
    const { sys, classes } = game(c);
    const e = entryOf(c);
    expect(() => c.logInSystem(e, sys.id, 'nope')).toThrow(ChangeRefused);
    expect(() => c.logInSystem(e, 'nope', classes.id)).toThrow(ChangeRefused);
    c.setSystemOff(sys.id, true);
    expect(() => c.logInSystem(e, sys.id, classes.id)).toThrow(ChangeRefused);
  });
});

describe('outline', () => {
  test('group sections say their World type; rows say whether they are in World', () => {
    const c = changes();
    putCat(c, 'custom-jobs', 'Classes', 'Class');
    const { sys, classes, id } = game(c);
    c.logInWorld(id);
    const sections = systemOutline(model(c).systems.get(sys.id)!, model(c));
    const section = sections.find((s) => s.key === `group:${classes.id}`)!;
    expect([section.worldType, section.worldTypeName]).toEqual(['custom-jobs', 'Classes']);
    expect(section.rows.map((r) => r.inWorld)).toEqual(section.rows.map((r) => r.id === id.split('/')[1]));
    expect(section.rows.some((r) => r.inWorld)).toBe(true);
    const stats = sections.find((s) => s.key === 'stats')!;
    expect([stats.worldType, stats.worldTypeName]).toEqual([null, null]);
  });
});

describe('a group named by another word for a type', () => {
  test('"Classes" goes with the built-in Jobs, "Gods" with Deities', () => {
    const live = resolveCategories([]);
    const sys = new SystemBlueprint({ id: 's', name: 'Test', groups: [{ id: 'g', name: 'Classes' }, { id: 'h', name: 'Gods' }, { id: 'k', name: 'Job' }] });
    const [classes, gods, job] = sys.groupList;
    expect(worldTypeOf(sys, classes!, live)).toBe('job');
    expect(worldTypeOf(sys, gods!, live)).toBe('deity');
    expect(worldTypeOf(sys, job!, live)).toBe('job');
  });
});

test('a group named "Characters" is never filed as characters', () => {
  const live = resolveCategories([]);
  const sys = new SystemBlueprint({ id: 's', name: 'Test', groups: [{ id: 'g', name: 'Characters' }] });
  expect(worldTypeOf(sys, sys.groupList[0]!, live)).toBeNull();
});
