import test from 'node:test';
import assert from 'node:assert/strict';

import { bibleCompleteness, colourDrift, colourPairs, describeMissing } from './bibleCompleteness.ts';
import { bibleOf } from './bible.ts';
import { scriptedRun } from './testRun.ts';
import type { Bible } from './types.ts';

const bibleOfRun = (): Bible => structuredClone(bibleOf(scriptedRun()));

test('a filled bible is complete in every section, each section has an ok mark (APP-249)', () => {
  const bible = bibleOfRun();
  // The test run has no moodboard lines or universe fields; fill what the mockup counts.
  bible.moodboard['Color Palette'] = 'Muted sage';
  Object.assign(bible.universe, { universeName: 'Kite Day', genre: 'wonder', tone: 'warm, tender', era: 'today' });
  const result = bibleCompleteness(bible);
  assert.equal(result.total, 8);
  assert.deepEqual(result.sections.map((section) => section.key), ['basics', 'moodboard', 'world', 'look', 'direction', 'places', 'characters', 'props']);
  assert.equal(result.done, 8, JSON.stringify(result.sections.filter((s) => !s.ok)));
  assert.ok(result.sections.every((section) => section.ok && describeMissing(section) === 'ok'));
});

test('an unfinished bible says which sections are not done and what each lacks', () => {
  const bible = bibleOfRun();
  bible.moodboard = {};
  bible.basics.logline = '';
  bible.dna.pacingMode = '';
  bible.places[0].prompt = '';
  bible.characters[1].fields.description = '';
  bible.props[0].name = '';
  const result = bibleCompleteness(bible);
  const by = Object.fromEntries(result.sections.map((section) => [section.key, section]));
  assert.equal(by.basics.ok, false);
  assert.deepEqual(by.basics.missing, ['Logline']);
  assert.equal(by.moodboard.ok, false);
  assert.deepEqual(by.direction.missing, ['pacing']);
  assert.match(by.places.missing[0], /Rooftop: prompt/);
  assert.match(by.characters.missing.join(' '), /description/);
  assert.match(by.props.missing.join(' '), /prompt|name/);
  assert.ok(result.done < result.total);
  assert.match(describeMissing(by.direction), /^lacks pacing$/);
});

test('a film with no props is fine, a film with no places or characters is not', () => {
  const bible = bibleOfRun();
  bible.props = [];
  bible.places = [];
  bible.characters = [];
  const by = Object.fromEntries(bibleCompleteness(bible).sections.map((section) => [section.key, section]));
  assert.equal(by.props.ok, true);
  assert.deepEqual(by.places.missing, ['at least one place']);
  assert.deepEqual(by.characters.missing, ['at least one character']);
});

test('colour pairs read the colour and the thing it colours', () => {
  assert.deepEqual(colourPairs('a girl in a red scarf and a dark blue coat'), [{ colour: 'red', noun: 'scarf' }, { colour: 'blue', noun: 'coat' }]);
  assert.deepEqual(colourPairs('a red and gold scarf'), [{ colour: 'red', noun: 'scarf' }, { colour: 'gold', noun: 'scarf' }]);
  assert.deepEqual(colourPairs('golden crown; gray cloak'), [{ colour: 'gold', noun: 'crown' }, { colour: 'grey', noun: 'cloak' }]);
  assert.deepEqual(colourPairs('no colours here'), []);
});

test('colour drift: the locks fix a colour that the description or the prompt changes (APP-249)', () => {
  const bible = bibleOfRun();
  const meera = bible.characters.find((c) => c.id === 'CH-MEERA')!;
  meera.fields.consistencyLocks = 'red scarf; braided hair';
  meera.fields.description = 'A girl of about 10 years old in a red scarf.';
  meera.fields.prompt = 'a girl in a blue scarf';
  const issues = colourDrift(bible);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /Meera: the locks fix a red scarf, but the reference prompt says blue scarf/);
});

test('colour drift stays quiet when the colours agree, are the same colour by another name, or name another thing', () => {
  const bible = bibleOfRun();
  const meera = bible.characters.find((c) => c.id === 'CH-MEERA')!;
  meera.fields.consistencyLocks = 'gold crown; red scarf';
  meera.fields.description = 'A girl in a golden crown and a red scarf, with a blue ribbon.';
  meera.fields.prompt = 'a girl in a scarlet scarf and a gold crown';
  assert.deepEqual(colourDrift(bible), []);
  // No locks, nothing to drift from.
  meera.fields.consistencyLocks = '';
  meera.fields.prompt = 'a girl in a blue scarf';
  assert.deepEqual(colourDrift(bible), []);
});

// ---- redo one character -----------------------------------------------------------------------------------------------------------
import { buildCharacterRedoPrompt, redoBibleCharacter } from './bible.ts';

const ctxOf = (run: ReturnType<typeof scriptedRun>) => ({ niche: run.snapshots.niche ?? null, structure: run.snapshots.structure });

test('redo one character: only that character changes; the code, the name, the others and the narrator stay (APP-249)', async () => {
  const run = scriptedRun();
  const before = bibleOf(run);
  const meera = before.characters.find((c) => c.id === 'CH-MEERA')!;
  const asked: string[] = [];
  const ask = async (prompt: string) => {
    asked.push(prompt);
    return JSON.stringify({ characters: [{ name: 'Someone Else', kind: 'person', speaks: true, description: 'A girl of about 10 years old in a red scarf, with a kite.', prompt: 'a girl of 10 in a red scarf, plain grey background', baseAge: '10', voiceNotes: 'Girl, bright', speechStyle: 'quick, curious', consistencyLocks: 'red scarf; braided hair' }] });
  };
  const result = await redoBibleCharacter(ask, run, ctxOf(run), 'CH-MEERA');
  assert.match(asked[0], /write ONLY ONE character, "Meera"/);
  assert.match(asked[0], /a girl in a red scarf/, 'the current prompt is in the question');
  const after = result.bible.characters;
  const again = after.find((c) => c.id === 'CH-MEERA')!;
  assert.equal(again.fields.name, 'Meera', 'the name is kept');
  assert.equal(again.id, 'CH-MEERA');
  assert.match(again.fields.description, /with a kite/);
  assert.equal(after.length, before.characters.length);
  // every other character is exactly as it was
  for (const other of before.characters.filter((c) => c.id !== 'CH-MEERA')) assert.deepEqual(after.find((c) => c.id === other.id), other);
  assert.notDeepEqual(again.fields.description, meera.fields.description);
  assert.deepEqual(result.bible.places, before.places);
});

test('redo one character: a bad answer, an unknown id and the narrator leave the bible alone', async () => {
  const run = scriptedRun();
  const ctx = ctxOf(run);
  await assert.rejects(() => redoBibleCharacter(async () => 'not json', run, ctx, 'CH-MEERA'), /did not return a character/);
  await assert.rejects(() => redoBibleCharacter(async () => JSON.stringify({ characters: [{ name: 'X', description: '', prompt: '' }] }), run, ctx, 'CH-MEERA'), /nothing usable for Meera/);
  await assert.rejects(() => redoBibleCharacter(async () => '{}', run, ctx, 'CH-NOPE'), /not in the bible/);
  await assert.rejects(() => redoBibleCharacter(async () => '{}', run, ctx, 'CH-NARRATOR'), /narrator is added by the app/);
  const meera = bibleOf(run).characters.find((c) => c.id === 'CH-MEERA')!;
  assert.match(buildCharacterRedoPrompt(run, ctx, meera), /consistencyLocks: red scarf; braided hair/);
});
