import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sceneWallCheck } from './sceneWallCheck.ts';

const wall = (enabled?: boolean) => ({ sceneWall: { reels: [], scenes: [], ...(enabled === undefined ? {} : { enabled }) } });

test('no Scene Wall in the project means off', () => {
  assert.deepEqual(sceneWallCheck({ sceneWall: null }), { on: false, text: 'Scene Wall: off, turn it on in the project' });
  assert.equal(sceneWallCheck(null).on, false);
});

test('a Scene Wall that is not marked off is on', () => {
  assert.deepEqual(sceneWallCheck(wall(true)), { on: true, text: 'Scene Wall: on' });
  assert.equal(sceneWallCheck(wall()).on, true);
});

test('a Scene Wall marked off is off', () => {
  assert.equal(sceneWallCheck(wall(false)).on, false);
});
