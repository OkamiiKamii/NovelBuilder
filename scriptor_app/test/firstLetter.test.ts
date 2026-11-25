import { StoryNode } from '../src/domain/records/storyNode';
import { StoryOrder, isFirstChapter } from '../src/domain/model/storyOrder';
import {
  defaultWritingPrefs,
  firstLetterChoices,
  readWritingPrefs,
  showsFirstLetter,
  writingPrefsToJson,
} from '../src/domain/writingPrefs';

const node = (id: string, kind: string, order: number, parentId: string | null = null) =>
  new StoryNode({ id, title: id, kind, order, parentId });
const first = (nodes: StoryNode[]) => nodes.filter((n) => isFirstChapter(StoryOrder.of(nodes), n.id)).map((n) => n.id);

describe('first letter setting', () => {
  test('defaults to first chapter only on both devices', () => {
    expect(defaultWritingPrefs('phone').firstLetter).toBe('first');
    expect(defaultWritingPrefs('tablet').firstLetter).toBe('first');
    expect(firstLetterChoices.map((c) => c.value)).toEqual(['first', 'every', 'never']);
  });

  test('round trip, and unknown or missing falls back to first', () => {
    for (const v of ['first', 'every', 'never'] as const) {
      const p = { ...defaultWritingPrefs('phone'), firstLetter: v };
      expect(writingPrefsToJson(p)['firstLetter']).toBe(v);
      expect(readWritingPrefs(writingPrefsToJson(p), 'phone').firstLetter).toBe(v);
    }
    expect(readWritingPrefs({ firstLetter: 'sometimes' }, 'phone').firstLetter).toBe('first');
    expect(readWritingPrefs({ firstLetter: 3 }, 'tablet').firstLetter).toBe('first');
    expect(readWritingPrefs({ bookSetting: false }, 'phone').firstLetter).toBe('first');
    expect(readWritingPrefs(null, 'phone').firstLetter).toBe('first');
  });

  test('showsFirstLetter table', () => {
    expect([true, false].map((f) => showsFirstLetter('first', f))).toEqual([true, false]);
    expect([true, false].map((f) => showsFirstLetter('every', f))).toEqual([true, true]);
    expect([true, false].map((f) => showsFirstLetter('never', f))).toEqual([false, false]);
  });
});

describe('isFirstChapter', () => {
  test('plain novel: only the first chapter', () => {
    expect(first([node('a', 'chapter', 0), node('b', 'chapter', 1)])).toEqual(['a']);
  });

  test('parts: first chapter of the whole book, not of each part', () => {
    const nodes = [node('p1', 'volume', 0), node('c1', 'chapter', 0, 'p1'), node('p2', 'volume', 1), node('c2', 'chapter', 0, 'p2')];
    expect(first(nodes)).toEqual(['c1']);
  });

  test('reordered chapters follow reading order', () => {
    expect(first([node('a', 'chapter', 5), node('b', 'chapter', 1)])).toEqual(['b']);
  });

  test('scenes, parts, unknown ids and empty books are never it', () => {
    const nodes = [node('p', 'volume', 0), node('c', 'chapter', 0, 'p'), node('s', 'scene', 0, 'c')];
    expect(first(nodes)).toEqual(['c']);
    expect(isFirstChapter(StoryOrder.of(nodes), 'nope')).toBe(false);
    expect(isFirstChapter(StoryOrder.of([]), 'c')).toBe(false);
  });
});
