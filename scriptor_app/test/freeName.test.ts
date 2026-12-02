// Save to this phone never overwrites: a name already in the folder gets "(2)", "(3)"…

import { folderLabel, freeName } from '../src/data/files';

// Jest hoists these above the import.
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-sharing', () => ({}));

test('a free name is kept; a taken one counts up past every taken', () => {
  expect(freeName('Ashborne.epub', new Set())).toBe('Ashborne.epub');
  expect(freeName('Ashborne.epub', new Set(['Ashborne.epub']))).toBe('Ashborne (2).epub');
  expect(freeName('Ashborne.epub', new Set(['Ashborne.epub', 'Ashborne (2).epub']))).toBe('Ashborne (3).epub');
  expect(freeName('Notes', new Set(['Notes']))).toBe('Notes (2)');
  expect(freeName('Ashborne.novel.json', new Set(['Ashborne.novel.json']))).toBe('Ashborne (2).novel.json');
});

test('a folder is named as the writer knows it', () => {
  expect(folderLabel('primary:Documents')).toBe('Documents');
  expect(folderLabel('primary:Books/Drafts')).toBe('Drafts');
  expect(folderLabel('Documents')).toBe('Documents');
});
