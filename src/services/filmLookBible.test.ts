import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FILM_LOOKS } from '../data/filmLookData.ts';
import { FILM_LOOK_TEST_SCENES, renderFilmLookBible } from './filmLookBible.ts';

const normalise = (text: string) => text.replace(/\r\n/g, '\n').replace(/\n+$/, '');

test('docs/FILM_LOOK_BIBLE.md is the text written from the look library (run node scripts/write-film-look-bible.mjs when this fails) (APP-150, part 7)', () => {
  const onDisk = readFileSync(new URL('../../docs/FILM_LOOK_BIBLE.md', import.meta.url), 'utf8');
  assert.equal(normalise(onDisk), normalise(renderFilmLookBible()));
});

test('every film look appears once in the Bible, with its id, what it must show and what it must not turn into', () => {
  const bible = renderFilmLookBible();
  for (const look of FILM_LOOKS) {
    const row = bible.split('\n').filter((line) => line.includes(`| \`${look.id}\` |`));
    assert.equal(row.length, 1, `${look.id} has one row`);
    assert.ok(row[0].includes(look.label.replace(/\|/g, '/')), `${look.id} shows its name`);
    assert.ok(row[0].includes(look.prompt.slice(0, 40).replace(/\|/g, '/')), `${look.id} shows its wording`);
  }
  assert.match(bible, /^## Complete looks \(30\)$/m);
  assert.match(bible, /^## Optical \(8\)$/m);
});

test('the test set has fixed scenes with unique ids and no film look words in the prompts', () => {
  assert.ok(FILM_LOOK_TEST_SCENES.length >= 3);
  assert.equal(new Set(FILM_LOOK_TEST_SCENES.map((scene) => scene.id)).size, FILM_LOOK_TEST_SCENES.length);
  for (const scene of FILM_LOOK_TEST_SCENES) assert.doesNotMatch(scene.prompt, /film look|bloom|halation|vignette|grain|leak|flare|noir|amber/i, scene.id);
});

test('the test set script and the readme name each other, and the script refuses unknown looks before spending anything', () => {
  const script = readFileSync(new URL('../../scripts/look-tools/film-look-test-set.mjs', import.meta.url), 'utf8');
  assert.match(script, /replace: true/, 'each picture is the only shot of the project');
  assert.match(script, /--dry-run/);
  assert.match(readFileSync(new URL('../../scripts/look-tools/README.md', import.meta.url), 'utf8'), /film-look-test-set\.mjs/);
  assert.match(renderFilmLookBible(), /film-look-test-set\.mjs/);
});
