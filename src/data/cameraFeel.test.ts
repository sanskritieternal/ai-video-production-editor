import test from 'node:test';
import assert from 'node:assert/strict';
import { BEHAVIOR_FEEL_SUGGESTIONS, getCameraFeelOption, suggestCameraFeelForBehavior, suggestCameraFeelForGenre } from './cameraFeel.ts';

test('every Creative DNA camera behaviour suggests a stability and pace that exist (audit B-017)', () => {
  for (const [behavior, hit] of Object.entries(BEHAVIOR_FEEL_SUGGESTIONS)) {
    assert.ok(getCameraFeelOption('stability', hit.stability), `${behavior}: stability ${hit.stability}`);
    assert.ok(getCameraFeelOption('pace', hit.pace), `${behavior}: pace ${hit.pace}`);
    assert.equal(suggestCameraFeelForBehavior(behavior)?.stability, hit.stability);
  }
  assert.equal(suggestCameraFeelForBehavior('aggressive')?.stability, 'strong-handheld');
  assert.equal(suggestCameraFeelForBehavior('locked')?.stability, 'locked');
  assert.equal(suggestCameraFeelForBehavior('nonsense'), undefined);
  assert.equal(suggestCameraFeelForBehavior(undefined), undefined);
});

test('a genre suggestion still comes first and the behaviour fills in when the genre gives none', () => {
  assert.ok(suggestCameraFeelForGenre('Action thriller'));
  assert.equal(suggestCameraFeelForGenre('something unclassifiable'), undefined);
  const chosen = suggestCameraFeelForGenre('something unclassifiable') ?? suggestCameraFeelForBehavior('handheld');
  assert.equal(chosen?.stability, 'subtle-handheld');
});
