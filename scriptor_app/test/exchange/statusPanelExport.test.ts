// A Status Panel in a chapter reaches every export as its 【 】 lines, as written (the Name's link dropped).

import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';

import { compileNovel, readerExport } from '../../src/domain/exchange/compile';
import { renderDocx } from '../../src/domain/exchange/renderDocx';
import { renderHtml, renderMarkdown, renderText } from '../../src/domain/exchange/renderText';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import { flutterFixturesDir, readJson } from '../fixtures';

const lines = ['【Status Panel】', '【Name: Kael Ashborne】', '【Rank: Silver Awakened】', '【Skills: Cinder Step (Lv.3), Ember Guard (Lv.1)】'];

function compiled() {
  const fixture = NovelSnapshot.fromJson(readJson(join(flutterFixturesDir, 'qa-sample.novel.json')));
  const chapters = new Set(fixture.rows('chapters').filter((r) => r['kind'] === 'chapter').map((r) => r['id']));
  const content = fixture.rows('chapterContents').find((r) => chapters.has(r['id']))!;
  const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
  const doc = {
    type: 'doc',
    content: [
      p('The light faded.'),
      p(lines[0]),
      { type: 'paragraph', content: [{ type: 'text', text: '【Name: ' }, { type: 'text', text: 'Kael Ashborne', marks: [{ type: 'entityLink', attrs: { entryId: 'e1' } }] }, { type: 'text', text: '】' }] },
      ...lines.slice(2).map(p),
      p('He read it twice.'),
    ],
  };
  return compileNovel(fixture.putRow('chapterContents', { ...content, doc }), readerExport);
}

test('TXT, Markdown, HTML and Word each hold every panel line, in order', () => {
  const c = compiled();
  const inOrder = (out: string) => {
    let at = -1;
    for (const line of lines) {
      const next = out.indexOf(line, at + 1);
      expect([line, next > at]).toEqual([line, true]);
      at = next;
    }
  };
  inOrder(renderText(c));
  inOrder(renderMarkdown(c));
  inOrder(renderHtml(c));
  // Word splits a line into runs where the link was: its text, tags left out.
  inOrder(strFromU8(unzipSync(renderDocx(c))['word/document.xml']).replace(/<[^>]+>/g, ''));
});
