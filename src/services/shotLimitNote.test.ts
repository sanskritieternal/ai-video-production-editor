import test from 'node:test';
import assert from 'node:assert/strict';
import { billedSecondsFor, describeDurationOptions, describeShotLimitNote, withShotLimitNote } from './shotLimitNote.ts';
import { getVideoModelLimits } from './modelLimits.ts';

// APP-877: a model that changes a shot says so in plain words before the money is spent, and says nothing when the shot fits.

test('a 5 s shot on Hailuo 2.3 says it will be made at 6 s, and the billed length is 6', () => {
  const note = describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, durationSec: 5 });
  assert.ok(note);
  assert.equal(note.blocks, false);
  assert.equal(note.billedSeconds, 6);
  assert.match(note.text, /makes 6 or 10 s; your 5 s shot will be made at 6 s/);
});

test('nothing is said when the model takes the shot as it is', () => {
  assert.equal(describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, durationSec: 6, aspectRatio: '16:9' }), null);
  assert.equal(describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, durationSec: 10 }), null);
  assert.equal(describeShotLimitNote('hailuo-2.3-fal', { startFrame: true }), null);
});

test('an unknown model says nothing (no typed catalog to check against)', () => {
  assert.equal(describeShotLimitNote('no-such-model', { startFrame: true, durationSec: 5 }), null);
  assert.equal(describeShotLimitNote('', { durationSec: 5 }), null);
  assert.equal(describeShotLimitNote(undefined, { durationSec: 5 }), null);
});

test('a shot longer than the model makes is a block, in words', () => {
  const note = describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, durationSec: 15 });
  assert.ok(note);
  assert.equal(note.blocks, true);
  assert.match(note.text, /makes at most 10 s; your 15 s shot is longer, so it will not work with this model/);
  assert.equal(note.billedSeconds, 10);
});

test('a missing capability says it will not work with this model', () => {
  // Hailuo 2.3 takes a start picture, so a shot without one is the block.
  const textOnlyShot = describeShotLimitNote('hailuo-2.3-fal', { startFrame: false, durationSec: 6 });
  assert.equal(textOnlyShot, null, 'Hailuo 2.3 also makes text-to-video');
  const noEnd = describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, endFrame: true, durationSec: 6 });
  assert.ok(noEnd);
  assert.equal(noEnd.blocks, true);
  assert.match(noEnd.text, /cannot end on a given picture\. This shot will not work with this model\./);
});

test('an aspect ratio the model does not take is named, but not for a picture start where the picture decides the shape', () => {
  const fromText = describeShotLimitNote('hailuo-2.3-fal', { startFrame: false, durationSec: 6, aspectRatio: '9:16' });
  assert.ok(fromText);
  assert.match(fromText.text, /does not take 9:16; it would use 16:9/);
  assert.equal(describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, durationSec: 6, aspectRatio: '9:16' }), null);
});

test('the billed length and the option list read the catalog', () => {
  const limits = getVideoModelLimits('hailuo-2.3-fal');
  assert.equal(billedSecondsFor(limits, 5), 6);
  assert.equal(billedSecondsFor(limits, 9), 10);
  assert.equal(billedSecondsFor(limits, 2), 6);
  assert.equal(billedSecondsFor(limits, 0), null);
  assert.equal(billedSecondsFor(null, 5), 5);
  assert.equal(describeDurationOptions([6, 10]), '6 or 10');
  assert.equal(describeDurationOptions([4, 6, 8]), '4, 6 or 8');
  assert.equal(describeDurationOptions([4, 5, 6, 7, 8, 9, 10, 11]), '4 to 11');
});

test('the button title keeps its own words and adds the note only when there is one', () => {
  assert.equal(withShotLimitNote('Film this shot.', null), 'Film this shot.');
  const note = describeShotLimitNote('hailuo-2.3-fal', { startFrame: true, durationSec: 5 });
  assert.match(withShotLimitNote('Film this shot.', note), /^Film this shot\. MiniMax Hailuo 2\.3 \(FAL\) makes 6 or 10 s/);
});
