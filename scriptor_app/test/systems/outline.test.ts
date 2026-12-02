// The one-page outline of a system: sections of one-line rows in plain words, for any system.

import { StoryModel } from '../../src/domain/model/storyModel';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import { maps } from '../../src/domain/records/jsonRecord';
import { SystemChanges } from '../../src/domain/systems/systemChanges';
import { addKinds, addRankBoost, boostLines, formulaInWords, systemOutline } from '../../src/domain/systems/screens/outline';
import { blankBlueprint } from '../../src/domain/systems/systemPresets';
import { allSystemPresets, levelingJobPreset } from '../../src/domain/systems/extraPresets';
import { readJson, samplePath } from '../fixtures';

let ids = 0;
const changes = () => new SystemChanges(NovelSnapshot.fromJson(readJson(samplePath)), { now: 1700000000000, createId: () => `ol${ids++}` });
const model = (c: SystemChanges) => StoryModel.fromSnapshot(c.snapshot);
const sectionOf = (c: SystemChanges, id: string, key: string) => systemOutline(model(c).systems.get(id)!, model(c)).find((s) => s.key === key)!;
const gameContent = allSystemPresets.find((p) => p.id === 'litrpg')!.content;

function withJob(c: SystemChanges) {
  const sys = c.createSystem(levelingJobPreset.content);
  const groups = maps(sys.raw['groups']);
  const skills = groups.find((g) => g['name'] === 'Skills')!['id'];
  const job = groups.find((g) => g['name'] === 'Job')!['id'];
  c.updateSystem(sys.id, (cur) => ({
    items: [
      ...maps(cur.raw['items']),
      { id: 'cook', groupId: job, name: 'Cook', modifiers: [{ id: 'm0', target: 'speed', op: 'add', value: '5' }] },
      { id: 'super', groupId: skills, name: 'Super Strength', rankId: 'r-s', modifiers: [{ id: 'm1', target: 'strength', op: 'multiply', value: '', byRank: true }], costs: [{ id: 'c1', target: 'health', amount: '5' }], cooldown: '1 hour' },
      { id: 'dash', groupId: skills, name: 'Dash' },
    ],
  }));
  return sys.id;
}

describe('the Leveling Job', () => {
  const c = changes();
  const id = withJob(c);
  const outline = systemOutline(model(c).systems.get(id)!, model(c));

  test('sections come in order, named by the system', () => {
    expect(outline.map((s) => s.key)).toEqual(['stats', 'pools', 'levels', 'ranks', expect.stringMatching(/^group:/), expect.stringMatching(/^group:/), 'tables', 'characters']);
    expect(outline.map((s) => s.title)).toEqual(['Stats', 'Health & energy', 'Levels', 'Ranks', 'Job', 'Skills', 'Tables', 'Characters']);
    expect(outline.map((s) => s.addLabel)).toEqual(['Add a stat', 'Add a pool', 'Add a level track', 'Add a rank', 'Add to Job', 'Add to Skills', 'Add a table', 'Add a character']);
  });

  test('stats, a worked-out value, levels and the ranks strip', () => {
    const stats = outline[0].rows;
    expect(stats.find((r) => r.title === 'Strength')).toMatchObject({ value: '10', detail: null });
    expect(stats.find((r) => r.title === 'Health')).toBeUndefined();
    expect(outline[1].rows).toEqual([expect.objectContaining({ title: 'Health', value: '100 HP', detail: 'Worked out: Vitality × 10' })]);
    expect(outline[2].rows[0]).toMatchObject({ title: 'Level', value: 'No top level', detail: null });
    expect(outline[3].strip).toBe('F ×1.5 · E ×2 · D ×3 · C ×5 · B ×8 · A ×12 · S ×20 · SS ×35 · SSS ×60');
    expect(outline[3].rows).toEqual([]);
  });

  test('items: job, a by-rank skill and one that boosts nothing', () => {
    expect(outline[4].oneAtATime).toBe(true);
    expect(outline[4].rows[0]).toMatchObject({ title: 'Cook', detail: 'Speed +5', warning: null });
    const [sup, dash] = outline[5].rows;
    expect(sup).toMatchObject({ title: 'Super Strength', value: 'S', detail: 'Strength ×20 at rank S · Costs 5 Health · Cooldown 1 hour', warning: null });
    expect(dash).toMatchObject({ title: 'Dash', value: '', detail: null, warning: 'Boosts nothing yet' });
  });
});

