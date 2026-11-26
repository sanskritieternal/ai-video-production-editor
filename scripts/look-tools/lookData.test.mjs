import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseLooks, parseSubjects, buildPicturePrompt, PICTURE_ENDING, BASE_NEGATIVE } from './lookData.mjs';
import { parseArgs, repoRoot } from './common.mjs';

const extras = readFileSync(join(repoRoot, 'src', 'data', 'styleDataExtra.ts'), 'utf8');

test('every added look parses with an id, label, group and prompt', () => {
  const looks = parseLooks(extras);
  assert.ok(looks.length >= 99, `only ${looks.length} looks parsed`);
  assert.equal(new Set(looks.map((look) => look.id)).size, looks.length);
  for (const look of looks) assert.ok(look.label && look.group && look.prompt && look.prompt.length >= 40, look.id);
  // a label or prompt with an apostrophe uses double quotes in the source
  assert.equal(looks.find((look) => look.id === 'crayon-childs-drawing')?.label, "Crayon Child's Drawing");
  // an avoid list is read, and a look without one has an empty string
  assert.match(looks.find((look) => look.id === 'ink-wash').avoid, /photographic detail/);
  assert.equal(looks.find((look) => look.id === 'tanjore-gold-leaf-painting').avoid, '');
});

test('picture subjects are read from the plan tables, three-column rows included', () => {
  const two = parseSubjects('| Look id | Subject |\n|---|---|\n| ink-wash | a lone pine on a misty river |\n| not a id | x |');
  assert.deepEqual(two, { 'ink-wash': 'a lone pine on a misty river' });
  const three = parseSubjects('| Look id | Name | Picture subject |\n|---|---|---|\n| mecha-anime | Mecha Anime | a giant robot in a ruined city |');
  assert.deepEqual(three, { 'mecha-anime': 'a giant robot in a ruined city' });
  // the real plan files cover every added look
  const planFile = (name) => readFileSync(join(repoRoot, 'future-improvements', name), 'utf8');
  const subjects = { ...parseSubjects(planFile('24-look-picture-prompts.md')), ...parseSubjects(planFile('25-more-looks.md')) };
  const missing = parseLooks(extras).filter((look) => !subjects[look.id]).map((look) => look.id);
  assert.deepEqual(missing, [], `no picture subject for: ${missing.join(', ')}`);
});

test('a picture prompt is subject, look prompt and the common ending; the avoid list leads the negative prompt', () => {
  const plain = buildPicturePrompt('a pine on a river', { id: 'a', label: 'A', prompt: 'ink wash style', avoid: '' });
  assert.equal(plain.prompt, `a pine on a river, ink wash style, ${PICTURE_ENDING}`);
  assert.equal(plain.negativePrompt, BASE_NEGATIVE);
  const withAvoid = buildPicturePrompt('a pine', { id: 'b', label: 'B', prompt: 'x', avoid: 'colour' });
  assert.equal(withAvoid.negativePrompt, `colour, ${BASE_NEGATIVE}`);
});

test('command line arguments: values, flags and missing values', () => {
  assert.deepEqual(parseArgs(['--ids', 'a,b', '--dry-run', '--out', 'x']), { ids: 'a,b', 'dry-run': true, out: 'x' });
  assert.deepEqual(parseArgs(['plain', '--flag']), { flag: true });
});
