import test from 'node:test';
import assert from 'node:assert/strict';
import { isFinalPictureSize, projectPictures, shrunkSize } from './pictureSizing.ts';

test('a picture shrinks to the SD or HD long edge and keeps its shape', () => {
  assert.deepEqual(shrunkSize({ width: 1920, height: 1080 }, 'HD'), { width: 1280, height: 720 });
  assert.deepEqual(shrunkSize({ width: 1920, height: 1080 }, 'SD'), { width: 854, height: 480 });
  assert.deepEqual(shrunkSize({ width: 1080, height: 1920 }, 'HD'), { width: 720, height: 1280 });
});

test('a picture that is already small enough is not made larger', () => {
  assert.deepEqual(shrunkSize({ width: 640, height: 360 }, 'SD'), { width: 640, height: 360 });
  assert.deepEqual(shrunkSize({ width: 1280, height: 720 }, 'HD'), { width: 1280, height: 720 });
});

test('the project pictures are listed once each, references first', () => {
  const list = projectPictures(
    [{ name: 'Hero', imageUrl: 'a' }, { name: 'No picture' }],
    [{ shot: 1, imageUrl: 'b', startFrameUrl: 'b' }, { shot: 2, imageUrl: 'c', endFrameUrl: 'd' }],
  );
  assert.deepEqual(list.map((entry) => entry.url), ['a', 'b', 'c', 'd']);
  assert.equal(list[1].name, 'Shot 1 picture');
});

test('only the four choices are final picture sizes', () => {
  assert.ok(isFinalPictureSize('HD') && isFinalPictureSize('asMade'));
  assert.ok(!isFinalPictureSize('4K') && !isFinalPictureSize(undefined));
});