describe('a game-like system', () => {
  const c = changes();
  const sys = c.createSystem(gameContent);
  const outline = systemOutline(model(c).systems.get(sys.id)!, model(c));
  const by = (key: string) => outline.find((s) => s.key === key)!;

  test('pools with their Max, stats with worked-out values', () => {
    expect(by('pools').rows.map((r) => [r.title, r.value, r.detail])).toEqual([
      ['Health', '100 HP', 'Most: 200 HP'],
      ['Mana', '50 MP', 'Most: 100 MP'],
      ['Stamina', '100 SP', null],
    ]);
    expect(by('stats').rows.find((r) => r.title === 'Damage')).toMatchObject({ value: '15', detail: 'Worked out: Strength × 1.5' });
    expect(by('levels').rows[0]).toMatchObject({ value: '1 → 100', detail: 'Next level costs: 100 × Level ^ 1.5 XP' });
  });

  test('groups carry the system’s own names; ranks without power show names and a hint', () => {
    expect(outline.filter((s) => s.key.startsWith('group:')).map((s) => [s.title, s.oneAtATime])).toEqual([['Classes', true], ['Skills', false], ['Titles', false]]);
    expect(by('ranks').strip).toBe('Common · Advanced · Unique · Legendary');
    expect(by('ranks').hint).toBe('No power numbers yet. Add one to let a skill multiply a stat.');
    expect(by('ranks').rows).toEqual([]);
    expect(by('ranks').showHint).toBe(true);
    expect(by('stats').showHint).toBe(false);
    const skills = outline.find((s) => s.title === 'Skills')!;
    expect(skills.rows.find((r) => r.title === 'Fireball')).toMatchObject({ value: 'Advanced', detail: 'Costs 20 Mana · Cooldown 5 seconds', warning: null });
    expect(outline.find((s) => s.title === 'Classes')!.rows.find((r) => r.title === 'Warrior')!.detail).toBe('Strength +5 · Vitality +3');
  });
});

describe('a choice, stages and a table', () => {
  test('rows read plainly', () => {
    const c = changes();
    const sys = c.createSystem(allSystemPresets.find((p) => p.id === 'hard-magic')!.content);
    const m = model(c);
    const out = systemOutline(m.systems.get(sys.id)!, m);
    expect(out.find((s) => s.key === 'stats')!.rows.find((r) => r.title === 'Affinity')).toMatchObject({ value: 'Fire', detail: 'One of: Fire, Water, Earth, Air' });
    expect(out.find((s) => s.key === 'levels')!.rows[0]).toMatchObject({ value: '4 stages', detail: 'First Circle → Second Circle → Third Circle → Archmage' });
    expect(out.find((s) => s.key === 'tables')!.rows[0]).toMatchObject({ title: 'Elemental interactions', value: '4 × 4' });
  });
});

describe('a blank system', () => {
  test('every section is present and empty, with its hint', () => {
    const c = changes();
    const sys = c.createSystem(blankBlueprint);
    const out = systemOutline(model(c).systems.get(sys.id)!, model(c));
    expect(out.map((s) => s.key)).toEqual(['stats', 'pools', 'levels', 'ranks', 'tables', 'characters']);
    for (const s of out) {
      expect(s.rows).toEqual([]);
      expect(s.hint.length).toBeGreaterThan(0);
      expect(s.strip).toBeNull();
    }
    expect(out[3].hint).toMatch(/^Ranks set how strong a skill is/);
    expect(out.map((s) => s.showHint)).toEqual([true, true, true, true, true, true]);
  });

  test('a formula that cannot be worked out shows a dash and the error', () => {
    const c = changes();
    const sys = c.createSystem({ ...blankBlueprint, variables: [{ id: 'v1', name: 'Bad', key: 'bad', kind: 'derived', formula: 'nothing * 2', base: 0, options: [] }] });
    const row = sectionOf(c, sys.id, 'stats').rows[0];
    expect(row.value).toBe('—');
    expect(row.warning).not.toBeNull();
  });
});

describe('characters', () => {
  test('a sheet row shows level and how many skills are held and on', () => {
    const c = changes();
    const id = withJob(c);
    const entry = c.snapshot.rows('loreEntries').find((r) => r['category'] === 'character')!;
    const sheet = c.addSheet(id, entry['id'] as string);
    c.updateSheet(sheet.id, () => ({ itemIds: ['cook', 'super', 'dash'], progress: { 't-level': 4 } }));
    c.setItemOff(sheet.id, 'dash', true);
    const row = sectionOf(c, id, 'characters').rows[0];
    expect(row).toMatchObject({ kind: 'sheet', title: entry['name'], detail: '1 skill' });
    expect(row.value).toMatch(/^Level \d+$/);
  });
});

describe('a sheet whose character is gone', () => {
  test('is not listed', () => {
    const c = changes();
    const id = withJob(c);
    const entry = c.snapshot.rows('loreEntries').find((r) => r['category'] === 'character')!;
    c.addSheet(id, entry['id'] as string);
    const m = model(c);
    expect(systemOutline(m.systems.get(id)!, m).find((x) => x.key === 'characters')!.rows).toHaveLength(1);
    (m.entries as Map<string, unknown>).delete(entry['id'] as string);
    expect(systemOutline(m.systems.get(id)!, m).find((x) => x.key === 'characters')!.rows).toEqual([]);
  });
});

