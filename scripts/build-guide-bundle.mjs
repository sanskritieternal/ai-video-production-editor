#!/usr/bin/env node
// Writes guide-bundle/guide-bundle.json: the Guide documents (those with the marker) and the release
// notes, for the public site. Run it after a release is tagged, then upload the file (RELEASE_PROCESS.md).
// Usage: node scripts/build-guide-bundle.mjs [outputFolder]
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { makeGuideBundle } from '../src/services/guideBundle.ts';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(process.argv[2] || join(root, 'guide-bundle'));
const docsDir = join(root, 'docs');
const files = {};
for (const folder of ['', 'pages', 'reference']) {
  for (const name of readdirSync(join(docsDir, folder))) {
    if (name.endsWith('.md')) files[`docs/${folder ? `${folder}/` : ''}${name}`] = readFileSync(join(docsDir, folder, name), 'utf8');
  }
}
const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
const bundle = makeGuideBundle(files, changelog, new Date().toISOString());
mkdirSync(outDir, { recursive: true });
const target = join(outDir, 'guide-bundle.json');
writeFileSync(target, JSON.stringify(bundle));
console.log(`Wrote ${target}: ${Object.keys(bundle.files).length} documents, version ${bundle.version}, hash ${bundle.hash}.`);
