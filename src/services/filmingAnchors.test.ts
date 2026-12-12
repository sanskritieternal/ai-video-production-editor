import test from 'node:test';
import assert from 'node:assert/strict';
import { continuityAnchorSentence, isCardShot, stripContinuityAnchors } from './filmingAnchors.ts';

const STORED = 'Locked camera, the text stays still and fully visible. Continuity anchors: preserve Shot 29, Manuscript Study — Day, Five Elements Studio — Day, Sage Garden — Dusk across the shot. Audio: quiet natural ambience only. Avoid: movement, speech.';

test('an earlier anchors sentence is taken out of a stored motion prompt', () => {
  assert.equal(stripContinuityAnchors(STORED), 'Locked camera, the text stays still and fully visible. Audio: quiet natural ambience only. Avoid: movement, speech.');
  assert.equal(stripContinuityAnchors('Slow push. Continuity anchors: preserve The Hearth Keeper across the shot.'), 'Slow push.');
  assert.equal(stripContinuityAnchors('Slow push toward the plate.'), 'Slow push toward the plate.');
  assert.equal(stripContinuityAnchors(undefined), '');
  // twice: a prompt that was saved and reused kept growing
  assert.ok(!/Continuity anchors/i.test(stripContinuityAnchors(`${STORED} Continuity anchors: preserve Shot 30 across the shot.`)));
});

test('card shots are found from the card line or a banner prompt', () => {
  assert.equal(isCardShot({ description: 'SCENE 26\nCARD: chapter | "What the Texts Cannot Tell Us" | drawn: video\nACTION: x' }), true);
  assert.equal(isCardShot({ prompt: 'chapter banner, the words "One Fire, Many Roles" in large clear lettering' }), true);
  assert.equal(isCardShot({ prompt: 'wide shot, the Hearth Keeper beside a clay hearth', description: 'ACTION: she sits' }), false);
});

test('the anchor sentence names nothing and is left out for cards and when nothing matched', () => {
  const plain = { prompt: 'medium shot, the Hearth Keeper beside a table', description: 'ACTION: she stands' };
  const sentence = continuityAnchorSentence(3, plain);
  // Never "people": in a cartoon project the word pulled clips toward real people (plan 52, P0-3).
  assert.equal(sentence, 'Keep the same characters, place and objects as in the reference images.');
  assert.ok(!/shot \d|study|kitchen|garden/i.test(sentence));
  assert.equal(continuityAnchorSentence(0, plain), '');
  assert.equal(continuityAnchorSentence(3, { description: 'CARD: title | "Agni" | drawn: video' }), '');
});
