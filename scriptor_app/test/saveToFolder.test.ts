// Save to this phone: into the remembered folder, or the picker when there is none or it is gone; never overwriting.

import { saveBytesToFolder } from '../src/data/files';

const folders = new Map<string, string[]>();
const written: { folder: string; name: string; bytes: Uint8Array }[] = [];
let picked = 'content://picked';

// Jest hoists these above the import; `mock`-prefixed names may be used inside.
const mockFs = { folders, written, pick: () => picked };
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get name() {
      return this.uri.split('/').pop()!;
    }
    list() {
      const names = mockFs.folders.get(this.uri);
      if (names === undefined) throw new Error('This folder is gone.');
      return names.map((name) => ({ name }));
    }
    createFile(name: string) {
      mockFs.folders.get(this.uri)!.push(name);
      const folder = this.uri;
      return { name, write: (bytes: Uint8Array) => mockFs.written.push({ folder, name, bytes }) };
    }
    static async pickDirectoryAsync() {
      return new Directory(mockFs.pick());
    }
  }
  return { Directory, File: class {}, Paths: {} };
});

beforeEach(() => {
  folders.clear();
  written.length = 0;
  picked = 'content://picked';
});

const bytes = new Uint8Array([1, 2, 3]);

test('the remembered folder is used, and a taken name gets "(2)"', async () => {
  folders.set('content://books', ['Ashborne.epub']);
  const saved = await saveBytesToFolder('content://books', 'Ashborne.epub', bytes, 'application/epub+zip');
  expect(saved).toEqual({ folderUri: 'content://books', savedAs: 'Ashborne (2).epub', folderName: 'books' });
  expect(folders.get('content://books')).toEqual(['Ashborne.epub', 'Ashborne (2).epub']);
  expect(written).toEqual([{ folder: 'content://books', name: 'Ashborne (2).epub', bytes }]);
});

test('a folder that is gone falls back to the picker, as does none at all', async () => {
  folders.set('content://picked', []);
  const gone = await saveBytesToFolder('content://deleted', 'Ashborne.novel.json', bytes, 'application/json');
  expect(gone.folderUri).toBe('content://picked');
  const none = await saveBytesToFolder(null, 'Ashborne.novel.json', bytes, 'application/json');
  expect(none.savedAs).toBe('Ashborne (2).novel.json');
});
