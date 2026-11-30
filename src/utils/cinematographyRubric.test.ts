import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCinematographyPrompt, compositionTheShotAsked } from './cinematographyRubric.ts';

const base = { scriptContext: 'A quiet temple at dawn.', shotDescription: 'The priest at the altar' };

test('a plain shot keeps the thirds rubric and adds no composition line', () => {
  const prompt = buildCinematographyPrompt(base);
  assert.match(prompt, /Script Context: "A quiet temple at dawn\."/);
  assert.match(prompt, /rule of thirds, leading lines, headroom/);
  assert.doesNotMatch(prompt, /Composition the shot asked for/);
  assert.doesNotMatch(prompt, /Shot type:/);
  assert.deepEqual(compositionTheShotAsked(base), { composition: '', tightCropOk: false });
});

test('a symmetrical, centred shot is judged against that, not against thirds', () => {
  const prompt = buildCinematographyPrompt({ ...base, shotPrompt: 'Symmetrical centred composition, the altar in the middle of the frame', shotTypeLabel: 'Medium Shot' });
  assert.match(prompt, /Composition the shot asked for: a centred or symmetrical frame/);
  assert.match(prompt, /Do NOT mark the frame down for ignoring the rule of thirds/);
  assert.match(prompt, /Shot type: Medium Shot/);
  assert.match(prompt, /Shot prompt: "Symmetrical centred/);
});

test('shot type alone can ask for frame within frame, profile and top-down', () => {
  assert.match(compositionTheShotAsked({ shotDescription: 'x', shotTypeId: 'frame_within_frame' }).composition, /frame within the frame/);
  assert.match(compositionTheShotAsked({ shotDescription: 'x', shotTypeId: 'profile' }).composition, /profile/);
  assert.match(compositionTheShotAsked({ shotDescription: 'x', shotTypeId: 'overhead' }).composition, /top-down/);
  assert.match(compositionTheShotAsked({ shotDescription: 'Title card: THE END' }).composition, /text or title card/);
});

test('a big close-up is not penalised for missing headroom', () => {
  const ask = compositionTheShotAsked({ shotDescription: 'Her eyes', shotTypeId: 'big_closeup', shotTypeLabel: 'Big Close-Up' });
  assert.equal(ask.tightCropOk, true);
  const prompt = buildCinematographyPrompt({ ...base, shotTypeId: 'big_closeup', shotTypeLabel: 'Big Close-Up' });
  assert.match(prompt, /no headroom is intended and must not be penalised/);
  assert.match(prompt, /Shot type: Big Close-Up/);
});

test('a wide shot does not get the tight-crop allowance', () => {
  const ask = compositionTheShotAsked({ shotDescription: 'x', shotPrompt: 'centred symmetrical corridor', shotTypeId: 'wide' });
  assert.equal(ask.tightCropOk, false);
  assert.doesNotMatch(buildCinematographyPrompt({ ...base, shotPrompt: 'centred symmetrical corridor', shotTypeId: 'wide' }), /no headroom is intended/);
});
