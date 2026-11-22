import test from 'node:test';
import assert from 'node:assert/strict';
import { TRIM_RULES, describeTrims, loadTrimChoice, saveTrimChoice, speechWindow, trimClip } from './voiceTrim.ts';

test('a clip whose speech was found in its sound keeps the speech with a little air', () => {
  const cut = trimClip({ duration: 3, speechRuns: [{ start: 0.4, end: 1.2 }, { start: 1.5, end: 2.1 }] });
  assert.deepEqual(cut, { sourceIn: 0.32, length: 1.86, lead: 0.32, trail: 0.82, trimmed: true, basis: 'sound' });
  assert.equal(cut.sourceIn + cut.length + cut.trail, 3, 'what is cut and what stays are the whole clip');
});

test('word times of the voice give the same cut, and a transcription gets more air because its times are looser', () => {
  const words = [{ start: 0.2, end: 0.6 }, { start: 0.7, end: 1.5 }];
  assert.deepEqual(trimClip({ duration: 2, wordTimings: words, wordTimingSource: 'edge' }), { sourceIn: 0.12, length: 1.46, lead: 0.12, trail: 0.42, trimmed: true, basis: 'edge' });
  const transcript = trimClip({ duration: 2, wordTimings: words, wordTimingSource: 'transcript' });
  assert.equal(transcript.sourceIn, 0.08);
  assert.equal(transcript.length, 1.54);
  assert.equal(transcript.basis, 'transcript');
});

test('the sound of the clip wins over word times, and word times of no known source are not trusted', () => {
  const both = trimClip({ duration: 3, speechRuns: [{ start: 1, end: 2 }], wordTimings: [{ start: 0, end: 3 }], wordTimingSource: 'edge' });
  assert.equal(both.basis, 'sound');
  assert.equal(both.sourceIn, 0.92);
  const unknown = trimClip({ duration: 2, wordTimings: [{ start: 0.5, end: 1.5 }] });
  assert.deepEqual(unknown, { sourceIn: 0, length: 2, lead: 0, trail: 0, trimmed: false });
  assert.equal(speechWindow({ duration: 2, wordTimings: [{ start: 0.5, end: 1.5 }], wordTimingSource: 'estimated' }), null);
});

test('a clip with nothing worth cutting, or too little speech to trust, is left whole', () => {
  // Speech from 0.03 to 1.95 of 2 s: the air takes what there is to cut.
  assert.equal(trimClip({ duration: 2, speechRuns: [{ start: 0.03, end: 1.95 }] }).trimmed, false);
  assert.equal(trimClip({ duration: 2, speechRuns: [{ start: 0.03, end: 1.95 }] }).length, 2);
  // A click of 0.1 s in a clip of 3 s: the analysis may have missed the rest.
  assert.equal(trimClip({ duration: 3, speechRuns: [{ start: 1, end: 1.1 }] }).trimmed, false);
  // No information at all.
  assert.deepEqual(trimClip({ duration: 3 }), { sourceIn: 0, length: 3, lead: 0, trail: 0, trimmed: false });
  assert.equal(trimClip({ duration: 3, speechRuns: [] }).trimmed, false);
});

test('a clip whose numbers are broken never throws and comes back whole', () => {
  for (const item of [null, undefined, {}, { duration: NaN }, { duration: Infinity }, { duration: -4 }, { duration: 0 }, { duration: 2, speechRuns: [{ start: NaN, end: 1 }] },
    { duration: 2, wordTimings: [{ start: NaN, end: NaN }], wordTimingSource: 'edge' }, { duration: 2, wordTimings: 'many' as never }, { duration: 2, speechRuns: 'x' as never }]) {
    const cut = trimClip(item as never);
    assert.equal(cut.trimmed, false, JSON.stringify(item));
    assert.ok(Number.isFinite(cut.length) && cut.length >= 0);
    assert.equal(cut.sourceIn, 0);
  }
  assert.equal(trimClip({ duration: 3, speechRuns: [{ start: 1, end: 2 }] }, { airSeconds: NaN }).sourceIn, 0.92, 'a bad option is the default');
});

test('speech past the end of the clip is clamped to the clip', () => {
  const cut = trimClip({ duration: 2, speechRuns: [{ start: 0.5, end: 9 }] });
  assert.equal(cut.trimmed, true);
  assert.ok(cut.sourceIn + cut.length <= 2);
  assert.equal(cut.trail, 0);
});

test('what was cut is one sentence, and nothing when nothing was', () => {
  const cut = trimClip({ duration: 3, speechRuns: [{ start: 0.5, end: 2 }] });
  const whole = trimClip({ duration: 3 });
  assert.equal(describeTrims([]), '');
  assert.equal(describeTrims([whole, whole]), '');
  assert.equal(describeTrims([cut]), 'the quiet round the line cut (1.34 s in all)');
  assert.equal(describeTrims([cut, cut]), 'the quiet round all 2 lines cut (2.68 s in all)');
  assert.equal(describeTrims([cut, whole, cut]), 'the quiet round 2 of 3 lines cut (2.68 s in all)');
  assert.equal(TRIM_RULES.airSeconds, 0.08);
});

test('the choice is yes without a browser, and saving it without one does nothing', () => {
  assert.equal(loadTrimChoice(), true);
  assert.doesNotThrow(() => saveTrimChoice(false));
  assert.equal(loadTrimChoice(), true);
});
