// The reader's drop cap follows the writer's "first letter" setting: by default only the book's first chapter opens
// with one; parts and front matter never count as that chapter.

import { join } from 'node:path';

import { bookSourceFromSnapshot, buildBook } from '../../src/domain/reader/book';
import { readerPrefsFromJson } from '../../src/domain/reader/readerPrefs';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import type { FirstLetter } from '../../src/domain/writingPrefs';
import { bookSections } from '../../src/reader/bookHtml';
import { flutterFixturesDir, readJson } from '../fixtures';

const book = buildBook(
  bookSourceFromSnapshot(NovelSnapshot.fromJson(readJson(join(flutterFixturesDir, 'book.novel.json')))),
  'print',
);
const prefs = readerPrefsFromJson({});
const chapters = book.sections.flatMap((s, i) => (s.kind === 'chapter' ? [i] : []));

/** For each chapter in reading order, whether it opens with a drop cap. */
function opens(mode: 'paged' | 'serial', rule?: FirstLetter): boolean[] {
  const html = bookSections(book, prefs, mode, rule);
  return chapters.map((i) => html[i]!.html.includes('class="opens"'));
}

test('the fixture has front matter before its first chapter and more than one chapter', () => {
  expect(chapters.length).toBeGreaterThan(1);
  expect(chapters[0]).toBeGreaterThan(0);
});

test.each(['paged', 'serial'] as const)('%s: only the first chapter opens by default', (mode) => {
  expect(opens(mode)).toEqual(chapters.map((_, n) => n === 0));
  expect(opens(mode, 'first')).toEqual(opens(mode));
});

test('every and never', () => {
  expect(opens('paged', 'every').filter(Boolean).length).toBeGreaterThan(1);
  expect(opens('paged', 'never').some(Boolean)).toBe(false);
  expect(opens('serial', 'never').some(Boolean)).toBe(false);
});
