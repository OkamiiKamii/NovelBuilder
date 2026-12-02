// A Status Panel written into a chapter: a character's sheet as lines of 【 】 text, the way Chinese web novels write
// them. The lines are ordinary paragraphs, so the manuscript format stays as it is (the Flutter app reads them as
// text), reading mode and every export show them as written, and a chapter keeps what its panel said then. The editor
// draws a run of these lines as a panel box; editing it rewrites the lines from the sheet as it is now.
//
//   【Status Panel】
//   【Name: Kael Ashborne】
//   【Rank: Silver Awakened】
//   【Skills: Cinder Step (Lv.3), Ember Guard (Lv.1)】
//
// Order: Name, the tracks (Level, Realm, Rank), what is held one at a time (Class, Job), the numbers, then the other
// groups, each in the System's own order. An empty group says "None"; a level shows only where the group has levels.

import { type SystemBlueprint, type SystemSheet } from '../records/system';
import { SheetProfile, computeSheet } from './compute';
import { isPanelLine, nameLabel, panelHeader } from './statusPanelText';

export { isPanelLine, nameLabel, panelHeader };

/** A part a panel can show, keyed `t:<track>`, `v:<variable>` or `g:<group>`. */
export type PanelPart = { key: string; label: string };

/** Every part of a System a panel can show, in the panel's order (Name, always shown, aside). */
export function panelParts(system: SystemBlueprint): PanelPart[] {
  return [
    ...system.tracks.map((t) => ({ key: `t:${t.id}`, label: t.name })),
    ...system.groupList.filter((g) => g.single).map((g) => ({ key: `g:${g.id}`, label: g.name })),
    ...system.variables.map((v) => ({ key: `v:${v.id}`, label: v.name })),
    ...system.groupList.filter((g) => !g.single).map((g) => ({ key: `g:${g.id}`, label: g.name })),
  ];
}

/** Brackets inside a value would end the line early: they are written as plain square brackets. */
const clean = (s: string): string => s.replace(/【/g, '[').replace(/】/g, ']').replace(/\s+/g, ' ').trim();

/** The panel's lines: the header, the name, then each part asked for (in the panel's order, whatever order `keys`
 * gives). `sheet` null: as they would begin, holding nothing. */
export function panelLines(system: SystemBlueprint, sheet: SystemSheet | null, holder: string, keys: readonly string[]): string[] {
  const wanted = new Set(keys);
  const profile = sheet === null ? new SheetProfile() : SheetProfile.of(sheet);
  const computed = computeSheet(system, profile);
  const lines = [panelHeader, `【${nameLabel}: ${clean(holder) || 'Unnamed'}】`];
  for (const part of panelParts(system)) {
    if (!wanted.has(part.key)) continue;
    const id = part.key.slice(2);
    let value = '';
    if (part.key.startsWith('t:')) {
      const t = computed.tracks.find((x) => x.track.id === id);
      value = t === undefined ? '' : t.level !== null ? `Lv.${t.level}` : t.label;
    } else if (part.key.startsWith('v:')) {
      const r = computed.rows.find((x) => x.variable.id === id);
      const unit = r?.variable.unit.trim() ?? '';
      value = r === undefined ? '' : `${r.display}${unit.length > 0 && !r.display.endsWith(unit) ? ` ${unit}` : ''}`;
    } else {
      const group = system.groupList.find((g) => g.id === id)!;
      const held = computed.items.filter((i) => i.item.groupId === id);
      value = held.map((i) => (group.leveled ? `${clean(i.item.name)} (Lv.${profile.levels.get(i.item.id) ?? 1})` : clean(i.item.name))).join(', ');
    }
    lines.push(`【${clean(part.label)}: ${clean(value) || 'None'}】`);
  }
  return lines;
}

/** The parts an existing panel shows, read back from its lines by their labels (so a refresh keeps the same parts). */
export function partsOfLines(system: SystemBlueprint, lines: readonly string[]): string[] {
  const labels = new Set(lines.map((l) => /^【([^:：]*)[:：]/.exec(l.trim())?.[1]?.trim().toLowerCase() ?? '').filter((l) => l.length > 0));
  return panelParts(system)
    .filter((p) => labels.has(clean(p.label).toLowerCase()))
    .map((p) => p.key);
}

/** How many of a run's lines are the panel's own: the header, the Name line, then each line whose label is a part of
 * `system`, up to the first that is not (a 【 】 line the writer added after the panel, which an update keeps). */
export function ownLineCount(system: SystemBlueprint, lines: readonly string[]): number {
  const labels = new Set([nameLabel, ...panelParts(system).map((p) => clean(p.label))].map((l) => l.toLowerCase()));
  let n = 0;
  for (const [i, line] of lines.entries()) {
    const label = /^【([^:：]*)[:：]/.exec(line.trim())?.[1]?.trim().toLowerCase();
    if (i === 0 ? line.trim() !== panelHeader : label === undefined || !labels.has(label)) break;
    n++;
  }
  return Math.max(1, n);
}

/** The system a panel was written from: the one of the character's sheets whose parts match most of its labels. */
export function systemOfLines<T extends { system: SystemBlueprint }>(choices: readonly T[], lines: readonly string[]): T | null {
  let best: T | null = null;
  let score = -1;
  for (const c of choices) {
    const n = partsOfLines(c.system, lines).length;
    if (n > score) {
      best = c;
      score = n;
    }
  }
  return best;
}
