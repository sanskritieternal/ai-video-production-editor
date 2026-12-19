// HappyWan on fal (plan 100, Stage 0b). The request fields come from fal's own OpenAPI schema for alibaba/happy-wan (read 2026-12-19).
// The body is built by a pure function, so nothing leaves the computer and nothing is billed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogRequestInput, getFalVideoCatalogEntry, pickCatalogAspect, pickCatalogDuration } from './falVideoCatalog.ts';

const entry = getFalVideoCatalogEntry('happy-wan-fal');

test('HappyWan catalog entry matches the fal schema', () => {
  assert.ok(entry);
  assert.equal(entry.paths.text, 'alibaba/happy-wan/text-to-video');
  assert.equal(entry.paths.image, 'alibaba/happy-wan/image-to-video');
  assert.equal(entry.imageField, 'start_image_url');
  assert.equal(entry.endField, 'end_image_url');
  assert.deepEqual(entry.resolutions, ['480p', '720p', '1080p']);
  assert.equal(entry.defaultResolution, '1080p');
  assert.equal(entry.audioField?.name, 'audio');
  assert.ok(Math.min(...entry.durations) >= 2 && Math.max(...entry.durations) === 45, 'fal allows 2 to 45 seconds');
  assert.equal(pickCatalogDuration(entry, 100), 45);
  assert.equal(pickCatalogDuration(entry, 1), 2);
  assert.equal(pickCatalogAspect(entry, '21:9'), '21:9');
});

test('HappyWan request bodies carry only the documented fields', () => {
  assert.ok(entry);
  const text = buildCatalogRequestInput(entry, 'a long take', { duration: 45, aspectRatio: '16:9', resolution: '720p', audio: false });
  assert.equal(text.prompt, 'a long take');
  assert.equal(text.duration, 45);
  assert.equal(text.resolution, '720p');
  assert.equal(text.audio, false);
  assert.equal(text.aspect_ratio, '16:9');
  const image = buildCatalogRequestInput(entry, 'move', { imageUri: 'data:image/png;base64,AAAA', endImageUri: 'data:image/png;base64,BBBB', duration: 8 });
  assert.equal(image.start_image_url, 'data:image/png;base64,AAAA');
  assert.equal(image.end_image_url, 'data:image/png;base64,BBBB');
  assert.equal(image.duration, 8);
});
