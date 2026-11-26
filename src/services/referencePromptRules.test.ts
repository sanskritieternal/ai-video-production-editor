import assert from 'node:assert/strict';
import test from 'node:test';
import { baseImageForRegeneration, EMPTY_PLACE_RULE, OBJECT_ONLY_RULE, ONE_CHARACTER_RULE, peopleRuleFor, forObjectPicture, withoutTextCues } from './referencePromptRules.ts';

const base = { name: 'x', prompt: '', description: '' };

test('a character reference gets the one-character rule', () => {
  assert.equal(peopleRuleFor({ ...base, type: 'character' }), ONE_CHARACTER_RULE);
});

test('a prop or product reference gets the object-only rule', () => {
  assert.equal(peopleRuleFor({ ...base, type: 'prop', prompt: 'small bright brass handbell with a wooden handle' }), OBJECT_ONLY_RULE);
  assert.equal(peopleRuleFor({ ...base, type: 'product', description: 'a steel water bottle' }), OBJECT_ONLY_RULE);
});

test('a prop meant to be shown with a person gets no rule', () => {
  assert.equal(peopleRuleFor({ ...base, type: 'prop', prompt: 'a gold necklace worn by a model' }), '');
  assert.equal(peopleRuleFor({ ...base, type: 'prop', description: 'a lantern held in one hand' }), '');
});

test('an environment reference shows the empty place, unless it is described as busy', () => {
  assert.equal(peopleRuleFor({ ...base, type: 'environment', prompt: 'a crowded market square' }), '');
  assert.equal(peopleRuleFor({ ...base, type: 'environment', prompt: 'interior of a stone clock tower bell room' }), EMPTY_PLACE_RULE);
});

test('Generate again hands over the old picture; Start over from the text hands over nothing', () => {
  assert.equal(baseImageForRegeneration('data:image/jpeg;base64,AAAA'), 'data:image/jpeg;base64,AAAA');
  assert.equal(baseImageForRegeneration('data:image/jpeg;base64,AAAA', true), undefined);
  assert.equal(baseImageForRegeneration(null), undefined);
  assert.equal(baseImageForRegeneration('', false), undefined);
});

test('a prompt or style line for an object keeps the look, drops the word family and the parts about people', () => {
  const line = 'polished 3D family animation look, rounded appealing characters with large expressive eyes, soft subsurface skin, detailed fabric, warm cinematic lighting, shallow depth of field; butter-yellow, sky-blue and peach palette';
  assert.equal(forObjectPicture(line), 'polished 3D animation look, warm cinematic lighting, shallow depth of field, butter-yellow, sky-blue and peach palette');
  assert.equal(forObjectPicture('small bright brass handbell with a wooden handle, polished 3D family animation look'), 'small bright brass handbell with a wooden handle, polished 3D animation look');
  assert.equal(forObjectPicture(''), '');
  assert.equal(forObjectPicture('flat vector cartoon look, bold simple shapes'), 'flat vector cartoon look, bold simple shapes');
});

test('the look notes of the Juno film, as put on a picture of an object and of a character', () => {
  const world = 'Polished 3D family animation; butter yellow, sky blue and peach; soft morning sun and dusty sunbeams; rounded shapes; bronze, brass and copper; nothing scary, no dark shadows, no violence, no text in the picture except the title card, Gentle family adventure, Gentle, curious, warm';
  assert.equal(forObjectPicture(world), 'Polished 3D animation, butter yellow, sky blue and peach, soft morning sun and dusty sunbeams, rounded shapes, bronze, brass and copper, Gentle, curious, warm');
  assert.equal(withoutTextCues(world), 'Polished 3D family animation, butter yellow, sky blue and peach, soft morning sun and dusty sunbeams, rounded shapes, bronze, brass and copper, nothing scary, no dark shadows, no violence, Gentle family adventure, Gentle, curious, warm');
});
