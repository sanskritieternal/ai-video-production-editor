import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describeAngleFailures } from './angleFailureNotice.ts';

test('nothing failed: no message', () => {
  assert.equal(describeAngleFailures([]), '');
  assert.equal(describeAngleFailures([{ name: 'Pip', asked: 4, failed: [] }]), '');
});

test('a character that stopped with an error is named with the reason', () => {
  const text = describeAngleFailures([{ name: 'Wick', asked: 4, failed: [], error: 'The base picture could not be read.' }]);
  assert.equal(text, 'Some angles could not be made. Wick: The base picture could not be read.');
});

test('the "No angles were generated:" prefix is not repeated in the reason', () => {
  const text = describeAngleFailures([{ name: 'Pip', asked: 4, failed: [], error: 'No angles were generated: FAL API key is missing. Add it in Settings.' }]);
  assert.equal(text, 'Some angles could not be made. Pip: FAL API key is missing. Add it in Settings.');
});

test('a character whose every angle failed counts as no angles, using the first reason', () => {
  const failed = ['Left side', 'Right side', 'Back', 'Face close-up'].map((label) => ({ label, message: 'FAL API key is missing.' }));
  assert.equal(describeAngleFailures([{ name: 'Gran Thistle', asked: 4, failed }]), 'Some angles could not be made. Gran Thistle: FAL API key is missing.');
});

test('some angles failed: the count, the angles and the reason are given', () => {
  const text = describeAngleFailures([{ name: 'Pip', asked: 4, failed: [{ label: 'Back', message: 'Request timed out' }] }]);
  assert.equal(text, 'Some angles could not be made. Pip (1 of 4: Back): Request timed out.');
});

test('characters that failed for the same reason are named together and the reason is said once', () => {
  const reason = 'No angles were generated: FAL API key is missing. Add it in Settings.';
  const text = describeAngleFailures([
    { name: 'Pip', asked: 4, failed: [], error: reason },
    { name: 'Gran Thistle', asked: 4, failed: [], error: reason },
  ]);
  assert.equal(text, 'Some angles could not be made. Pip, Gran Thistle: FAL API key is missing. Add it in Settings.');
  assert.ok(text.length < 200, 'it fits the error banner, which shortens text past 200 characters');
});

test('different reasons stay apart, a character with no problem is not listed, and a long reason is cut', () => {
  const text = describeAngleFailures([
    { name: 'Pip', asked: 4, failed: [] },
    { name: 'Gran Thistle', asked: 4, failed: [], error: 'x'.repeat(400) },
    { name: 'Wick', asked: 4, failed: [{ label: 'Back', message: 'boom' }] },
  ]);
  assert.ok(!text.includes('Pip'), 'Pip made all four angles');
  assert.match(text, /Gran Thistle: x+…/);
  assert.match(text, /Wick \(1 of 4: Back\): boom\./);
});

test('a long list of names is cut after four', () => {
  const reports = ['A', 'B', 'C', 'D', 'E', 'F'].map((name) => ({ name, asked: 4, failed: [], error: 'No key.' }));
  assert.equal(describeAngleFailures(reports), 'Some angles could not be made. A, B, C, D and 2 more: No key.');
});

test('Generate All Angles reports the failures instead of only logging them', () => {
  const source = readFileSync(new URL('./useConceptPhase.ts', import.meta.url), 'utf8');
  assert.match(source, /describeAngleFailures\(/);
});
