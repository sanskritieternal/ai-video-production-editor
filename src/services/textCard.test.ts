import test from 'node:test';
import assert from 'node:assert/strict';

import { detectTextCard, framePromptForShot, planTextCards, textCardPlatePrompt, titleMayBeInPicture, usesAppTextCard } from './textCard.ts';

const CHAPTER = 'chapter banner, the words "Living in Rhythm" in large clear lettering, centred, over open-air courtyard at sunrise, golden earth palette';
const TITLE = 'title card, the words "Ayurveda: Beyond the Herbs" in large clear lettering, centred, over wooden study with bookshelves, warm light';

test('a banner prompt with its words in quotes is a text card', () => {
  assert.deepEqual(detectTextCard(CHAPTER), { text: 'Living in Rhythm' });
  assert.deepEqual(detectTextCard(TITLE), { text: 'Ayurveda: Beyond the Herbs' });
  assert.equal(detectTextCard('wide shot of a garden, a sign reads "OPEN"'), null);
  assert.equal(detectTextCard('empty herb garden at dawn, no people, no text'), null);
  assert.equal(detectTextCard(''), null);
});

test('the plate prompt keeps the scene, drops the lettering and rules out writing', () => {
  const plate = textCardPlatePrompt(CHAPTER);
  assert.match(plate, /^empty background plate with nothing written on it: open-air courtyard at sunrise, golden earth palette, no text, no letters/);
  assert.ok(!/Living in Rhythm|lettering|centred|banner/.test(plate));
  assert.match(textCardPlatePrompt(TITLE), /wooden study with bookshelves, warm light/);
});

test('a card is drawn by the app unless the shot asks the model to write it', () => {
  assert.equal(usesAppTextCard({ prompt: CHAPTER }), true);
  assert.equal(usesAppTextCard({ prompt: CHAPTER, textCardMode: 'model' }), false);
  assert.equal(usesAppTextCard({ prompt: 'a calm garden' }), false);
  assert.match(framePromptForShot({ prompt: CHAPTER }, CHAPTER), /^empty background plate/);
  assert.equal(framePromptForShot({ prompt: CHAPTER, textCardMode: 'model' }, CHAPTER), CHAPTER);
  assert.equal(framePromptForShot({ prompt: 'a calm garden' }, 'a calm garden'), 'a calm garden');
});

test('cards are planned for shots with a clip, and the rest are listed', () => {
  const spans = new Map([[3, { start: 24, end: 31.85 }]]);
  const { cards, noClip } = planTextCards([
    { shot: 3, prompt: TITLE }, { shot: 6, prompt: CHAPTER }, { shot: 7, prompt: 'wide shot' }, { shot: 8, prompt: CHAPTER, textCardMode: 'model' },
  ], spans);
  assert.deepEqual(cards, [{ shot: 3, text: 'Ayurveda: Beyond the Herbs', start: 24, duration: 7.85 }]);
  assert.deepEqual(noClip, [6]);
});

test('a shot that already has a picture made from the prompt as written may show the title twice', () => {
  assert.equal(titleMayBeInPicture({ prompt: 'title card, the words "X"' }), false);
  assert.equal(titleMayBeInPicture({ prompt: 'title card, the words "X"', imagePath: 'a.jpg' }), true);
  assert.equal(titleMayBeInPicture({ prompt: 'title card, the words "X"', videoPath: 'a.mp4' }), true);
  assert.equal(titleMayBeInPicture({ prompt: 'title card, the words "X"', imagePath: 'a.jpg', textCardMode: 'app' }), false);
});
