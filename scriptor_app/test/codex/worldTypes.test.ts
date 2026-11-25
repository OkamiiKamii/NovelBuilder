// The eight newer built-in types, the type picker's lines and filters, "Add a detail", and realms as places.

import { CodexChanges } from '../../src/domain/codex/codexChanges';
import { addDetail, detailKinds } from '../../src/domain/codex/screens/entryPage';
import { filterChips, typeChoices, typeExample, typeExamples, worldShelves } from '../../src/domain/codex/screens/world';
import { isPlace } from '../../src/domain/places/explore';
import {
  Category,
  builtinCategoryKeys,
  fieldKindWords,
  fieldTypes,
  isPlaceKind,
  resolveCategories,
  standIn,
} from '../../src/domain/records/category';
import { Entry, viewFields } from '../../src/domain/records/entry';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import type { CastData } from '../../src/domain/characters/castData';

const newer = ['job', 'talent', 'realm', 'title', 'creature', 'deity', 'culture', 'language'];
const own = (key: string, name: string, singular: string, order = 20) =>
  new Category({ key, name, singular, color: '#111111', builtin: false, order, fields: [] });

describe('the eight newer built-in types', () => {
  test('resolve with their names, unique orders and colours, beside their neighbours', () => {
    const all = resolveCategories([]);
    expect(all).toHaveLength(builtinCategoryKeys.length);
    expect(new Set(all.map((c) => c.order)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.color)).size).toBe(all.length);
    const keys = all.map((c) => c.key);
    expect(keys.indexOf('realm')).toBe(keys.indexOf('location') + 1);
    expect(keys.slice(keys.indexOf('species'), keys.indexOf('item'))).toEqual(['species', 'culture', 'language', 'creature', 'deity']);
    expect(keys.slice(keys.indexOf('skill'), keys.indexOf('rule'))).toEqual(['skill', 'talent', 'job', 'title']);
    expect(newer.map((k) => Category.builtin(k).name)).toEqual([
      'Jobs', 'Talents', 'Realms', 'Titles', 'Creatures', 'Deities', 'Cultures', 'Languages',
    ]);
  });

  test('suggested fields have fixed ids and the asked types', () => {
    const f = (k: string) => Category.builtin(k).fields.map((x) => [x.id, x.name, x.type, x.target]);
    expect(f('realm')[1]).toEqual(['builtin-realm-1', 'Who rules it', 'reference', 'faction']);
    expect(Category.builtin('creature').fields[1].options).toEqual(['Harmless', 'Wary', 'Dangerous', 'Deadly']);
    expect(f('title')[2]).toEqual(['builtin-title-2', 'Held by', 'references', 'character']);
    expect(f('culture')[3]).toEqual(['builtin-culture-3', 'Language', 'reference', 'language']);
    expect(Category.builtin('job').fields.map((x) => x.type)).toEqual(['longtext', 'longtext', 'longtext', 'tags']);
    for (const k of newer) expect(Category.builtin(k).fields.length).toBeGreaterThanOrEqual(3);
  });

  test('a category of the same name, singular or alias stands in, and a used one still shows', () => {
    expect(resolveCategories([own('m1', 'Creatures', 'Creature')]).some((c) => c.key === 'creature')).toBe(false);
    expect(resolveCategories([own('m2', 'Beings of Realm', 'Realm')]).some((c) => c.key === 'realm')).toBe(false);
    expect(resolveCategories([own('m1', 'Creatures', 'Creature')], ['creature']).some((c) => c.key === 'creature')).toBe(true);
    expect(standIn('job', [own('x', 'Classes', 'Class')])?.key).toBe('x');
    expect(standIn('job', [own('x', 'Adventurer classes', 'Class')])?.key).toBe('x');
    expect(standIn('deity', [own('x', 'Gods', 'God')])?.key).toBe('x');
    expect(standIn('deity', [own('x', 'Pantheon', 'Deity')])?.key).toBe('x');
    expect(standIn('talent', [own('x', 'Gods', 'God')])).toBeNull();
    expect(standIn('location', [own('x', 'Locations', 'Location')])).toBeNull();
  });
});

