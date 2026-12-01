import { drawableViews } from '../../src/domain/visualize/drawable';
import { isBuilt, visualViews } from '../../src/domain/visualize/views';
import { StoryModel } from '../../src/domain/model/storyModel';
import { NovelBuilder } from '../model/builder';

const drawable = (b: NovelBuilder) => drawableViews(StoryModel.fromSnapshot(b.build()));
const person = (b: NovelBuilder, id: string) => b.entry(id, { category: 'character', name: id });

describe('drawableViews', () => {
  it('is empty for an empty novel', () => {
    expect(drawable(new NovelBuilder()).size).toBe(0);
  });

  it('only names built views', () => {
    const b = person(new NovelBuilder(), 'a').thread('t').journey('j').event('e', {});
    const keys = visualViews.filter(isBuilt).map((v) => v.key);
    for (const k of drawable(b)) expect(keys).toContain(k);
  });

  it('plan views: events, threads, chapters', () => {
    expect([...drawable(new NovelBuilder().event('e', {}))]).toEqual(expect.arrayContaining(['timeline']));
    expect(drawable(new NovelBuilder().thread('t')).has('plot')).toBe(true);
    const s = drawable(new NovelBuilder().node('c1', { kind: 'chapter' }));
    expect(s.has('structure')).toBe(true);
    expect(s.has('appearances')).toBe(false);
  });

  it('people views: characters, relationships, appearances', () => {
    const b = person(person(new NovelBuilder(), 'a'), 'b');
    let d = drawable(b);
    expect(d.has('history')).toBe(true);
    expect(d.has('knowledge')).toBe(true);
    expect(d.has('relationships')).toBe(true);
    b.relation('r', 'a', 'b', [{ id: 's', category: 'friend', label: 'friends' }]);
    d = drawable(b);
    expect(d.has('relationships')).toBe(true);
    expect(drawable(b.node('c1', { kind: 'chapter' })).has('appearances')).toBe(true);
  });

  it('world views: places, journeys, factions, ownership, kinds', () => {
    expect(drawable(new NovelBuilder().entry('p', { category: 'location' })).has('places')).toBe(true);
    expect(drawable(new NovelBuilder().journey('j')).has('journeys')).toBe(true);
    expect(drawable(new NovelBuilder().entry('f', { category: 'faction' })).has('factions')).toBe(true);
    expect(drawable(new NovelBuilder().entry('i', { category: 'item' })).has('ownership')).toBe(true);
    const k = drawable(new NovelBuilder().entry('f', { category: 'faction' }));
    expect(k.has('kinds')).toBe(true);
    expect(k.has('graph')).toBe(true);
    expect(drawable(new NovelBuilder().entry('a', { category: 'character' })).has('factions')).toBe(false);
  });

  it('systems views: progression and abilities', () => {
    const b = person(new NovelBuilder(), 'a').row('progressChanges', { id: 'pc', entryId: 'a', categoryId: 'c', action: 'gain' });
    expect(drawable(b).has('progression')).toBe(true);
    expect(drawable(person(new NovelBuilder(), 'a')).has('progression')).toBe(false);
    expect(drawable(person(new NovelBuilder(), 'a')).has('abilities')).toBe(false);
  });
});

describe('drawableViews, the cheap rules', () => {
  it('charts need chapters, characters or events', () => {
    expect(drawable(new NovelBuilder()).has('charts')).toBe(false);
    expect(drawable(new NovelBuilder().event('e', {})).has('charts')).toBe(true);
    expect(drawable(person(new NovelBuilder(), 'a')).has('charts')).toBe(true);
    expect(drawable(new NovelBuilder().node('c1', { kind: 'chapter' })).has('charts')).toBe(true);
  });

  it('order needs an event told in a chapter or placed in story order', () => {
    expect(drawable(new NovelBuilder().entry('p', { category: 'location' })).has('order')).toBe(false);
    expect(drawable(new NovelBuilder().event('e', {})).has('order')).toBe(true);
  });

  it('kinds: a characters-only novel has none; a record of a kind has', () => {
    expect(drawable(person(new NovelBuilder(), 'a')).has('kinds')).toBe(false);
    expect(drawable(new NovelBuilder().entry('p', { category: 'location' })).has('kinds')).toBe(true);
  });

  it('graph and places by plain counts', () => {
    expect(drawable(new NovelBuilder().thread('t')).has('graph')).toBe(true);
    expect(drawable(person(new NovelBuilder(), 'a')).has('places')).toBe(false);
    expect(drawable(new NovelBuilder().entry('p', { category: 'location' })).has('places')).toBe(true);
  });

  it('relationships: any character, even with no tie yet', () => {
    expect(drawable(person(new NovelBuilder(), 'a')).has('relationships')).toBe(true);
  });

  it('progression counts the snapshot rows when given', () => {
    const m = StoryModel.fromSnapshot(person(new NovelBuilder(), 'a').build());
    expect(drawableViews(m).has('progression')).toBe(false);
    expect(drawableViews(m, [{ entryId: 'a' }]).has('progression')).toBe(true);
  });
});
