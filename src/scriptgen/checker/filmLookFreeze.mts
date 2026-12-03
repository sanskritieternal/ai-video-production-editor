// Makes frozen/filmlook.json: what tools/check_project.py (the generator folder's checker) says about every film look case.
// Run it by hand when a case changes or the Python checker changes:  node src/scriptgen/checker/filmLookFreeze.mts
// It needs the generator folder (D:\AI Video Production Editor Script Generator Main Files) and python on the path.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyFilmLookCase, FILM_LOOK_CASES } from './filmLookCases.ts';

const FOLDER = process.env.GENERATOR_FOLDER || 'D:\\AI Video Production Editor Script Generator Main Files';
const here = (path: string) => new URL(path, import.meta.url);
const NAMES: Record<string, string> = { '1_Brief.md': '1_Brief.md', '2_Research.md': '2_Research.md', '3_Production_Bible.md': '3_Production_Bible.md', '4_Script.txt': '4_Script.txt', '5_Shots.md': '5_Shots.md' };
const files: Record<string, string> = {};
for (const name of Object.keys(NAMES)) files[name] = readFileSync(here(`./fixtures/juno/${name}`), 'utf8').replace(/\r\n?/g, '\n');
const youtube = existsSync(here('./fixtures/juno/Extras/YouTube_Metadata.md')) ? readFileSync(here('./fixtures/juno/Extras/YouTube_Metadata.md'), 'utf8').replace(/\r\n?/g, '\n') : null;

const run = (dir: string) => {
  let out = '';
  try { out = execFileSync('python', ['-B', join(FOLDER, 'tools', 'check_project.py'), dir], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (error) { out = String((error as { stdout?: string }).stdout ?? ''); }
  const lines = out.split(/\r?\n/);
  return { errors: lines.filter((l) => l.startsWith('ERROR ')).map((l) => l.slice(6).trim()), warnings: lines.filter((l) => l.startsWith('WARN ')).map((l) => l.slice(5).trim()), head: lines[0] };
};

const temp = mkdtempSync(join(tmpdir(), 'filmlook-'));
const result: Record<string, { errors: string[]; warnings: string[] }> = {};
try {
  for (const c of [{ id: '__base__' }, ...FILM_LOOK_CASES]) {
    const applied = c.id === '__base__' ? files : applyFilmLookCase(files, c as never);
    const dir = join(temp, c.id);
    mkdirSync(join(dir, 'Extras'), { recursive: true });
    for (const [name, text] of Object.entries(applied)) writeFileSync(join(dir, name), text, 'utf8');
    if (youtube) writeFileSync(join(dir, 'Extras', 'YouTube_Metadata.md'), youtube, 'utf8');
    const { errors, warnings } = run(dir);
    result[c.id] = { errors, warnings };
  }
} finally { rmSync(temp, { recursive: true, force: true }); }
writeFileSync(here('./frozen/filmlook.json'), `${JSON.stringify(result, null, 1)}\n`);
console.log(`${Object.keys(result).length} cases frozen`);
