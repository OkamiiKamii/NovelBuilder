// The one-page outline of a system with 400 items (2 boosts and a cost each) is built in one pass over the items, not
// one computation per modifier over a copy of the whole system. Bound is generous (Node, about 10x the quiet time).

import { StoryModel } from '../../src/domain/model/storyModel';
import { NovelSnapshot } from '../../src/domain/snapshot/novelSnapshot';
import { systemOutline } from '../../src/domain/systems/screens/outline';
import { SystemChanges } from '../../src/domain/systems/systemChanges';
import { blankBlueprint } from '../../src/domain/systems/systemPresets';
import { readJson, samplePath } from '../fixtures';

test('a system of 400 items builds its outline quickly', () => {
  const c = new SystemChanges(NovelSnapshot.fromJson(readJson(samplePath)), { now: 1700000000000, createId: () => 'x' });
  const items = Array.from({ length: 400 }, (_, i) => ({
    id: `i${i}`, groupId: 'g', name: `Skill ${i}`,
    modifiers: [{ id: `a${i}`, target: 'strength', op: 'add', value: '2' }, { id: `b${i}`, target: 'speed', op: 'multiply', value: '1.5' }],
    costs: [{ id: `c${i}`, target: 'strength', amount: '1' }],
  }));
  const sys = c.createSystem({
    ...blankBlueprint,
    groups: [{ id: 'g', name: 'Skills', single: false }],
    variables: [
      { id: 'v1', name: 'Strength', key: 'strength', kind: 'number', base: 5, options: [] },
      { id: 'v2', name: 'Speed', key: 'speed', kind: 'number', base: 5, options: [] },
    ],
    items,
  });
  const model = StoryModel.fromSnapshot(c.snapshot);
  const system = model.systems.get(sys.id)!;
  const t = performance.now();
  const rows = systemOutline(system, model).find((s) => s.title === 'Skills')!.rows;
  const ms = performance.now() - t;
  expect(rows).toHaveLength(400);
  expect(rows[0].detail).toBe('Strength +2 · Speed ×1.5 · Costs 1 Strength');
  console.log(`outline of 400 items: ${ms.toFixed(0)} ms`);
  expect(ms).toBeLessThan(1500);
});
