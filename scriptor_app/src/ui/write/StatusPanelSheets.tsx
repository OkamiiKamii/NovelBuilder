// The writing page's Status Panels (src/domain/systems/statusPanel.ts): Insert (who, then which parts), and Edit (the
// character's own status window, changed in place, then the panel's lines written again from it).

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { StoryModel } from '../../domain/model/storyModel';
import { type SystemBlueprint, type SystemSheet } from '../../domain/records/system';
import { ownLineCount, panelLines, panelParts, partsOfLines, systemOfLines } from '../../domain/systems/statusPanel';
import { dartTrim } from '../../domain/text/dartString';
import { Sheet } from '../dialogs';
import { Chip, GoldButton, Muted, OutlineButton } from '../kit';
import { StatusWindow } from '../systems/StatusWindow';
import { type OpenSystems, useSystems } from '../systems/useSystems';
import { colors, fonts, space } from '../theme';

/** A character's sheet in a System that is on: one choice in Insert. */
type Holder = { sheet: SystemSheet; system: SystemBlueprint; name: string };

function holdersOf(sys: OpenSystems): Holder[] {
  const model = StoryModel.fromSnapshot(sys.snapshot);
  return model.sheets
    .filter((s) => model.systems.has(s.systemId) && model.entries.has(s.entryId))
    .map((s) => ({ sheet: s, system: model.systems.get(s.systemId)!, name: dartTrim(model.entries.get(s.entryId)!.name) || 'Unnamed' }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.system.name.localeCompare(b.system.name));
}

/** The panel's parts as chips (Name is always shown), and the lines they make, as they will read. */
function PartsAndPreview({ holder, keys, setKeys }: { holder: Holder; keys: string[]; setKeys: (k: string[]) => void }) {
  const parts = panelParts(holder.system);
  const lines = panelLines(holder.system, holder.sheet, holder.name, keys);
  return (
    <View style={styles.gap}>
      <Muted>Show these parts (Name is always shown)</Muted>
      <View style={styles.chips}>
        {parts.map((p) => (
          <Chip key={p.key} label={p.label} selected={keys.includes(p.key)} onPress={() => setKeys(keys.includes(p.key) ? keys.filter((k) => k !== p.key) : [...keys, p.key])} />
        ))}
      </View>
      <Muted>How it reads in the chapter</Muted>
      <View style={styles.preview} accessible accessibilityLabel={lines.join('. ')}>
        {lines.map((l, i) => (
          <Text key={i} style={styles.previewLine}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Insert a Status Panel: who (a character on a System), then which parts. */
export function InsertPanelSheet({ onClose, onInsert }: { onClose: () => void; onInsert: (lines: string[], entryId: string) => void }) {
  const sys = useSystems();
  const holders = useMemo(() => (sys ? holdersOf(sys) : []), [sys]);
  const [chosen, setChosen] = useState<Holder | null>(null);
  const [keys, setKeys] = useState<string[]>([]);
  const choose = (h: Holder) => {
    setChosen(h);
    setKeys(panelParts(h.system).map((p) => p.key));
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Insert a Status Panel"
      footer={
        chosen !== null ? (
          <View style={styles.row}>
            <OutlineButton label="Back" tone="muted" onPress={() => setChosen(null)} style={styles.flex} />
            <GoldButton label="Insert panel here" onPress={() => onInsert(panelLines(chosen.system, chosen.sheet, chosen.name, keys), chosen.sheet.entryId)} style={styles.flex} />
          </View>
        ) : undefined
      }
    >
      {chosen === null ? (
        <View style={styles.gap}>
          <Muted>Step 1 of 2 · Who? Characters with a status panel in a System.</Muted>
          {holders.length === 0 ? (
            <Muted>No one has a status panel yet. Give a character a System in Organize › Systems, then come back.</Muted>
          ) : (
            holders.map((h) => <OutlineButton key={h.sheet.id} label={`${h.name} · ${h.system.name}`} onPress={() => choose(h)} />)
          )}
          <Muted>Characters without a System are not listed.</Muted>
        </View>
      ) : (
        <View style={styles.gap}>
          <Muted>{`Step 2 of 2 · ${chosen.name} · ${chosen.system.name}`}</Muted>
          <PartsAndPreview holder={chosen} keys={keys} setKeys={setKeys} />
        </View>
      )}
    </Sheet>
  );
}

/** Edit a panel in the chapter: the character's status window, changed in place (their sheet changes too), then
 * "Update the panel" writes its lines again from the sheet as it is now. */
export function EditPanelSheet({ lines, entryId, onClose, onApply }: { lines: string[]; entryId: string | null; onClose: () => void; onApply: (lines: string[], entryId: string, own: number) => void }) {
  const sys = useSystems();
  const holders = useMemo(() => (sys ? holdersOf(sys).filter((h) => h.sheet.entryId === entryId) : []), [sys, entryId]);
  const first = useMemo(() => systemOfLines(holders, lines), [holders]); // eslint-disable-line react-hooks/exhaustive-deps
  const [keys, setKeys] = useState<string[]>(() => (first ? partsOfLines(first.system, lines) : []));
  // The holder again on every render, so the preview reads the sheet as just changed.
  const holder = first === null ? null : (holders.find((h) => h.sheet.id === first.sheet.id) ?? first);
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Status Panel"
      footer={
        <View style={styles.row}>
          <OutlineButton label="Close" tone="muted" onPress={onClose} style={styles.flex} />
          {holder !== null && sys !== null && (
            <GoldButton label="Update the panel" onPress={() => onApply(panelLines(holder.system, holder.sheet, holder.name, keys), holder.sheet.entryId, ownLineCount(holder.system, lines))} style={styles.flex} />
          )}
        </View>
      }
    >
      {holder === null || sys === null ? (
        <Muted>This panel is not linked to a character with a System. Its lines can still be changed as text in the chapter.</Muted>
      ) : (
        <View style={styles.gap}>
          <Muted>{`Changes here change ${holder.name}'s status panel too. Then press Update the panel to write them into this chapter. Other chapters keep what they showed.`}</Muted>
          <StatusWindow sys={sys} systemId={holder.system.id} sheetId={holder.sheet.id} editable caption="" />
          <PartsAndPreview holder={holder} keys={keys} setKeys={setKeys} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  row: { flex: 1, flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  preview: { padding: space.md, borderRadius: 10, borderWidth: 1, borderColor: colors.sky, backgroundColor: colors.surface, gap: 2 },
  previewLine: { fontFamily: fonts.book, fontSize: 14, lineHeight: 22, color: colors.text },
});
