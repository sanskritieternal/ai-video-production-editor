import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { chapterTimestamps, looksLikePublishFile, parsePublishDetails, publishDetailsAsText, withChapters } from './publishDetails.ts';

const SAMPLE = `# YouTube metadata — Ayurveda: Beyond the Herbs

## Titles

\`\`\`
1. Ayurveda Beyond Herbs: Doshas, Agni and Daily Rhythm Explained
2. What Ayurveda Really Is (It's Not Just Herbal Remedies)
\`\`\`

recommended: 1
reason: States the topic plainly.

## Description

\`\`\`
Most people think Ayurveda is just herbal remedies.

Chapters:
00:00 The Jar on the Shelf
00:16 Not Just Herbs

This is educational information.
\`\`\`

## Tags

\`\`\`
Ayurveda, doshas, Vata Pitta Kapha
\`\`\`

## Thumbnail

\`\`\`
basedOnShot: 1
thumbnailText: Not Just Herbs
thumbnailPrompt: close-up of the Seeker holding a jar
\`\`\`

## Pinned comment

\`\`\`
Which part of your day already follows a rhythm?
\`\`\`

## Upload settings

\`\`\`
videoLanguage: English
category: Education
madeForKids: no
\`\`\`

## To decide by hand

- Final choice of the three title options.
`;

test('a YouTube metadata sheet is read into its parts', () => {
  const details = parsePublishDetails(SAMPLE)!;
  assert.equal(details.titles.length, 2);
  assert.equal(details.chosenTitle, 'Ayurveda Beyond Herbs: Doshas, Agni and Daily Rhythm Explained');
  assert.equal(details.titleReason, 'States the topic plainly.');
  assert.match(details.description, /^Most people think Ayurveda/);
  assert.deepEqual(details.tags, ['Ayurveda', 'doshas', 'Vata Pitta Kapha']);
  assert.equal(details.thumbnailText, 'Not Just Herbs');
  assert.equal(details.thumbnailBasedOnShot, 1);
  assert.equal(details.pinnedComment, 'Which part of your day already follows a rhythm?');
  assert.deepEqual(details.settings, { videoLanguage: 'English', category: 'Education', madeForKids: 'no' });
  assert.deepEqual(details.toDecide, ['Final choice of the three title options.']);
  assert.equal(parsePublishDetails('no headings here'), null);
});

test('the file is recognised by name or title', () => {
  assert.equal(looksLikePublishFile('YouTube_Metadata.md', 'x'), true);
  assert.equal(looksLikePublishFile('notes.md', '# YouTube metadata — X'), true);
  assert.equal(looksLikePublishFile('5_Shots.md', '### Shot S01-01'), false);
});

test('chapter times come from the shots before each chapter', () => {
  const shots = [1, 2, 3, 4, 5, 6].map((shot) => ({ shot, sceneNumber: shot <= 2 ? 1 : shot <= 5 ? 2 : 3 }));
  assert.deepEqual(chapterTimestamps([{ name: 'A', sceneStart: 1 }, { name: 'B', sceneStart: 2 }, { name: 'C', sceneStart: 3 }, { name: 'Gone', sceneStart: 9 }], shots, 8),
    ['00:00 A', '00:16 B', '00:40 C']);
  assert.deepEqual(chapterTimestamps([{ name: 'B', sceneStart: 2 }], [{ shot: 1, sceneNumber: 1, durationSeconds: 7.85 }, { shot: 2, sceneNumber: 2 }], 8), ['00:08 B']);
});

test('the chapters block of a description is replaced or added', () => {
  const details = parsePublishDetails(SAMPLE)!;
  const next = withChapters(details.description, ['00:00 One', '01:05 Two', '02:10 Three']);
  assert.match(next, /Chapters:\n00:00 One\n01:05 Two\n02:10 Three\n\nThis is educational information\./);
  assert.match(withChapters('Just text.', ['00:00 One']), /^Just text\.\n\nChapters:\n00:00 One$/);
  assert.equal(withChapters('Keep', []), 'Keep');
});

test('everything can be copied as one block of text', () => {
  const text = publishDetailsAsText(parsePublishDetails(SAMPLE)!);
  assert.match(text, /^TITLE\nAyurveda Beyond Herbs/);
  assert.match(text, /TAGS\nAyurveda, doshas/);
  assert.match(text, /UPLOAD SETTINGS\nvideoLanguage: English/);
});

test('the real Ayurveda metadata file reads fully', () => {
  const path = 'F:/Ai Video Production - Video/Ayurveda/4 ayurvedaaa/Script Content/03_Ayurveda_Beyond_Herbs/Extras/YouTube_Metadata.md';
  if (!fs.existsSync(path)) return;
  const details = parsePublishDetails(fs.readFileSync(path, 'utf8'))!;
  assert.equal(details.titles.length, 3);
  assert.equal(details.tags.length, 12);
  assert.equal(details.settings.aiDisclosure, 'required');
  assert.ok(details.description.includes('Chapters:'));
});
