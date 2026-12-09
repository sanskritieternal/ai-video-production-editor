import test from 'node:test';
import assert from 'node:assert/strict';
import { SPEAKER_THRESHOLD_NON_ENGLISH, speakerThresholdFor } from './speakerThreshold.ts';

test('APP-481: another language than English starts the speaker tools at 0.7; English and "detect" keep the default', () => {
  assert.equal(speakerThresholdFor('gu'), SPEAKER_THRESHOLD_NON_ENGLISH);
  assert.equal(speakerThresholdFor('hi'), 0.7);
  assert.equal(speakerThresholdFor('en'), undefined);
  assert.equal(speakerThresholdFor(''), undefined);
  assert.equal(speakerThresholdFor(undefined), undefined);
});
