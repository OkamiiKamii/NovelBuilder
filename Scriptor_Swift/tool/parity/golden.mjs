// Runs the Android app's TypeScript over tool/parity/cases and writes the expected answers to tool/parity/golden.
// Reads ../scriptor_app; never writes there. Usage: node tool/parity/golden.mjs
import { build } from '../../../scriptor_app/node_modules/esbuild/lib/main.js';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const android = join(here, '../../../scriptor_app/src');
const cases = join(here, 'cases');
const golden = join(here, 'golden');

const exportsFrom = {
  'domain/prose.ts': ['countWords'],
  'domain/ids.ts': ['setIdGenerator'],
  'domain/snapshot/novelSnapshot.ts': ['NovelSnapshot'],
  'domain/snapshot/copy.ts': ['copyNovel'],
  'data/database.ts': ['AppDatabase'],
  'data/novelStore.ts': ['NovelStore'],
  'data/draftStore.ts': ['DraftStore', 'RestorePointStore'],
  'data/settingsStore.ts': ['SettingsStore'],
  '../test/nodeSql.ts': ['diskLibrary'],
};
const out = join(mkdtempSync(join(tmpdir(), 'scriptor-parity-')), 'bundle.mjs');
const entry = Object.entries(exportsFrom)
  .map(([mod, names]) => `export { ${names.join(', ')} } from ${JSON.stringify(join(android, mod))};`)
  .join('\n');
await build({ stdin: { contents: entry, resolveDir: here, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const lib = await import(pathToFileURL(out).href);

// Ids are made by a counter so Swift (ParityTests.swift `counterIds`) can make the same ones.
const counterIds = () => {
  let n = 0;
  lib.setIdGenerator(() => `id-${String(++n).padStart(6, '0')}`);
};
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (name, value) => {
  writeFileSync(join(golden, name), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

// countWords: [{ input, output }]
write('countWords.json', read(join(cases, 'countWords.json')).map((input) => ({ input, output: lib.countWords(input) })));

// Round trip: each novel read and written back, exactly as JSON.stringify writes it.
mkdirSync(join(golden, 'roundtrip'), { recursive: true });
mkdirSync(join(golden, 'copy'), { recursive: true });
const novels = readdirSync(join(cases, 'novels')).filter((f) => f.endsWith('.novel.json')).sort();
for (const file of novels) {
  const json = read(join(cases, 'novels', file));
  counterIds();
  write(join('roundtrip', file), JSON.stringify(lib.NovelSnapshot.fromJson(json).toJson()));
  counterIds();
  const copy = lib.copyNovel(lib.NovelSnapshot.fromJson(json), { title: 'Copy', now: 1700000000000 });
  write(join('copy', file), JSON.stringify(copy.toJson()));
}
// A library database written by the Android storage code, for Swift to open (StorageTests `androidLibraryOpens`).
const dbPath = join(golden, "android-library.sqlite3");
for (const f of [dbPath, dbPath + "-wal", dbPath + "-shm"]) if (existsSync(f)) unlinkSync(f);
const db = lib.AppDatabase.open(lib.diskLibrary(dbPath));
const store = new lib.NovelStore(db, () => 1700000000000);
const sample = lib.NovelSnapshot.fromJson(read(join(cases, "novels", "the-drowned-road.novel.json")));
store.putNovel(sample);
new lib.DraftStore(db, () => 1700000000001).put(sample.projectId, "chapter:x", { text: "unsaved é🙂" }, 3);
new lib.RestorePointStore(db, () => 1700000000002).add("rp1", sample.toJson(), "The Drowned Road", "Before a test");
new lib.SettingsStore(db).write("library.openNovel", sample.projectId);
db.raw.exec("PRAGMA wal_checkpoint(TRUNCATE)");
write("android-library.expected.json", JSON.stringify(store.load(sample.projectId).toJson()));
db.close();
console.log(`countWords and ${novels.length} novels (round trip and copy)`);
