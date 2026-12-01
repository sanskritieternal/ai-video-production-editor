#!/usr/bin/env node
// Reads the old generator folder (Niches, Structures, Visual_Styles, Extras) and writes the Library snapshot the app
// ships with: src/scriptgen/seed/librarySeed.json. Run it again when the folder changes, then commit the file.
//   node scripts/build-script-generator-seed.mjs "D:\AI Video Production Editor Script Generator Main Files"
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildImportBundle } from '../src/scriptgen/importers.ts';

const folder = resolve(process.argv[2] || 'D:\AI Video Production Editor Script Generator Main Files');
if (!existsSync(folder)) { console.error(`Folder not found: ${folder}`); process.exit(1); }
const readDir = (name) => {
  const dir = readdirSync(folder).find((entry) => entry.toLowerCase() === name.toLowerCase());
  if (!dir) return [];
  const full = join(folder, dir);
  return readdirSync(full).filter((file) => /\.(md|markdown)$/i.test(file)).sort().map((file) => ({ name: file, text: readFileSync(join(full, file), 'utf8') }));
};
const structures = readDir('Structures');
const styleFiles = readDir('Visual_Styles');
const pick = (name) => styleFiles.find((file) => file.name.toLowerCase() === name.toLowerCase())?.text;
const bundle = buildImportBundle({
  niches: readDir('Niches'),
  structures,
  structuresReadme: structures.find((file) => /^readme\.md$/i.test(file.name))?.text,
  stylesMaster: pick('MASTER_VISUAL_STYLES.md'),
  stylesIndex: pick('STYLE_INDEX_1000.md'),
  stylesVariations: pick('STYLES_101_to_1000.md'),
  extras: readDir('Extras'),
});
const out = join(import.meta.dirname, '..', 'src', 'scriptgen', 'seed', 'librarySeed.json');
writeFileSync(out, JSON.stringify(bundle) + '\n');
console.log(`Wrote ${out}: ${bundle.niches.length} niches, ${bundle.structures.length} structures, ${bundle.styles.length} styles, ${bundle.variations.length} variations, ${bundle.extras.length} extras, ${bundle.warnings.length} warnings.`);
for (const warning of bundle.warnings.slice(0, 20)) console.log(` - ${warning}`);
