import test from 'node:test';
import assert from 'node:assert/strict';
import { FAL_VIDEO_CATALOG, getFalVideoCatalogEntry, pickCatalogAspect, pickCatalogDuration } from './falVideoCatalog.ts';

// Audit D-007: the catalog is declarative data, so a wrong entry only shows up as a failed paid request. These checks catch the usual slips.

test('every fal video catalog entry is complete and consistent', () => {
  assert.ok(FAL_VIDEO_CATALOG.length >= 8);
  assert.equal(new Set(FAL_VIDEO_CATALOG.map((entry) => entry.id)).size, FAL_VIDEO_CATALOG.length, 'duplicate id');
  for (const entry of FAL_VIDEO_CATALOG) {
    assert.ok(entry.label.trim() && entry.goodFor.trim(), entry.id);
    assert.ok(entry.paths.text || entry.paths.image, `${entry.id} has no endpoint`);
    for (const path of [entry.paths.text, entry.paths.image]) if (path) assert.match(path, /^[a-z0-9._-]+(\/[a-z0-9._-]+)+$/i, `${entry.id}: ${path}`);
    assert.ok(entry.aspectRatios.length > 0, entry.id);
    assert.ok(entry.costPerSecond > 0 && entry.costPerSecond < 5, `${entry.id} price per second`);
    if (!entry.noDuration) {
      assert.ok(entry.durations.length > 0, entry.id);
      assert.ok(entry.durations.includes(entry.defaultDuration), `${entry.id}: default duration ${entry.defaultDuration} is not offered`);
    }
    if (entry.resolutions?.length) assert.ok(entry.defaultResolution && entry.resolutions.includes(entry.defaultResolution), `${entry.id}: default resolution`);
    if (entry.endField) assert.notEqual(entry.endField, entry.imageField, entry.id);
  }
});

test('pickCatalogAspect and pickCatalogDuration always return something the endpoint accepts', () => {
  for (const entry of FAL_VIDEO_CATALOG) {
    for (const requested of ['16:9', '9:16', '1:1', '4:3', '21:9', undefined, 'nonsense']) {
      assert.ok(entry.aspectRatios.includes(pickCatalogAspect(entry, requested)), `${entry.id} ${requested}`);
    }
    if (!entry.noDuration) for (const seconds of [undefined, 0, 1, 5, 6, 8, 12, 60]) assert.ok(entry.durations.includes(pickCatalogDuration(entry, seconds)), `${entry.id} ${seconds}`);
  }
  assert.equal(getFalVideoCatalogEntry('no-such-model'), null);
});
