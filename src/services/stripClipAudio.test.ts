import test from 'node:test';
import assert from 'node:assert/strict';

import { relativeClipPath, savedClipFileUrl } from './stripClipAudio.ts';

test('a clip address inside the project becomes a relative path', () => {
  assert.equal(relativeClipPath('F:\\qa\\project', 'file:///F:/qa/project/media/videos/shot_06_video.mp4?v=2'), 'media/videos/shot_06_video.mp4');
  assert.equal(relativeClipPath('/home/me/p', 'file:///home/me/p/media/a%20b.mp4'), 'media/a b.mp4');
  assert.equal(relativeClipPath('F:/qa/project/', 'F:\\qa\\project\\media\\x.mp4'), 'media/x.mp4');
});

test('addresses outside the project or on the web give nothing', () => {
  assert.equal(relativeClipPath('F:/qa/project', 'file:///F:/other/x.mp4'), null);
  assert.equal(relativeClipPath('F:/qa/project', 'https://cdn.example/x.mp4'), null);
  assert.equal(relativeClipPath('F:/qa/project', 'data:video/mp4;base64,AAAA'), null);
  assert.equal(relativeClipPath('F:/qa/project', 'data:image/png;base64,AAAA', 3), null);
  assert.equal(relativeClipPath(null, 'file:///x.mp4'), null);
  assert.equal(relativeClipPath('F:/qa/project', undefined), null);
});

test('a clip that was just filmed (still a data address) is read from the file the project saves it as', () => {
  assert.equal(relativeClipPath('F:/qa/project', 'data:video/mp4;base64,AAAA', 3), 'media/videos/storyboards/shot_03_video.mp4');
  assert.equal(relativeClipPath('F:/qa/project', 'data:video/mp4;base64,AAAA', 12), 'media/videos/storyboards/shot_12_video.mp4');
  assert.equal(relativeClipPath('F:/qa/project', 'data:video/mp4;base64,AAAA'), null);
});

test('a just-filmed clip has a file address for the exporter', () => {
  assert.equal(savedClipFileUrl('F:\\qa\\my project', 3), 'file:///F:/qa/my%20project/media/videos/storyboards/shot_03_video.mp4');
  assert.equal(savedClipFileUrl(null, 3), undefined);
});
