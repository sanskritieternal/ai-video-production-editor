import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem, TimelineClip } from '../types.ts';
import { bindSessionMediaForExport, isInPageAddress, resetSessionMediaCache, type SessionMediaCollector } from './exportSessionMedia.ts';

const voice = (id: string, url: string, extra: Partial<MediaItem> = {}): MediaItem => ({
  id, name: `${id}.mp3`, type: 'audio', source: 'generated', generatedBy: 'Edge voice', duration: 2, url, ...extra,
});
const clip = (id: string, mediaId: string, extra: Partial<TimelineClip> = {}): TimelineClip => ({
  id, mediaId, trackId: 'A1', start: 0, end: 2, duration: 2, sourceIn: 0, sourceOut: 2, ...extra,
} as TimelineClip);

const recorder = () => {
  const calls: string[] = [];
  const collect: SessionMediaCollector = async ({ item }) => {
    calls.push(item.id);
    return { url: `file:///F:/project/media/audio/${item.id}.mp3` };
  };
  return { calls, collect };
};

test('a voice_speak sound (blob: address) gets its file address before export (APP-950)', async () => {
  resetSessionMediaCache();
  const { calls, collect } = recorder();
  const project = { timelineClips: [clip('c1', 'v1')], mediaItems: [voice('v1', 'blob:app://abc')] };
  const bound = await bindSessionMediaForExport('F:/project', project, collect);
  assert.deepEqual(calls, ['v1']);
  assert.equal(bound.mediaItems[0].url, 'file:///F:/project/media/audio/v1.mp3');
  assert.equal(project.mediaItems[0].url, 'blob:app://abc', 'the page state is not changed');
});

test('a data: sound is bound as well, a file: one and an unused one are left alone', async () => {
  resetSessionMediaCache();
  const { calls, collect } = recorder();
  const project = {
    timelineClips: [clip('c1', 'v1'), clip('c2', 'v2'), clip('c3', 'v4', { disabled: true })],
    mediaItems: [voice('v1', 'data:audio/mpeg;base64,AAAA'), voice('v2', 'file:///F:/project/media/audio/v2.mp3'), voice('v3', 'blob:app://unused'), voice('v4', 'blob:app://disabled')],
  };
  const bound = await bindSessionMediaForExport('F:/project', project, collect);
  assert.deepEqual(calls, ['v1']);
  assert.equal(bound.mediaItems[0].url.startsWith('file:///'), true);
  assert.equal(bound.mediaItems[1].url, 'file:///F:/project/media/audio/v2.mp3');
  assert.equal(bound.mediaItems[2].url, 'blob:app://unused');
  assert.equal(bound.mediaItems[3].url, 'blob:app://disabled');
});

test('a second export does not write the sound again', async () => {
  resetSessionMediaCache();
  const { calls, collect } = recorder();
  const project = { timelineClips: [clip('c1', 'v1')], mediaItems: [voice('v1', 'blob:app://abc')] };
  await bindSessionMediaForExport('F:/project', project, collect);
  const again = await bindSessionMediaForExport('F:/project', project, collect);
  assert.deepEqual(calls, ['v1']);
  assert.equal(again.mediaItems[0].url, 'file:///F:/project/media/audio/v1.mp3');
});

test('a sound that cannot be written stays as it was, so the export check names it', async () => {
  resetSessionMediaCache();
  const project = { timelineClips: [clip('c1', 'v1')], mediaItems: [voice('v1', 'blob:app://abc')] };
  const bound = await bindSessionMediaForExport('F:/project', project, async () => { throw new Error('disk full'); });
  assert.equal(bound, project);
});

test('an item that already has a saved path is not written again', async () => {
  resetSessionMediaCache();
  const { calls, collect } = recorder();
  const project = { timelineClips: [clip('c1', 'v1')], mediaItems: [voice('v1', 'blob:app://abc', { path: 'media/audio/v1.mp3' } as Partial<MediaItem>)] };
  const bound = await bindSessionMediaForExport('F:/project', project, collect);
  assert.equal(calls.length, 0);
  assert.equal(bound, project);
});

test('44 voice lines are all bound', async () => {
  resetSessionMediaCache();
  const { calls, collect } = recorder();
  const ids = Array.from({ length: 44 }, (_, i) => `v${i}`);
  const project = { timelineClips: ids.map((id) => clip(`c-${id}`, id)), mediaItems: ids.map((id) => voice(id, `blob:app://${id}`)) };
  const bound = await bindSessionMediaForExport('F:/project', project, collect);
  assert.equal(calls.length, 44);
  assert.ok(bound.mediaItems.every((item) => item.url.startsWith('file:///')));
});

test('isInPageAddress', () => {
  assert.equal(isInPageAddress('blob:app://x'), true);
  assert.equal(isInPageAddress('data:audio/mpeg;base64,AA'), true);
  assert.equal(isInPageAddress('file:///F:/a.mp3'), false);
  assert.equal(isInPageAddress(undefined), false);
});
