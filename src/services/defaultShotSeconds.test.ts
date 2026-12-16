import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultShotSeconds } from './defaultShotSeconds.ts';

const veo = { supported: true, options: [4, 6, 8], fallback: 8 };

test('defaultShotSeconds: project shot length snaps to the model options (APP-933)', () => {
  assert.equal(defaultShotSeconds(veo, 6), 6);
  assert.equal(defaultShotSeconds(veo, 3), 4);
  assert.equal(defaultShotSeconds(veo, 15), 8);
});
test('defaultShotSeconds: model default is used when the project has none', () => {
  assert.equal(defaultShotSeconds(veo, null, 8), 8);
  assert.equal(defaultShotSeconds(veo, undefined, 5), 4);
  assert.equal(defaultShotSeconds(veo), 8);
});
test('defaultShotSeconds: project beats model default', () => {
  assert.equal(defaultShotSeconds(veo, 4, 8), 4);
});
test('defaultShotSeconds: fixed-length model keeps its own length', () => {
  assert.equal(defaultShotSeconds({ supported: false, options: [5], fallback: 5 }, 8, 8), 5);
});
test('defaultShotSeconds: bad project value is ignored', () => {
  assert.equal(defaultShotSeconds(veo, 0, 6), 6);
  assert.equal(defaultShotSeconds(veo, NaN), 8);
});
test('defaultShotSeconds: the user default for the model beats the project and the model default', () => {
  assert.equal(defaultShotSeconds(veo, 8, 8, 4), 4);
  assert.equal(defaultShotSeconds(veo, 8, 8, 5), 4);
  assert.equal(defaultShotSeconds(veo, 4, 8, 0), 4, 'a zero user default is ignored');
  assert.equal(defaultShotSeconds({ supported: false, options: [5], fallback: 5 }, 8, 8, 4), 5, 'fixed models ignore it');
});
