// The checker reads a character's `relationships` line ("Name: kind (note); ...") and warns about an entry in the wrong form or a
// name that is not a character of the bible. The fixtures have no such line, so the frozen Python answers are not affected.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { checkProject, type CheckContext, type ProjectFiles } from './core.ts';

const here = (path: string) => new URL(path, import.meta.url);
const library = JSON.parse(readFileSync(here('./fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
const ctx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
const FILES: Record<string, string> = { brief: '1_Brief.md', research: '2_Research.md', bible: '3_Production_Bible.md', script: '4_Script.txt', shots: '5_Shots.md', youtube: '6_YouTube.md' };

const load = (): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, rel] of Object.entries(FILES)) {
    const url = here(`./fixtures/juno/${rel}`);
    if (existsSync(url)) out[key] = readFileSync(url, 'utf8').replace(/\r\n?/g, '\n');
  }
  return out;
};

test('a relationship to a character of the bible is fine; a wrong form or an unknown name is a warning, never an error', () => {
  const base = checkProject(load() as ProjectFiles, ctx);
  const files = load();
  assert.ok(files.bible.includes('id: CH-JUNO\n'));
  files.bible = files.bible.replace('id: CH-JUNO\n', 'id: CH-JUNO\nrelationships: Bolt: best friend (rides on her shoulder); Ghost: rival; no colon here; Ana:\n');
  const got = checkProject(files as ProjectFiles, ctx);
  const added = got.warnings.filter((warning) => !base.warnings.includes(warning)).sort();
  assert.deepEqual(added, [
    "3_Production_Bible.md §7: CH-JUNO has a relationship with 'Ghost', who is not a character of this bible",
    "3_Production_Bible.md §7: CH-JUNO relationship 'Ana:' needs the form 'Name: kind (note)'",
    "3_Production_Bible.md §7: CH-JUNO relationship 'no colon here' needs the form 'Name: kind (note)'",
  ].sort());
  assert.deepEqual(got.errors, base.errors, 'no new error');
  // Bolt is a character of this bible: no warning about him.
  assert.ok(!got.warnings.some((warning) => /Bolt/.test(warning) && /relationship/.test(warning)));
});
