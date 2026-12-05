import test from 'node:test';
import assert from 'node:assert/strict';

import type { ShotPrompt } from '../types';
import {
  canSendToShot, findNodeResult, findShotForLink, linkedShotId, nodesWithMissingShot, resolveShotLink, sendResultToShot,
  shotOptionLabel, shotSourcesFor, shotSourceValue, temporaryUrlsForSend, withShotLink,
} from './nodeShotLink.ts';

const shot = (number: number, extra: Partial<ShotPrompt> = {}): ShotPrompt => ({ shot: number, shotId: `shot_${number}`, prompt: `prompt ${number}`, description: '', characters: [], environment: null, ...extra });

test('a link is set and removed without losing other params, and follows the shot id through renumbering', () => {
  const params = withShotLink({ scale: 2 }, 'shot_2');
  assert.deepEqual(params, { scale: 2, shotId: 'shot_2' });
  assert.deepEqual(withShotLink(params, null), { scale: 2 });
  assert.equal(linkedShotId(undefined), null);
  const link = resolveShotLink(params, [shot(1), { ...shot(2), shot: 7 }]);
  assert.equal(link.status === 'ok' && link.shot.shot, 7);
  assert.deepEqual(resolveShotLink(params, [shot(1)]), { status: 'missing', shotId: 'shot_2' });
  assert.deepEqual(resolveShotLink({}, [shot(1)]), { status: 'none' });
  assert.deepEqual(nodesWithMissingShot([{ id: 'a', data: { params } }, { id: 'b', data: {} }], [shot(1)]).map((node) => node.id), ['a']);
});

test('shots are found by id or number, and give their prompt or picture to the right nodes', () => {
  const shots = [shot(1, { motionPrompt: 'pan', imageUrl: 'file:///a.png' })];
  assert.equal(findShotForLink(shots, { shotId: 'shot_1' }).shot, 1);
  assert.equal(findShotForLink(shots, { shot: 1 }).shotId, 'shot_1');
  assert.throws(() => findShotForLink(shots, { shot: 9 }), /not found/);
  assert.throws(() => findShotForLink(shots, { shotId: 'gone' }), /No storyboard shot/);
  assert.deepEqual(shotSourcesFor('prompt'), ['prompt', 'motion']);
  assert.deepEqual(shotSourcesFor('imageInput'), ['picture']);
  assert.deepEqual(shotSourcesFor('video'), []);
  assert.equal(shotSourceValue(shots[0], 'motion'), 'pan');
  assert.equal(shotSourceValue(shots[0], 'picture'), 'file:///a.png');
  assert.equal(shotSourceValue(shot(2), 'picture'), '');
  assert.equal(shotOptionLabel(shot(3, { description: 'A door opens' })), 'Shot 3: A door opens');
});

test('sending a picture appends a version and selects it; nothing earlier is replaced', () => {
  const shots = [shot(1, { imageUrl: 'file:///old.png' }), shot(2)];
  const sent = sendResultToShot(shots, 'shot_1', { url: 'data:image/png;base64,AA', type: 'image', generatedBy: 'Flux' });
  assert.ok('shots' in sent);
  assert.deepEqual(sent.shots[0].imageVersions, ['file:///old.png', 'data:image/png;base64,AA']);
  assert.equal(sent.shots[0].selectedVersionIndex, 1);
  assert.equal(sent.shots[0].imageUrl, 'data:image/png;base64,AA');
  assert.equal(sent.shots[0].generatedBy, 'Flux');
  assert.equal(sent.added, true);
  assert.equal(sent.shots[1], shots[1]);
  assert.equal(shots[0].imageUrl, 'file:///old.png');
  const again = sendResultToShot(sent.shots, 'shot_1', { url: 'file:///old.png', type: 'image' });
  assert.ok('shots' in again);
  assert.equal(again.added, false);
  assert.equal(again.versionCount, 2);
  assert.equal(again.shots[0].selectedVersionIndex, 0);
});

test('a current picture that is not in the version list is kept as a version', () => {
  const sent = sendResultToShot([shot(1, { imageUrl: 'b', imageVersions: ['a'] })], 'shot_1', { url: 'c', type: 'image' });
  assert.ok('shots' in sent);
  assert.deepEqual(sent.shots[0].imageVersions, ['a', 'b', 'c']);
});

test('a video goes to the video versions and leaves the picture alone; temporary addresses get lasting copies', () => {
  const base = shot(1, { imageUrl: 'file:///p.png', videoUrl: 'blob:old' });
  assert.deepEqual(temporaryUrlsForSend(base, { url: 'blob:new', type: 'video' }), ['blob:old', 'blob:new']);
  const sent = sendResultToShot([base], 'shot_1', { url: 'blob:new', type: 'video' }, { 'blob:old': 'data:video/mp4;base64,AA', 'blob:new': 'data:video/mp4;base64,BB' });
  assert.ok('shots' in sent);
  assert.deepEqual(sent.shots[0].videoVersions, ['data:video/mp4;base64,AA', 'data:video/mp4;base64,BB']);
  assert.equal(sent.shots[0].videoUrl, 'data:video/mp4;base64,BB');
  assert.equal(sent.shots[0].selectedVideoIndex, 1);
  assert.equal(sent.shots[0].imageUrl, 'file:///p.png');
});

test('sending is refused with a reason for sound, an empty result and a missing shot', () => {
  const error = (value: ReturnType<typeof sendResultToShot>) => ('error' in value ? value.error : '');
  assert.match(error(sendResultToShot([shot(1)], 'shot_1', { url: 'a.mp3', type: 'audio' })), /picture or a video/);
  assert.match(error(sendResultToShot([shot(1)], 'shot_1', { url: '', type: 'image' })), /no result/);
  assert.match(error(sendResultToShot([shot(1)], 'shot_9', { url: 'a', type: 'image' })), /no longer in the storyboard/);
});

test('a node result comes from this session, else the saved media item, else the preview', () => {
  const media = [{ id: 'm1', type: 'image', url: 'file:///saved.png' }];
  const node = { id: 'model-1', type: 'model', data: { resultMediaId: 'm1', params: {} } };
  assert.equal(findNodeResult(node, { mediaItems: media })?.url, 'file:///saved.png');
  assert.equal(findNodeResult(node, { mediaItems: media, sessionResults: { 'model-1': { id: 'x', type: 'image', url: 'blob:fresh' } } })?.url, 'blob:fresh');
  assert.equal(findNodeResult(node, { mediaItems: media, sessionResults: { 'model-1': { id: 'm1', type: 'image', url: 'blob:fresh' } } })?.url, 'file:///saved.png');
  assert.equal(findNodeResult({ id: 'o', type: 'output', data: { params: { previewUrl: 'u', previewType: 'video' } } }, {})?.type, 'video');
  assert.equal(findNodeResult(node, {}), null);
  assert.equal(findNodeResult({ id: 'i', type: 'imageInput', data: { resultMediaId: 'm1' } }, { mediaItems: media }), null);
  assert.equal(canSendToShot('music'), false);
});
