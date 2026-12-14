// C-018: scenes from a CSV or JSON list and from a Fountain screenplay.
import test from 'node:test';
import assert from 'node:assert/strict';

import { exportScenes, type ScriptFlowScene } from './scriptFlow.ts';
import { looksLikeFountain, parseCsv, scenesFromCsv, scenesFromFountain, scenesFromJson } from './sceneTableImport.ts';

const scene = (text: string, slugline: string, prompt: string): ScriptFlowScene => ({ id: text, text, slugline, prompt, status: 'done' });

test('CSV cells: quotes, a doubled quote, a line break inside quotes, a BOM, a semicolon file', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n"two\nlines",z\r\n'), [['a', 'b'], ['x, y', 'say "hi"'], ['two\nlines', 'z']]);
  assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2\n\n'), [['a', 'b'], ['1', '2']]);
});

test('the CSV that Script flow exports reads back: slugline, narration and prompt', () => {
  const original = [scene('Kites rise, they say, "high".', 'EXT. ROOFTOP - DAWN', 'Wide shot, dawn light'), scene('Everyone gathers.', 'EXT. GHAT - DAY', '')];
  const back = scenesFromCsv(exportScenes(original, 'csv'));
  assert.equal(back.scenes.length, 2);
  assert.deepEqual(back.scenes[0], { text: 'Kites rise, they say, "high".', slugline: 'EXT. ROOFTOP - DAWN', prompt: 'Wide shot, dawn light' });
  assert.equal(back.scenes[1].prompt, undefined);
  assert.deepEqual(back.read, { slugline: 'slugline', narration: 'text', prompt: 'prompt' });
  assert.deepEqual(back.unused, []);
});

test('the JSON that Script flow exports reads back', () => {
  const back = scenesFromJson(exportScenes([scene('One.', 'INT. HALL', 'P1'), scene('Two.', '', 'P2')], 'json'));
  assert.deepEqual(back.scenes.map((s) => [s.text, s.slugline, s.prompt]), [['One.', 'INT. HALL', 'P1'], ['Two.', undefined, 'P2']]);
});

test('a shot list with shot, description, duration, camera: description is the text; the duration and camera are named as not used', () => {
  const result = scenesFromCsv('Shot,Description,Duration,Camera\n1,A girl on a roof,4,wide\n2,The kite climbs,8,tilt up\n');
  assert.deepEqual(result.scenes.map((s) => s.text), ['A girl on a roof', 'The kite climbs']);
  assert.deepEqual(result.unused, ['Duration', 'Camera']);
});

test('a speaker and a mood column become the speaker and the mood; JSON accepts a "shots" object', () => {
  const csv = scenesFromCsv('character,dialogue,emotion\nRavi,Who is there?,worried\n');
  assert.deepEqual(csv.scenes[0], { text: 'Who is there?', speaker: 'Ravi', mood: 'worried' });
  const json = scenesFromJson(JSON.stringify({ shots: [{ description: 'A door opens', prompt: 'close on a door' }, { note: 'nothing' }] }));
  assert.equal(json.scenes.length, 1);
  assert.equal(json.scenes[0].prompt, 'close on a door');
});

test('plain messages for a file that cannot be read', () => {
  assert.throws(() => scenesFromCsv('only a header\n'), /first row that names the columns/);
  assert.throws(() => scenesFromCsv('a,b\n1,2\n'), /No column holds the scene text/);
  assert.throws(() => scenesFromJson('{oops'), /not valid JSON/);
  assert.throws(() => scenesFromJson('{"a":1}'), /list of scenes/);
  assert.throws(() => scenesFromJson('[{"text":""}]'), /No scene in the file has any text/);
});

const FOUNTAIN = `Title: Kites
Author: A. Writer

/* a boundary comment */
INT. ROOFTOP - DAWN

Meera looks up at the sky. [[a note to self]]

MEERA
(whispering)
Why do kites fly
on one day?

NARRATOR (V.O.)
The Sun turns north.

CUT TO:

.THE GHAT - DAY

Everyone gathers by the river.

@McDuff
Not so loud.

> THE END <
`;

test('Fountain: scene headings, action, who speaks and the parenthetical as mood; the title page, comments, notes and transitions are left out', () => {
  assert.equal(looksLikeFountain(FOUNTAIN), true);
  assert.equal(looksLikeFountain('Just a paragraph of narration.\n\nAnd another one.'), false);
  const scenes = scenesFromFountain(FOUNTAIN);
  assert.deepEqual(scenes, [
    { text: 'Meera looks up at the sky.', slugline: 'INT. ROOFTOP - DAWN' },
    { text: 'Why do kites fly on one day?', speaker: 'MEERA', mood: 'whispering', slugline: 'INT. ROOFTOP - DAWN' },
    { text: 'The Sun turns north.', speaker: 'NARRATOR', slugline: 'INT. ROOFTOP - DAWN' },
    { text: 'Everyone gathers by the river.', slugline: 'THE GHAT - DAY' },
    { text: 'Not so loud.', speaker: 'McDuff', slugline: 'THE GHAT - DAY' },
    { text: 'THE END', slugline: 'THE GHAT - DAY' },
  ]);
});
