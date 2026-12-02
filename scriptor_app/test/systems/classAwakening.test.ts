// The Class Awakening preset, and levels on what a sheet holds (groups with "Has levels").

import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import { tidyBlueprint } from '../../src/domain/systems/blueprints';
import { SheetProfile } from '../../src/domain/systems/compute';
import { statusWindowView } from '../../src/domain/systems/screens/statusWindow';
import { windowKindOf } from '../../src/domain/systems/screens/systemSpeaks';
import { addStage, moveStage, stageEdit } from '../../src/domain/systems/screens/systemsPage';
import { SystemChanges } from '../../src/domain/systems/systemChanges';
import { classAwakeningPreset } from '../../src/domain/systems/extraPresets';
import { readJson, samplePath } from '../fixtures';

function setup() {
  let n = 0;
  const c = new SystemChanges(NovelSnapshot.fromJson(readJson(samplePath)), { now: 5, createId: () => `id${n++}` });
  const sys = c.createSystem(classAwakeningPreset.content);
  const kael = c.snapshot.rows('loreEntries')[0]['id'] as string;
  c.addSheet(sys.id, kael);
  const skills = c.systems()[0].groupList.find((g) => g.name === 'Skills')!;
  const talents = c.systems()[0].groupList.find((g) => g.name === 'Talents')!;
  c.updateSystem(sys.id, (cur) => ({
    items: [...cur.items.map((i) => i.raw), { id: 'sk', groupId: skills.id, name: 'Cinder Step' }, { id: 'ta', groupId: talents.id, name: 'Iron Will' }],
  }));
  return { c, sys, sheetId: c.sheets()[0].id };
}

describe('Class Awakening', () => {
  test('six parts, no stats, five example ranks in order, Skills with levels and Talents without', () => {
    const { c } = setup();
    const b = c.systems()[0];
    expect(b.variables).toHaveLength(0);
    expect(b.groupList.map((g) => g.name)).toEqual(['Job', 'Side Jobs', 'Skills', 'Talents', 'Titles']);
    expect(b.groupList.find((g) => g.name === 'Job')!.single).toBe(true);
    expect(b.groupList.filter((g) => g.leveled).map((g) => g.name)).toEqual(['Skills']);
    expect(b.tracks[0].kind).toBe('stages');
    expect(b.tracks[0].stages.map((s) => s.name)).toEqual(['Unawakened', 'Iron Awakened', 'Silver Awakened', 'Gold Awakened', 'Transcendent']);
    expect(windowKindOf(b)).toBe('class-awakening');
  });

  test('"Has levels" survives tidying; off is not written', () => {
    const tidy = tidyBlueprint({ groups: [{ id: 'a', name: 'A', leveled: true }, { id: 'b', name: 'B', leveled: false }] });
    const groups = tidy['groups'] as Record<string, unknown>[];
    expect(groups[0]['leveled']).toBe(true);
    expect('leveled' in groups[1]).toBe(false);
  });

  test('a held skill has a level (1 until set); a talent has none; a level is never kept for what is let go', () => {
    const { c, sys, sheetId } = setup();
    c.updateSheet(sheetId, () => ({ itemIds: ['sk', 'ta'] }));
    const view = () =>
      statusWindowView({ content: c.systems()[0].raw, presetId: 'class-awakening', holder: 'Kael', held: [], caption: '', profile: SheetProfile.of(c.sheets()[0]), holding: true, editing: true });
    const held = () => view().groups.flatMap((g) => g.held);
    expect(held().find((h) => h.id === 'sk')!.level).toBe(1);
    expect(held().find((h) => h.id === 'ta')!.level).toBeNull();
    c.setItemLevel(sheetId, 'sk', 3);
    expect(held().find((h) => h.id === 'sk')!.level).toBe(3);
    c.setItemLevel(sheetId, 'ta', 2);
    expect(c.sheets()[0].itemLevels.has('ta')).toBe(false);
    expect(() => c.setItemLevel(sheetId, 'sk', 0)).toThrow('A level is a whole number');
    c.updateSheet(sheetId, () => ({ itemIds: ['ta'] }));
    expect('itemLevels' in c.sheets()[0].raw).toBe(false);
    expect(sys.id.length).toBeGreaterThan(0);
  });
});

describe('Class Awakening ranks', () => {
  test('the writer adds, renames and reorders ranks; a sheet keeps the rank it reached', () => {
    const { c, sys, sheetId } = setup();
    const rank = () => c.systems()[0].tracks[0];
    const silver = rank().stages.find((s) => s.name === 'Silver Awakened')!.id;
    c.updateSheet(sheetId, () => ({ progress: { [rank().id]: silver } }));
    addStage(sys.id, rank().id, () => 'mythic')(c);
    stageEdit(sys.id, rank().id, 'mythic', 'name', 'Mythic')!(c);
    moveStage(sys.id, rank().id, 'mythic', -1)(c);
    moveStage(sys.id, rank().id, silver, 1)(c);
    expect(rank().stages.map((s) => s.name)).toEqual(['Unawakened', 'Iron Awakened', 'Gold Awakened', 'Silver Awakened', 'Mythic', 'Transcendent']);
    expect(c.sheets()[0].raw['progress']).toEqual({ [rank().id]: silver });
  });
});
