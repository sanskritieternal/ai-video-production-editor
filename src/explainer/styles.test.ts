import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPLAINER_STYLES, checkExplainerStyle, getExplainerStyle, picturePrompt } from './styles.ts';
import { CAPTION_STYLES } from '../captionStyles/captionStyles.ts';

const CAPTION_IDS = CAPTION_STYLES.map((style) => style.id);

test('the shipped styles are two whiteboard and chalkboard looks, each complete, with unique ids and real caption looks', () => {
  assert.deepEqual(EXPLAINER_STYLES.map((style) => style.id), ['doodle-explainer', 'chalkboard']);
  assert.equal(new Set(EXPLAINER_STYLES.map((style) => style.id)).size, EXPLAINER_STYLES.length);
  assert.deepEqual(EXPLAINER_STYLES.map((style) => style.board), ['whiteboard', 'chalkboard']);
  for (const style of EXPLAINER_STYLES) assert.deepEqual(checkExplainerStyle(style, CAPTION_IDS), [], style.id);
});

test('the board colours differ between the styles: a light board and a dark one', () => {
  const light = getExplainerStyle('doodle-explainer');
  const dark = getExplainerStyle('chalkboard');
  const luminance = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };
  assert.ok(luminance(light.boardColour) > 200);
  assert.ok(luminance(dark.boardColour) < 80);
});

test('the picture request puts the style\'s words first and what the scene shows after them, and says there is no text and no artist', () => {
  const style = getExplainerStyle('chalkboard');
  const prompt = picturePrompt(style, '  A  plant\ngrowing toward the sun ');
  assert.ok(prompt.startsWith(style.picturePromptPrefix));
  assert.ok(prompt.endsWith('A plant growing toward the sun'));
  for (const one of EXPLAINER_STYLES) {
    assert.match(one.picturePromptPrefix, /no text/);
    assert.match(one.picturePromptPrefix, /plain pure (white|black) background/);
    assert.doesNotMatch(one.picturePromptPrefix, /in the style of|by [A-Z][a-z]+ [A-Z]/, 'no artist is named');
  }
});

test('an unknown style falls back to the first one, and a half filled-in style is reported', () => {
  assert.equal(getExplainerStyle('nope').id, 'doodle-explainer');
  const bad = { ...EXPLAINER_STYLES[0], id: 'Bad Id', name: ' ', boardColour: 'white', picturePromptPrefix: 'Draw this', captionStyleId: 'missing', bestFor: '' };
  const problems = checkExplainerStyle(bad, CAPTION_IDS).join(' | ');
  for (const part of ['id must be', 'name is empty', 'best for', 'boardColour', 'no text', 'colon', 'caption look "missing"']) assert.ok(problems.includes(part), part);
});
