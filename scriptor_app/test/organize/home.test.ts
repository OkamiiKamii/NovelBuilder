import { editedLabel, organizeHome, recentRecords } from '../../src/domain/organize/home';
import { StoryModel } from '../../src/domain/model/storyModel';
import { NovelBuilder } from '../model/builder';

const NOW = new Date(2026, 10, 30, 15, 0).getTime();
const DAY = 86400000;
const model = (b: NovelBuilder) => StoryModel.fromSnapshot(b.build());
const home = (b: NovelBuilder, extra: object = {}) => organizeHome({ model: model(b), now: NOW, moduleNames: [], ...extra });
const person = (b: NovelBuilder, id: string, createdAt: number, updatedAt = createdAt) =>
  b.row('loreEntries', { id, category: 'character', name: id, fields: [], tags: [], createdAt, updatedAt });

describe('organizeHome', () => {
  it('says the empty words for a new novel', () => {
    expect(home(new NovelBuilder())).toEqual({
      characters: 'No one yet',
      world: 'Nothing yet',
      systems: 'No systems yet',
      plan: 'Nothing planned yet',
      visualize: '17 views',
      modules: 'None on',
      review: null,
    });
  });

  it('counts people, with new this week only when created times say so', () => {
    const b = new NovelBuilder();
    person(b, 'a', NOW - DAY);
    expect(home(b).characters).toBe('1 person · 1 new this week');
    person(b, 'b', NOW - 8 * DAY);
    person(b, 'c', NOW - 2 * DAY);
    expect(home(b).characters).toBe('3 people · 2 new this week');
    const old = new NovelBuilder();
    person(old, 'a', 0);
    person(old, 'b', 0);
    expect(home(old).characters).toBe('2 people');
  });

  it('counts world entries and the types that hold one, not characters', () => {
    const b = new NovelBuilder().entry('p', { category: 'character' }).entry('l1', { category: 'location' });
    expect(home(b).world).toBe('1 entry · 1 type');
    b.entry('l2', { category: 'location' }).entry('f1', { category: 'faction' });
    expect(home(b).world).toBe('3 entries · 2 types');
  });

  it('names the first system', () => {
    const b = new NovelBuilder().row('systems', { id: 's1', name: 'The Job System', createdAt: 1 });
    expect(home(b).systems).toBe('1 system · The Job System');
    b.row('systems', { id: 's2', name: 'Magic', createdAt: 2 });
    expect(home(b).systems).toBe('2 systems · The Job System');
  });

  it('counts events and threads, leaving out a zero', () => {
    const b = new NovelBuilder().row('timelineEvents', { id: 'e1', name: 'A' });
    expect(home(b).plan).toBe('1 event');
    b.row('plotThreads', { id: 't1', name: 'T' });
    expect(home(b).plan).toBe('1 event · 1 thread');
    expect(home(new NovelBuilder().row('plotThreads', { id: 't1', name: 'T' })).plan).toBe('1 thread');
    b.row('timelineEvents', { id: 'e2', name: 'B' });
    expect(home(b).plan).toBe('2 events · 1 thread');
  });

  it('keeps a slot for views with something to draw', () => {
    expect(home(new NovelBuilder(), { viewsWithContent: 9 }).visualize).toBe('17 views · 9 with something to draw');
  });

  it('words the modules and the review', () => {
    const b = new NovelBuilder();
    expect(home(b, { moduleNames: ['Fantasy'] }).modules).toBe('Fantasy on');
    expect(home(b, { moduleNames: ['Fantasy', 'Mystery'] }).modules).toBe('2 on');
    expect(home(b, { openWarnings: 0 }).review).toBe('In good order');
    expect(home(b, { openWarnings: 1 }).review).toBe('1 thing to look at');
    expect(home(b, { openWarnings: 2 }).review).toBe('2 things to look at');
    expect(home(b, { openWarnings: null }).review).toBeNull();
  });
});

describe('recentRecords', () => {
  const b = new NovelBuilder();
  person(b, 'maren', 1, 1000);
  b.row('loreEntries', { id: 'guild', category: 'faction', name: 'The Lantern Guild', fields: [], tags: [], createdAt: 1, updatedAt: 3000 });
  b.row('timelineEvents', { id: 'ev', name: 'The Ferry Crossing', updatedAt: 2000 });
  b.row('timelineEvents', { id: 'old', name: 'No time' });
  person(b, 'zed', 1, 500);

  it('lists the newest first with kind and where to open', () => {
    const got = recentRecords(model(b));
    expect(got.map((r) => [r.id, r.name, r.target])).toEqual([
      ['guild', 'The Lantern Guild', '/organize/world/entry/guild'],
      ['ev', 'The Ferry Crossing', '/plan/event/ev'],
      ['maren', 'maren', '/organize/character/maren'],
    ]);
    expect(got[0].kind).toBe('Faction');
    expect(got[1].kind).toBe('Event');
    expect(got[2].kind).toBe('Character');
  });

  it('respects the limit and skips records with no updated time', () => {
    expect(recentRecords(model(b), 1)).toHaveLength(1);
    expect(recentRecords(model(b), 10).map((r) => r.id)).not.toContain('old');
    expect(recentRecords(model(new NovelBuilder()))).toEqual([]);
  });
});

describe('editedLabel', () => {
  it('reads in plain words', () => {
    expect(editedLabel(NOW - 20000, NOW)).toBe('edited just now');
    expect(editedLabel(NOW - 5 * 60000, NOW)).toBe('edited 5 min ago');
    expect(editedLabel(NOW - 2 * 3600000, NOW)).toBe('edited 2 h ago');
    expect(editedLabel(new Date(2026, 10, 29, 9, 0).getTime(), NOW)).toBe('edited yesterday');
    expect(editedLabel(new Date(2026, 10, 26, 9, 0).getTime(), NOW)).toBe('edited 4 days ago');
    expect(editedLabel(new Date(2026, 2, 12, 9, 0).getTime(), NOW)).toBe('edited 12 Mar');
    expect(editedLabel(new Date(2025, 2, 12, 9, 0).getTime(), NOW)).toBe('edited 12 Mar 2025');
  });
});
