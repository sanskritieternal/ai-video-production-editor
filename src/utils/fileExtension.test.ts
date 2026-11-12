import test from 'node:test';
import assert from 'node:assert/strict';
import { getFileExtension } from './fileExtension.ts';

test('display names ending in dots use the MIME/type fallback', () => {
  for (const name of ['Shot 11: 011 / S01-11 | 01:20...', 'Shot.', 'Shot', 'Shot.???']) {
    assert.equal(getFileExtension(name), undefined);
  }
});

test('real file extensions are normalized and preserved', () => {
  assert.equal(getFileExtension('Reference.PNG'), 'png');
  assert.equal(getFileExtension('My.clip.MP4'), 'mp4');
  assert.equal(getFileExtension('Dialogue.webm'), 'webm');
});
