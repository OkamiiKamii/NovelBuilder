// Files the writer picks or saves: backups (`.novel.json`) and cover pictures. Nothing is uploaded: on Android a file is
// saved through the share sheet ("Save to Files", Drive, email: wherever the writer chooses), and picked with the
// system's own file and photo pickers, which need no permission.

import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';

/** Offers a text file through the share sheet. Resolves once the sheet closes. */
export async function shareTextFile(fileName: string, text: string, mimeType = 'application/json'): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('This phone cannot share files.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}

/** A name not yet in `taken`: "Book.epub", else "Book (2).epub", "Book (3).epub"… so nothing is ever overwritten. */
export function freeName(fileName: string, taken: ReadonlySet<string>): string {
  if (!taken.has(fileName)) return fileName;
  // A backup's ending is the two parts ".novel.json": the count goes before both, so it stays a backup.
  const dot = fileName.toLowerCase().endsWith('.novel.json') ? fileName.length - '.novel.json'.length : fileName.lastIndexOf('.');
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
  const ext = dot > 0 ? fileName.slice(dot) : '';
  for (let n = 2; ; n++) {
    const name = `${stem} (${n})${ext}`;
    if (!taken.has(name)) return name;
  }
}

/** A folder's name as the writer knows it: Android gives "primary:Documents" or "primary:Books/Drafts"; this is "Documents" or "Drafts". */
export const folderLabel = (name: string): string => name.replace(/^.*[:/]/, '') || name;

/** Saves a file into a folder on this phone (Android's own folder picker, asked once: the folder is remembered and its
 * permission kept). `folderUri` null, or a folder no longer there: the picker is shown. Never overwrites: a name taken
 * gets "(2)". Resolves with the folder (to remember) and the name it was saved as; rejects if the picker is cancelled. */
export async function saveBytesToFolder(folderUri: string | null, fileName: string, bytes: Uint8Array, mimeType: string): Promise<{ folderUri: string; savedAs: string; folderName: string }> {
  let dir: Directory | null = null;
  let taken: Set<string> | null = null;
  if (folderUri !== null) {
    try {
      dir = new Directory(folderUri);
      taken = new Set(dir.list().map((f) => f.name));
    } catch {
      dir = null;
    }
  }
  if (dir === null || taken === null) {
    dir = await Directory.pickDirectoryAsync();
    taken = new Set(dir.list().map((f) => f.name));
  }
  const savedAs = freeName(fileName, taken);
  const file = dir.createFile(savedAs, mimeType);
  file.write(bytes);
  return { folderUri: dir.uri, savedAs: file.name || savedAs, folderName: folderLabel(dir.name) };
}

/** Offers a file made in the app (an ebook, a zip) through the share sheet. Resolves once the sheet closes. */
export async function shareBytesFile(fileName: string, bytes: Uint8Array, mimeType: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error('This phone cannot share files.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}

/** Offers a picture already saved on the device (a captured view) through the share sheet. */
export async function sharePicture(uri: string, title: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('This phone cannot share files.');
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
}

/** Asks for a file and reads it as text. Null when the writer cancels. */
export async function pickTextFile(): Promise<{ name: string; text: string } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
  return { name: asset.name, text: await new File(asset.uri).text() };
}

/** Asks for a file and reads its bytes (a manuscript: .docx is a zip). Null when the writer cancels. */
export async function pickBytesFile(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
  return { name: asset.name, bytes: await new File(asset.uri).bytes() };
}

/** The longest side a cover is kept at, as in the Flutter app. */
const coverMax = 800;

/** Asks for a picture and returns it as a JPEG data URL at most 800 px wide, stored inside the novel. Null when the
 * writer cancels. */
export async function pickCoverPicture(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  const width = asset.width ?? 0;
  const height = asset.height ?? 0;
  // The longest side becomes at most 800 px; the other follows, keeping the picture's shape.
  if (width >= height && width > coverMax) context.resize({ width: coverMax, height: null });
  else if (height > width && height > coverMax) context.resize({ width: null, height: coverMax });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('The picture could not be read.');
  return `data:image/jpeg;base64,${saved.base64}`;
}