describe('by-rank boosts', () => {
  test('on an unranked item or a rank without power, a warning in plain words', () => {
    const c = changes();
    const id = withJob(c);
    c.updateSystem(id, (cur) => ({
      items: maps(cur.raw['items']).map((i) => (i['id'] === 'dash' ? { ...i, modifiers: [{ id: 'mx', target: 'strength', op: 'multiply', value: '', byRank: true }] } : i)),
    }));
    expect(sectionOf(c, id, systemOutline(model(c).systems.get(id)!, model(c))[5].key).rows.find((r) => r.title === 'Dash')!.warning).toBe('Give it a rank');
    c.setRankPower(id, 'r-s', null);
    const rows = sectionOf(c, id, systemOutline(model(c).systems.get(id)!, model(c))[5].key).rows;
    expect(rows.find((r) => r.title === 'Super Strength')!.warning).toBe('Rank S has no power number');
  });

  test('boostLines is what the outline says; addRankBoost adds a by-rank multiplier', () => {
    const c = changes();
    const id = withJob(c);
    addRankBoost(id, 'dash', 'speed', () => 'new-mod')(c);
    const sys = model(c).systems.get(id)!;
    const dash = sys.items.find((i) => i.id === 'dash')!;
    expect(dash.modifiers.map((m) => [m.id, m.target, m.op, m.value, m.byRank])).toEqual([['new-mod', 'speed', 'multiply', '', true]]);
    expect(boostLines(sys, sys.items.find((i) => i.id === 'super')!)).toEqual(['Strength ×20 at rank S']);
    expect(boostLines(sys, dash)).toEqual([]);
  });
});

describe('formulaInWords', () => {
  const c = changes();
  const sys = c.createSystem({
    ...blankBlueprint,
    variables: [
      { id: 'a', name: 'Spirit Power', key: 'spirit', kind: 'number', base: 1, options: [] },
      { id: 'b', name: 'Speed', key: 'speed', kind: 'number', base: 1, options: [] },
    ],
  });
  const system = model(c).systems.get(sys.id)!;
  const words = (f: string) => formulaInWords(system, f);

  test('names by key or name in any case, symbols and spacing', () => {
    expect(words('speed*10')).toBe('Speed × 10');
    expect(words('[SPIRIT POWER] / 2 >= speed')).toBe('Spirit Power ÷ 2 ≥ Speed');
    expect(words('a<=b != 3')).toBe('a ≤ b ≠ 3');
  });

  test('a key wins over another stat name, as the sheet reads it', () => {
    const d = changes();
    const x = d.createSystem({
      ...blankBlueprint,
      variables: [
        { id: 'a', name: 'Power', key: 'might', kind: 'number', base: 1, options: [] },
        { id: 'b', name: 'Grit', key: 'power', kind: 'number', base: 1, options: [] },
      ],
    });
    expect(formulaInWords(model(d).systems.get(x.id)!, 'power * 2')).toBe('Grit × 2');
  });

  test('unknown words, numbers and parts of longer words stay', () => {
    expect(words('max(speed, 3) + speedy')).toBe('max(Speed, 3) + speedy');
    expect(words('')).toBe('');
  });
});

test('a worked-out value with a unit is a pool; one without stays a stat; Max stays a stat', () => {
  const c = changes();
  const sys = c.createSystem({
    ...blankBlueprint,
    variables: [
      { id: 'v', name: 'Vit', key: 'vit', kind: 'number', base: 2, options: [] },
      { id: 'h', name: 'Health', key: 'health', kind: 'resource', base: 5, unit: 'HP', options: [] },
      { id: 'mh', name: 'Max Health', key: 'maxhealth', kind: 'derived', formula: 'vit * 10', unit: 'HP', base: 0, options: [] },
      { id: 'sh', name: 'Shield', key: 'shield', kind: 'derived', formula: 'vit * 3', unit: 'HP', base: 0, options: [] },
      { id: 'd', name: 'Damage', key: 'damage', kind: 'derived', formula: 'vit / 2', base: 0, options: [] },
    ],
  });
  expect(sectionOf(c, sys.id, 'pools').rows.map((r) => [r.title, r.detail])).toEqual([['Health', 'Most: 20 HP'], ['Shield', 'Worked out: Vit × 3']]);
  expect(sectionOf(c, sys.id, 'stats').rows.map((r) => r.title)).toEqual(['Vit', 'Max Health', 'Damage']);
});

test('the Add sheet offers four kinds', () => {
  expect(addKinds.map((k) => k.kind)).toEqual(['number', 'resource', 'derived', 'choice']);
});
