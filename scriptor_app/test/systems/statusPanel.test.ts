// A Status Panel written into a chapter: its 【 】 lines, the parts read back from them, and how the editor finds a
// panel among the chapter's paragraphs (plain paragraphs: the manuscript format is unchanged).

import { getSchema } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';

import { manuscriptExtensions } from '../../editor-web/extensions';
import { EditorState } from '@tiptap/pm/state';

import { panelRuns, replacePanelTr } from '../../editor-web/panels';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import { ownLineCount, panelLines, panelParts, partsOfLines, systemOfLines } from '../../src/domain/systems/statusPanel';
import { SystemChanges } from '../../src/domain/systems/systemChanges';
import { classAwakeningPreset, levelingJobPreset } from '../../src/domain/systems/extraPresets';
import { readJson, samplePath } from '../fixtures';

function setup() {
  let n = 0;
  const c = new SystemChanges(NovelSnapshot.fromJson(readJson(samplePath)), { now: 5, createId: () => `id${n++}` });
  const sys = c.createSystem(classAwakeningPreset.content);
  const kael = c.snapshot.rows('loreEntries')[0]['id'] as string;
  c.addSheet(sys.id, kael);
  const b = () => c.systems().find((s) => s.id === sys.id)!;
  const group = (name: string) => b().groupList.find((g) => g.name === name)!.id;
  c.updateSystem(sys.id, (cur) => ({
    items: [
      ...cur.items.map((i) => i.raw),
      { id: 'job', groupId: group('Job'), name: 'Ashblade Warden' },
      { id: 'sk1', groupId: group('Skills'), name: 'Cinder Step' },
      { id: 'sk2', groupId: group('Skills'), name: 'Ember Guard' },
      { id: 'ta', groupId: group('Talents'), name: 'Iron Will' },
    ],
  }));
  const sheetId = c.sheets()[0].id;
  const rank = b().tracks[0];
  c.updateSheet(sheetId, () => ({ itemIds: ['job', 'sk1', 'sk2', 'ta'], progress: { [rank.id]: rank.stages.find((s) => s.name === 'Silver Awakened')!.id } }));
  c.setItemLevel(sheetId, 'sk1', 3);
  return { c, b, sheet: () => c.sheets()[0] };
}

describe('the lines', () => {
  test('in the fixed order, levels only where on, None when empty', () => {
    const { b, sheet } = setup();
    const keys = panelParts(b()).map((p) => p.key);
    expect(panelLines(b(), sheet(), 'Kael Ashborne', keys)).toEqual([
      '【Status Panel】',
      '【Name: Kael Ashborne】',
      '【Rank: Silver Awakened】',
      '【Job: Ashblade Warden】',
      '【Side Jobs: None】',
      '【Skills: Cinder Step (Lv.3), Ember Guard (Lv.1)】',
      '【Talents: Iron Will】',
      '【Titles: None】',
    ]);
  });

  test('only the parts asked for, in the panel order whatever order they are asked in', () => {
    const { b, sheet } = setup();
    const key = (l: string) => panelParts(b()).find((p) => p.label === l)!.key;
    const lines = panelLines(b(), sheet(), 'Kael', [key('Titles'), key('Rank')]);
    expect(lines).toEqual(['【Status Panel】', '【Name: Kael】', '【Rank: Silver Awakened】', '【Titles: None】']);
    expect(partsOfLines(b(), lines)).toEqual([key('Rank'), key('Titles')]);
  });

  test('brackets in a name never end a line early', () => {
    const { b, sheet } = setup();
    expect(panelLines(b(), sheet(), 'Kael 【the Ash】', [])[1]).toBe('【Name: Kael [the Ash]】');
  });

  test('a numbered level reads Lv.N; the system a panel came from is found by its labels', () => {
    const job = new SystemChanges(NovelSnapshot.fromJson(readJson(samplePath)), { now: 5, createId: (() => { let k = 0; return () => `j${k++}`; })() }).createSystem(levelingJobPreset.content);
    const { b, sheet } = setup();
    const jobKey = (l: string) => panelParts(job).find((p) => p.label === l)!.key;
    const jobLines = panelLines(job, null, 'Wren', [jobKey('Level'), jobKey('Strength')]);
    expect(jobLines).toEqual(['【Status Panel】', '【Name: Wren】', '【Level: Lv.1】', '【Strength: 10】']);
    const choices = [{ system: b() }, { system: job }];
    expect(systemOfLines(choices, jobLines)!.system).toBe(job);
    expect(systemOfLines(choices, panelLines(b(), sheet(), 'Kael', [panelParts(b()).find((p) => p.label === 'Skills')!.key]))!.system.id).toBe(b().id);
  });
});

describe('in the chapter', () => {
  const schema = getSchema(manuscriptExtensions());
  const p = (text: string, link?: string) => ({
    type: 'paragraph',
    content: link ? [{ type: 'text', text: '【Name: ' }, { type: 'text', text, marks: [{ type: 'entityLink', attrs: { entryId: link } }] }, { type: 'text', text: '】' }] : [{ type: 'text', text }],
  });

  test('a run starts at 【Status Panel】 and ends at the first paragraph that is not a 【 】 line', () => {
    const doc = Node.fromJSON(schema, {
      type: 'doc',
      content: [p('The light faded.'), p('【Status Panel】'), p('Kael', 'e1'), p('【Rank: Iron Awakened】'), p('He read it twice.'), p('【Rank: not a panel】'), p('【Status Panel】')],
    });
    const runs = panelRuns(doc);
    expect(runs.map((r) => r.lines)).toEqual([['【Status Panel】', '【Name: Kael】', '【Rank: Iron Awakened】'], ['【Status Panel】']]);
    expect(runs[0].entryId).toBe('e1');
    expect(runs[1].entryId).toBeNull();
  });
});

describe('updating a panel keeps the writer’s own 【 】 lines', () => {
  const schema = getSchema(manuscriptExtensions());
  const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

  test('ownLineCount stops at the first label the System does not know', () => {
    const { b, sheet } = setup();
    const rankKey = panelParts(b()).find((x) => x.label === 'Rank')!.key;
    const lines = panelLines(b(), sheet(), 'Kael', [rankKey]);
    expect(ownLineCount(b(), lines)).toBe(3);
    expect(ownLineCount(b(), [...lines, '【Ding! Skill gained: Ember Guard】', '【Rank: Gold Awakened】'])).toBe(3);
    expect(ownLineCount(b(), ['【Status Panel】', '【Ding!】'])).toBe(1);
  });

  test('replacing only the own lines leaves the following 【 】 line in place, after the new panel', () => {
    const { b, sheet } = setup();
    const rankKey = panelParts(b()).find((x) => x.label === 'Rank')!.key;
    const old = ['【Status Panel】', '【Name: Kael】', '【Rank: Iron Awakened】'];
    const doc = Node.fromJSON(schema, { type: 'doc', content: [p('Before.'), ...old.map(p), p('【Ding! Skill gained: Ember Guard】'), p('After.')] });
    const state = EditorState.create({ schema, doc });
    const run = panelRuns(doc)[0];
    const fresh = panelLines(b(), sheet(), 'Kael', [rankKey]);
    const tr = replacePanelTr(state, 0, fresh, null, ownLineCount(b(), run.lines))!;
    const texts: string[] = [];
    tr.doc.forEach((n) => texts.push(n.textContent));
    expect(texts).toEqual(['Before.', ...fresh, '【Ding! Skill gained: Ember Guard】', 'After.']);
    expect(replacePanelTr(state, 5, fresh, null, 3)).toBeNull();
  });
});
