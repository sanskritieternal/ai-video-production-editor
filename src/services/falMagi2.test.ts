// MAGI-2 on fal (APP-711). The request fields come from fal's public pages for sand-ai/magi-2; no paid call was ever made.
// The body is built by a pure function, so nothing leaves the computer and nothing is billed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogRequestInput, getFalVideoCatalogEntry, pickCatalogAspect, pickCatalogDuration } from './falVideoCatalog.ts';

const entry = getFalVideoCatalogEntry('magi-2-fal');

test('MAGI-2 catalog entry matches the fal pages', () => {
  assert.ok(entry);
  assert.equal(entry.paths.text, 'sand-ai/magi-2/text-to-video');
  assert.equal(entry.paths.image, 'sand-ai/magi-2/image-to-video');
  assert.equal(entry.imageField, 'image_url');
  assert.equal(entry.endField, 'end_image_url');
  assert.deepEqual([...entry.aspectRatios].sort(), ['1:1', '16:9', '21:9', '3:4', '4:3', '9:16'].sort());
  assert.equal(entry.resolutions, undefined, 'MAGI-2 has no resolution input (1080p fixed)');
  assert.equal(entry.audioField?.name, 'generate_audio');
  assert.ok(Math.min(...entry.durations) >= 4 && Math.max(...entry.durations) <= 30);
  assert.equal(pickCatalogDuration(entry, 100), 30);
  assert.equal(pickCatalogDuration(entry, 1), 4);
  assert.equal(pickCatalogAspect(entry, '21:9'), '21:9');
});

test('MAGI-2 request bodies carry only the documented fields', () => {
  assert.ok(entry);
  assert.deepEqual(buildCatalogRequestInput(entry, 'a long take', { duration: 12, aspectRatio: '21:9', audio: false }),
    { prompt: 'a long take', aspect_ratio: '21:9', duration: 12, generate_audio: false });
  const image = buildCatalogRequestInput(entry, 'move', { imageUri: 'data:image/png;base64,AAAA', endImageUri: 'data:image/png;base64,BBBB', duration: 5, aspectRatio: '9:16' });
  assert.deepEqual(image, { prompt: 'move', image_url: 'data:image/png;base64,AAAA', end_image_url: 'data:image/png;base64,BBBB', aspect_ratio: '9:16', duration: 5, generate_audio: true });
  assert.equal(image.resolution, undefined);
});

test('MAGI-2 reference-to-video body carries only the published fields (fal llms.txt, 2026-12-14)', async () => {
  const { buildMagi2ReferenceInput, MAGI2_REFERENCE_ENDPOINT } = await import('./falMagi2Reference.ts');
  assert.equal(MAGI2_REFERENCE_ENDPOINT, 'sand-ai/magi-2/reference-to-video');
  assert.deepEqual(buildMagi2ReferenceInput(' a dance ', { imageUrls: ['https://a/1.png'], videoUrls: ['https://a/1.mp4'], audioUrls: ['https://a/1.mp3'], duration: 99, aspectRatio: '2:1', audio: false, seed: 5 }),
    { prompt: 'a dance', reference_image_urls: ['https://a/1.png'], reference_video_urls: ['https://a/1.mp4'], reference_audio_urls: ['https://a/1.mp3'], aspect_ratio: '16:9', duration: 30, generate_audio: false, seed: 5 });
  assert.deepEqual(buildMagi2ReferenceInput('', { imageUrls: ['u'] }), { reference_image_urls: ['u'], aspect_ratio: '16:9', duration: 5, generate_audio: true });
  assert.throws(() => buildMagi2ReferenceInput('  '), /needs a prompt or at least one reference/);
  assert.throws(() => buildMagi2ReferenceInput('x', { imageUrls: Array(11).fill('u') }), /at most 10/);
  assert.throws(() => buildMagi2ReferenceInput('x', { videoUrls: Array(6).fill('u') }), /at most 5/);
  assert.equal(buildMagi2ReferenceInput('x', { seed: 4294967296 }).seed, undefined);
});
