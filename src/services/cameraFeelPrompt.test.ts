import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMERA_FEEL_OPTIONS, FOCUS_OPTIONS, GENRE_FEEL_SUGGESTIONS, PACE_OPTIONS, STABILITY_OPTIONS, getCameraFeelOption, suggestCameraFeelForGenre } from '../data/cameraFeel.ts';
import { applyCameraFeelLine, applyCameraFeelToPrompt, cameraFeelLine, cameraFeelLinesForShot, stripCameraFeelLines } from './cameraFeelPrompt.ts';

test('option lists have the expected sizes, unique ids and an Auto entry first', () => {
  assert.equal(FOCUS_OPTIONS.length, 7);
  assert.equal(STABILITY_OPTIONS.length, 6);
  assert.equal(PACE_OPTIONS.length, 7);
  for (const list of Object.values(CAMERA_FEEL_OPTIONS)) {
    assert.equal(list[0].id, 'none');
    assert.equal(list[0].prompt, '');
    assert.equal(new Set(list.map((o) => o.id)).size, list.length);
    for (const option of list.slice(1)) assert.ok(option.prompt.length > 5 && option.label);
  }
  assert.ok(getCameraFeelOption('focus', 'rack-subject')?.note);
  assert.equal(getCameraFeelOption('focus', 'nope'), undefined);
});

test('a choice is added as its own line and a later choice replaces it', () => {
  const a = applyCameraFeelLine('A woman walks.', 'pace', 'slow');
  assert.equal(a, `A woman walks.\n${cameraFeelLine('pace', 'the camera moves slowly')}`);
  const b = applyCameraFeelLine(a, 'pace', 'brisk');
  assert.equal(b, 'A woman walks.\nCamera pace: the camera moves briskly.');
  assert.equal(applyCameraFeelLine(b, 'pace', 'none'), 'A woman walks.');
  assert.equal(applyCameraFeelLine('', 'focus', 'deep'), 'Focus: deep focus, foreground and background both sharp.');
});

test('the three controls do not touch each other, and the movement line stays', () => {
  let text = 'Pan across the room.\nCamera movement: slow dolly in.';
  text = applyCameraFeelLine(text, 'focus', 'shallow');
  text = applyCameraFeelLine(text, 'stability', 'gimbal');
  text = applyCameraFeelLine(text, 'pace', 'slow');
  text = applyCameraFeelLine(text, 'stability', 'locked');
  assert.equal(text.split('\n').length, 5);
  assert.ok(text.includes('Camera movement: slow dolly in.'));
  assert.ok(text.includes('Camera stability: locked-off camera on a tripod'));
  assert.ok(!text.includes('gimbal'));
});

test('lines the user typed are never removed', () => {
  const typed = 'Focus: I want the lamp sharp.\nCamera pace: whatever feels right.\nCamera stability: my own words.';
  for (const kind of ['focus', 'stability', 'pace'] as const) assert.equal(stripCameraFeelLines(typed, kind), typed);
  assert.equal(applyCameraFeelLine(typed, 'focus', 'none'), typed);
  const withMine = applyCameraFeelLine(typed, 'focus', 'deep');
  assert.ok(withMine.startsWith(typed));
});

test('a phrase the text already says is not added twice, and matching ignores case and spacing', () => {
  const text = 'The camera moves slowly through the hall.';
  assert.equal(applyCameraFeelLine(text, 'pace', 'slow'), text);
  assert.equal(stripCameraFeelLines('  camera  pace: THE CAMERA MOVES SLOWLY  ', 'pace'), '');
});

test('applyCameraFeelToPrompt applies the saved fields and is idempotent; Auto fields add nothing', () => {
  const fields = { focusStyle: 'held', cameraStability: 'subtle-handheld', cameraPace: 'steady' };
  const once = applyCameraFeelToPrompt('A man waits.', fields);
  assert.equal(once.split('\n').length, 4);
  assert.equal(applyCameraFeelToPrompt(once, fields), once);
  assert.equal(applyCameraFeelToPrompt('A man waits.', {}), 'A man waits.');
  assert.equal(applyCameraFeelToPrompt('A man waits.', { focusStyle: 'none', cameraPace: 'unknown' }), 'A man waits.');
  assert.equal(cameraFeelLinesForShot(fields).length, 3);
  assert.deepEqual(cameraFeelLinesForShot({}), []);
});

test('pace phrases describe the camera, not playback speed', () => {
  for (const option of PACE_OPTIONS.slice(1)) {
    assert.match(option.prompt, /camera/);
    assert.doesNotMatch(option.prompt, /slow motion|playback|time-?lapse|speed ramp/i);
  }
});

test('genre suggestions point at real options and match by chip name', () => {
  for (const family of GENRE_FEEL_SUGGESTIONS) {
    assert.ok(getCameraFeelOption('pace', family.pace), family.family);
    assert.ok(getCameraFeelOption('stability', family.stability), family.family);
  }
  const pick = (genre: string) => suggestCameraFeelForGenre(genre);
  assert.deepEqual([pick('Gothic horror')?.pace, pick('Gothic horror')?.stability], ['slow', 'subtle-handheld']);
  assert.deepEqual([pick('Action thriller')?.pace, pick('Action thriller')?.stability], ['brisk', 'strong-handheld']);
  assert.deepEqual([pick('Documentary explainer')?.pace, pick('Documentary explainer')?.stability], ['steady', 'gimbal']);
  assert.deepEqual([pick('Meditation and relaxation')?.pace, pick('Meditation and relaxation')?.stability], ['very-slow', 'locked']);
  assert.equal(pick("Children's bedtime story")?.family, 'children');
  assert.equal(pick('Nature documentary')?.family, 'nature');
  assert.equal(pick('True crime documentary')?.family, 'documentary');
  assert.equal(pick('Cyberpunk, Noir crime')?.chip, 'Cyberpunk');
  assert.equal(pick(''), undefined);
  assert.equal(pick(undefined), undefined);
  assert.equal(pick('Zzz unknown'), undefined);
});
