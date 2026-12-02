// Saving a novel's full backup (.novel.json), the same everywhere a backup button is: into the remembered folder on
// this phone (Android's own picker the first time; the folder manuscripts are saved into), or through the share sheet.
// Never overwrites: a name taken gets "(2)".

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BackupService } from '../../data/backupService';
import { saveBytesToFolder, shareTextFile } from '../../data/files';
import { Sheet } from '../dialogs';
import { GoldButton, Muted, OutlineButton } from '../kit';
import { useLibrary } from '../LibraryContext';
import { space } from '../theme';
import { useToast } from '../toast';
import { exportFolderKey, readExportFolder } from './ManuscriptSheets';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Novel = { id: string; title: string };

/** `save(novel, where)` saves its backup and says how it went in a toast. */
export function useBackupSave() {
  const lib = useLibrary();
  const toast = useToast();
  return async (novel: Novel, where: 'phone' | 'share'): Promise<void> => {
    try {
      const name = BackupService.fileNameFor(novel.title);
      const text = lib.backups.exportBackup(novel.id);
      if (where === 'share') {
        await shareTextFile(name, text);
        return;
      }
      let saved: Awaited<ReturnType<typeof saveBytesToFolder>>;
      try {
        saved = await saveBytesToFolder(readExportFolder(lib.settings)?.uri ?? null, name, new TextEncoder().encode(text), 'application/json');
      } catch (e) {
        if (/cancel/i.test(message(e))) {
          toast('No folder was chosen: the backup was not saved.');
          return;
        }
        throw e;
      }
      lib.settings.write(exportFolderKey, { uri: saved.folderUri, name: saved.folderName });
      toast(`Saved “${saved.savedAs}” to ${saved.folderName} on this phone.`);
    } catch (e) {
      toast(`The backup could not be saved (${message(e)}).`, { error: true });
    }
  };
}

/** A backup button's chooser: `ask(novel)` opens it; render `sheet` once on the screen. */
export function useBackupChooser() {
  const save = useBackupSave();
  const lib = useLibrary();
  const [novel, setNovel] = useState<Novel | null>(null);
  const close = () => setNovel(null);
  const go = (where: 'phone' | 'share') => {
    const n = novel;
    close();
    if (n) void save(n, where);
  };
  const folder = novel ? readExportFolder(lib.settings) : null;
  const sheet = novel && (
    <Sheet
      visible
      onClose={close}
      title="Save a backup"
      footer={
        <View style={styles.row}>
          <OutlineButton label="Share…" icon="share-variant-outline" tone="muted" onPress={() => go('share')} style={styles.flex} />
          <GoldButton label="Save to this phone" icon="content-save-outline" onPress={() => go('phone')} style={styles.flex} />
        </View>
      }
    >
      <Muted>{`The whole of “${novel.title || 'Untitled novel'}” in one .novel.json file, the only export that can bring it back.`}</Muted>
      <Muted>{folder === null ? 'Save to this phone asks for a folder the first time, then remembers it.' : `Saving into: ${folder.name}`}</Muted>
    </Sheet>
  );
  return { ask: (n: Novel) => setNovel(n), sheet };
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});
