import test from 'node:test';
import assert from 'node:assert/strict';

import { mediaForRecording, previewOnlyWarning } from './recordingOriginals.ts';

const proxy = (id: string, name: string) => ({ id, name, type: 'video', source: 'upload', url: `file:///cache/${id}.mp4`, sourceUrl: `file:///footage/${name}`, proxyPreview: true }) as never;
const clip = (id: string, mediaId: string, start: number) => ({ id, mediaId, start, end: start + 2, trackId: 'v1' }) as never;

test('a browser recording plays the original where it can, and names the files it cannot (APP-411)', async () => {
  const media = [proxy('a', 'big.mp4'), proxy('b', 'prores.mov'), proxy('c', 'unused.mp4'), proxy('d', 'later.mp4'), { id: 'e', name: 'plain.mp4', type: 'video', url: 'file:///p.mp4' } as never];
  const clips = [clip('1', 'a', 0), clip('2', 'b', 2), clip('3', 'e', 4), clip('4', 'd', 40)];
  const asked: string[] = [];
  const result = await mediaForRecording(media, clips, { start: 0, end: 6 }, async (url) => { asked.push(url); return !url.endsWith('.mov'); });
  assert.deepEqual(asked, ['file:///footage/big.mp4', 'file:///footage/prores.mov']);
  assert.deepEqual(result.previewOnly, ['prores.mov']);
  assert.equal(result.swapped, true);
  assert.deepEqual(result.timelineClips.map((c) => c.mediaId), ['a::original', 'b', 'e', 'd']);
  assert.equal(result.mediaItems.find((item) => item.id === 'a::original')?.url, 'file:///footage/big.mp4');
  assert.equal(result.mediaItems.find((item) => item.id === 'a')?.url, 'file:///cache/a.mp4');
  assert.match(previewOnlyWarning(result.previewOnly), /prores\.mov.*FFmpeg export/);
});

test('without proxy-backed clips nothing changes', async () => {
  const media = [{ id: 'e', name: 'plain.mp4', type: 'video', url: 'file:///p.mp4' } as never];
  const clips = [clip('3', 'e', 0)];
  const result = await mediaForRecording(media, clips, { start: 0, end: 2 }, async () => { throw new Error('not asked'); });
  assert.equal(result.mediaItems, media);
  assert.equal(result.timelineClips, clips);
  assert.equal(result.swapped, false);
});
