import assert from 'node:assert/strict';
import test from 'node:test';
import { planStoryboardPdfDetailPages, splitStoryboardPdfText } from './storyboardPdfLayout.ts';

test('short storyboard details remain on one page without truncation', () => {
  const entries = [
    { label: 'Prompt', copy: 'A concise establishing shot.' },
    { label: 'Voiceover', copy: 'The valley remembers.' },
  ];
  const pages = planStoryboardPdfDetailPages(entries);
  assert.equal(pages.length, 1);
  assert.deepEqual(pages[0].map((entry) => entry.copy), entries.map((entry) => entry.copy));
});

test('long details produce explicit continuation chunks and preserve every character', () => {
  const source = Array.from({ length: 900 }, (_, index) => `word-${index}`).join(' ');
  const chunks = splitStoryboardPdfText(source, 500);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(' '), source);
  const pages = planStoryboardPdfDetailPages([{ label: 'Motion Prompt', copy: source }], 500);
  assert.ok(pages.length > 1);
  assert.equal(pages.flat().map((entry) => entry.copy).join(' '), source);
  assert.equal(pages[0][0].continued, false);
  assert.ok(pages.slice(1).flat().every((entry) => entry.continued));
});

test('Unicode text remains intact across deterministic page planning', () => {
  const source = 'दृश्य القاهرة 東京 café '.repeat(180).trim();
  const pages = planStoryboardPdfDetailPages([{ label: 'Prompt', copy: source, mono: true }], 650);
  assert.equal(pages.flat().map((entry) => entry.copy).join(' '), source);
  assert.ok(pages.length > 1);
});

test('empty optional entries do not create blank pages', () => {
  assert.deepEqual(planStoryboardPdfDetailPages([]), []);
  assert.deepEqual(planStoryboardPdfDetailPages([{ label: 'Prompt', copy: '   ' }]), []);
});
