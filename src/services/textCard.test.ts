import test from 'node:test';
import assert from 'node:assert/strict';

import { cardFromDescription, cardTextOf, detectTextCard, framePromptForShot, planTextCards, textCardPlatePrompt, titleMayBeInPicture, usesAppTextCard } from './textCard.ts';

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
  assert.equal(titleMayBeInPicture({ prompt: 'title card, the words "X"', imagePath: 'a.jpg', cardPlate: true }), false);
  assert.equal(titleMayBeInPicture({ prompt: 'title card, the words "X"', imagePath: 'a.jpg', cardPlate: false }), true);
  assert.equal(titleMayBeInPicture({ description: 'CARD: title | "X" | drawn: app', textCardMode: 'app', videoPath: 'a.mp4' }), true);
});

const WORDS_PROMPT = 'the words "Juno and the Silent Bell" in large clear lettering, centred, over a calm dawn town square, warm gold light';
const CARD_DESCRIPTION = '003 / S02-01 | 8s | WS\nSCENE 02\nCARD: title | "Juno and the Silent Bell" | drawn: video\nACTION: Title card.';

test('a card line of a package gives the card, its words and who draws them', () => {
  assert.deepEqual(cardFromDescription(CARD_DESCRIPTION), { kind: 'title', text: 'Juno and the Silent Bell', drawn: 'video' });
  assert.deepEqual(cardFromDescription('  CARD: chapter | "The Wait" | drawn: app'), { kind: 'chapter', text: 'The Wait', drawn: 'app' });
  assert.deepEqual(cardFromDescription('CARD: end'), { kind: 'end', text: '', drawn: undefined });
  assert.equal(cardFromDescription('ACTION: a card game on a table'), null);
});

test('a package card whose picture has the words (drawn: video) is not drawn by the app', () => {
  const shot = { prompt: WORDS_PROMPT, description: CARD_DESCRIPTION, textCardMode: 'model' as const };
  assert.equal(usesAppTextCard(shot), false);
  assert.deepEqual(cardTextOf(shot), { text: 'Juno and the Silent Bell' });
});

test('a package card the app draws (drawn: app) is found without a banner word in the prompt', () => {
  const shot = { prompt: 'a calm dawn town square, clear space for text', description: 'CARD: chapter | "The Wait" | drawn: app', textCardMode: 'app' as const };
  assert.equal(usesAppTextCard(shot), true);
  const plan = planTextCards([{ ...shot, shot: 7 }], new Map([[7, { start: 48, end: 56 }]]));
  assert.deepEqual(plan.cards, [{ shot: 7, text: 'The Wait', start: 48, duration: 8 }]);
});

test('a card line with no drawn value is not drawn by the app, and an end card has no words', () => {
  assert.equal(usesAppTextCard({ prompt: WORDS_PROMPT, description: 'CARD: title | "Juno and the Silent Bell"' }), false);
  assert.equal(cardTextOf({ prompt: 'calm empty square', description: 'CARD: end', textCardMode: 'app' }), null);
});

test('an end card named in the description with its words in the prompt is drawn by the app (APP-733)', () => {
  const shot = {
    description: 'End card: the calm pond at sunset with the title.',
    prompt: 'cartoon wide shot, calm pond at sunset, warm orange sky, reeds along the bank, the words The Jar That Lied in large clear lettering, centred, bright friendly style',
  };
  assert.deepEqual(cardTextOf(shot), { text: 'The Jar That Lied' });
  assert.equal(usesAppTextCard(shot), true);
  const plate = framePromptForShot(shot, shot.prompt);
  assert.match(plate, /no text, no letters/);
  assert.doesNotMatch(plate, /The Jar That Lied/);
  // The model draws it when the shot says so, and an ordinary shot is not a card.
  assert.equal(usesAppTextCard({ ...shot, textCardMode: 'model' }), false);
  assert.equal(usesAppTextCard({ description: 'Wide shot of the pond', prompt: shot.prompt }), false);
  assert.equal(usesAppTextCard({ description: 'Title card: opening', prompt: 'a pond at dawn, reeds, soft light' }), false);
  const planned = planTextCards([{ ...shot, shot: 20 }], new Map([[20, { start: 88, end: 96 }]]));
  assert.deepEqual(planned.cards, [{ shot: 20, text: 'The Jar That Lied', start: 88, duration: 8 }]);
});
