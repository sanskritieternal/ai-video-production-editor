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
  assert.match(text, /^Some angles could not be made\./);
  assert.match(text, /Wick: no angles were made \(The base picture could not be read\.\)\./);
});

test('a character whose every angle failed counts as no angles, using the first reason', () => {
  const failed = ['Left side', 'Right side', 'Back', 'Face close-up'].map((label) => ({ label, message: 'FAL API key is missing.' }));
  const text = describeAngleFailures([{ name: 'Gran Thistle', asked: 4, failed }]);
  assert.match(text, /Gran Thistle: no angles were made \(FAL API key is missing\.\)\./);
});

test('some angles failed: the count, the names and the reason are given', () => {
  const text = describeAngleFailures([{ name: 'Pip', asked: 4, failed: [{ label: 'Back', message: 'Request timed out' }] }]);
  assert.match(text, /Pip: 1 of 4 angles failed \(Back\): Request timed out\./);
});

test('one message covers several characters and a long reason is cut short', () => {
  const long = 'x'.repeat(400);
  const text = describeAngleFailures([
    { name: 'Pip', asked: 4, failed: [] },
    { name: 'Gran Thistle', asked: 4, failed: [], error: long },
    { name: 'Wick', asked: 4, failed: [{ label: 'Back', message: 'boom' }] },
  ]);
  assert.ok(!text.includes('Pip:'), 'a character with no problem is not listed');
  assert.match(text, /Gran Thistle: no angles were made/);
  assert.match(text, /Wick: 1 of 4 angles failed/);
  assert.ok(text.length < 400, 'the long reason is clipped');
});

test('Generate All Angles reports the failures instead of only logging them', () => {
  const source = readFileSync(new URL('./useConceptPhase.ts', import.meta.url), 'utf8');
  assert.match(source, /describeAngleFailures\(/);
});
