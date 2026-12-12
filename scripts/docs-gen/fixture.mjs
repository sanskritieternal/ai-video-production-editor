// A tiny repository with just the files the generator reads, for the guide-sync tests.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** A tiny repository with just the files the generator reads. */
export function makeFixtureRepo(fields = ['title', 'logline']) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-gen-'));
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), text); };
  write('package.json', JSON.stringify({ name: 'fixture', version: '1.2.3' }));
  write('src/types.ts', "/** One shot. */\nexport interface ShotPrompt {\n  /** The shot id. */\n  id: string;\n  title?: string;\n}\nexport type Mood = 'calm' | 'tense';\n");
  setBibleFields(repo, fields);
  return repo;
}
export function setBibleFields(repo, fields) {
  const body = fields.map((k) => `  { key: '${k}', label: '${k} label', kind: 'text', help: 'About ${k}.' },`).join('\n');
  const file = path.join(repo, 'src/scriptgen/bibleFields.ts');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `export const BASICS_FIELDS: BibleFieldDef[] = [\n${body}\n];\n`);
}