describe('type examples and the picker', () => {
  test('every built-in but characters has a plain line', () => {
    for (const k of builtinCategoryKeys.filter((k) => k !== 'character')) expect(typeExamples[k]).toBeTruthy();
    expect(typeExample(own('x', 'Ships', 'Ship'))).toBe('Ship');
    expect(typeExample(Category.builtin('talent'))).toBe('A gift someone is born with');
  });

  const cats = [...resolveCategories([]), own('x', 'Ships', 'Ship'), new Category({ ...own('y', 'Old', 'Old').raw, archived: true })];
  const counts = new Map([['location', 2], ['x', 1], ['character', 5]]);

  test('used and more: no characters, archived or repeats; a query filters both', () => {
    const { used, more } = typeChoices([...cats, cats[1]], counts);
    expect(used.map((c) => c.key)).toEqual(['location', 'x']);
    expect(more.some((c) => c.key === 'character' || c.key === 'y' || c.key === 'location')).toBe(false);
    expect(more.map((c) => c.key)).toContain('talent');
    expect(new Set([...used, ...more].map((c) => c.key)).size).toBe(used.length + more.length);
    const q = typeChoices(cats, counts, ' GIFT ');
    expect(q.used).toEqual([]);
    expect(q.more.map((c) => c.key)).toEqual(['talent']);
    expect(typeChoices(cats, counts, 'ship').used.map((c) => c.key)).toEqual(['x']);
    expect(typeChoices(cats, counts, 'zzzz')).toEqual({ used: [], more: [] });
  });

  test('filter chips: All, then only types with entries, in type order', () => {
    const entry = (id: string, category: string) => new Entry({ id, category, name: id, fields: [] });
    const cast = {
      model: { categories: new Map(cats.map((c) => [c.key, c])) },
      entries: [entry('a', 'location'), entry('b', 'x'), entry('c', 'location'), entry('d', 'character')],
    } as unknown as CastData;
    const chips = filterChips(worldShelves(cast));
    expect(chips.map((c) => [c.key, c.label, c.count])).toEqual([[null, 'All', 3], ['location', 'Locations', 2], ['x', 'Ships', 1]]);
    expect(chips[0].color).toBeNull();
    expect(chips[1].color).toBe('#3f7d4e');
    expect(filterChips(worldShelves({ ...cast, entries: [] } as CastData)).map((c) => c.key)).toEqual([null]);
  });
});

describe('add a detail', () => {
  const book = () => {
    let n = 0;
    let snapshot = new NovelSnapshot({
      project: { id: 'novel', title: 'W' },
      collections: { loreEntries: [{ id: 'e1', projectId: 'novel', category: 'realm', name: 'Vell', fields: [], createdAt: 1, updatedAt: 1 }] },
    });
    return {
      act: (f: (c: CodexChanges) => void) => {
        const c = new CodexChanges(snapshot, { now: 2000, createId: () => `id${++n}` });
        f(c);
        snapshot = c.snapshot;
      },
      own: () => {
        const c = new CodexChanges(snapshot, { now: 2000, createId: () => 'z' });
        return viewFields(c.owned('e1'), c.category('realm')).own.map((f) => [f.raw['key'], f.type]);
      },
    };
  };

  test('each kind is stored as its field type, after the details already there', () => {
    const b = book();
    for (const k of detailKinds) b.act(addDetail('e1', `  ${k.id} `, k.id));
    expect(b.own()).toEqual(detailKinds.map((k) => [k.id, k.type]));
    expect(detailKinds.map((k) => k.type)).toEqual(['text', 'longtext', 'number', 'tags', 'toggle', 'reference', 'select']);
  });

  test('a blank name or unknown kind changes nothing; a given id is used', () => {
    const b = book();
    b.act(addDetail('e1', '   ', 'words'));
    b.act(addDetail('e1', 'Age', 'nope'));
    expect(b.own()).toEqual([]);
    b.act(addDetail('e1', 'Age', 'number', () => 'mine'));
    expect(b.own()).toEqual([['Age', 'number']]);
  });

  test('plain words for every field type', () => {
    expect(fieldTypes.every((t) => fieldKindWords[t].length > 0)).toBe(true);
    expect([fieldKindWords.multiselect, fieldKindWords.date, fieldKindWords.references, fieldKindWords.select]).toEqual([
      'Several choices', 'A date', 'Links to several entries', 'One choice',
    ]);
  });
});

describe('realms are places', () => {
  test('isPlaceKind and the places code accept a realm', () => {
    expect(['location', 'realm'].every(isPlaceKind)).toBe(true);
    expect(['character', 'faction', 'species', ''].some(isPlaceKind)).toBe(false);
    const e = (category: string) => new Entry({ id: 'p', category, name: 'P', fields: [] });
    expect(isPlace(e('realm'))).toBe(true);
    expect(isPlace(e('location'))).toBe(true);
    expect(isPlace(e('item'))).toBe(false);
    expect(isPlace(null)).toBe(false);
  });
});

describe('review fixes', () => {
  test('a realm is an island on the World chart, never also adrift', () => {
    const { NovelSnapshot: Snap } = jest.requireActual('../../src/domain/snapshot/novelSnapshot');
    const { StoryModel } = jest.requireActual('../../src/domain/model/storyModel');
    const { worldChartOf } = jest.requireActual('../../src/domain/codex/screens/worldChart');
    const { readJson, samplePath } = jest.requireActual('../fixtures');
    let n = 0;
    const c = new CodexChanges(Snap.fromJson(readJson(samplePath)), { now: 1, createId: () => `rf${n++}` });
    const realm = c.createEntry('realm', 'Vell Beyond');
    const chart = worldChartOf(StoryModel.fromSnapshot(c.snapshot), new Map());
    const islands = (ps: { entry: { id: string }; children: unknown[] }[]): string[] => ps.flatMap((p) => [p.entry.id, ...islands(p.children as never)]);
    expect(islands(chart.islands as never)).toContain(realm.id);
    expect(chart.adrift.map((e: { id: string }) => e.id)).not.toContain(realm.id);
  });
});
