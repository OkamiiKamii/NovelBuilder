// Runs the Android app's TypeScript over tool/parity/cases and writes the expected answers to tool/parity/golden.
// Reads ../scriptor_app; never writes there. Usage: node tool/parity/golden.mjs
import { build } from '../../../scriptor_app/node_modules/esbuild/lib/main.js';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const android = join(here, '../../../scriptor_app/src');

// One entry per ported function: [case file, TS module, function, how to call it].
const suites = [['countWords', 'domain/prose.ts', 'countWords']];

const out = join(mkdtempSync(join(tmpdir(), 'scriptor-parity-')), 'bundle.mjs');
const entry = suites.map(([, mod, fn], i) => `export { ${fn} as f${i} } from ${JSON.stringify(join(android, mod))};`).join('\n');
await build({ stdin: { contents: entry, resolveDir: here, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const lib = await import(pathToFileURL(out).href);

suites.forEach(([name], i) => {
  const cases = JSON.parse(readFileSync(join(here, 'cases', `${name}.json`), 'utf8'));
  const golden = cases.map((input) => ({ input, output: lib[`f${i}`](input) }));
  writeFileSync(join(here, 'golden', `${name}.json`), JSON.stringify(golden, null, 2) + '\n');
  console.log(`${name}: ${golden.length} cases`);
});
