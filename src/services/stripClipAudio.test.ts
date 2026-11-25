import test from 'node:test';
import assert from 'node:assert/strict';

import { clipVersionsOf, relativeClipPath, savedClipFileUrl, savedClipPathForShot } from './stripClipAudio.ts';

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

test('a shot filmed again is saved under a numbered name, and the clip in use is the numbered one', () => {
  assert.equal(savedClipPathForShot(3), 'media/videos/storyboards/shot_03_video.mp4');
  assert.equal(savedClipPathForShot(3, { count: 1 }), 'media/videos/storyboards/shot_03_video.mp4');
  assert.equal(savedClipPathForShot(3, { count: 3 }), 'media/videos/storyboards/shot_03_video_v3.mp4');
  assert.equal(savedClipPathForShot(3, { count: 3, selected: 1 }), 'media/videos/storyboards/shot_03_video_v2.mp4');
  assert.equal(savedClipPathForShot(3, { count: 2, selected: 9 }), 'media/videos/storyboards/shot_03_video_v2.mp4');
  assert.equal(savedClipFileUrl('F:/qa/p', 3, { count: 2 }), 'file:///F:/qa/p/media/videos/storyboards/shot_03_video_v2.mp4');
  assert.equal(relativeClipPath('F:/qa/p', 'data:video/mp4;base64,AAAA', 3, { count: 2 }), 'media/videos/storyboards/shot_03_video_v2.mp4');
});

test('the versions of a shot count the saved clips and the one in use, but not blob addresses', () => {
  const fresh = 'data:video/mp4;base64,BBBB';
  assert.deepEqual(clipVersionsOf({ videoUrl: fresh }), { count: 1, selected: undefined });
  assert.deepEqual(clipVersionsOf({ videoUrl: fresh, videoVersions: ['file:///a/v1.mp4', fresh] }), { count: 2, selected: undefined });
  assert.deepEqual(clipVersionsOf({ videoUrl: fresh, videoVersions: ['file:///a/v1.mp4', 'blob:http://x/1'], selectedVideoIndex: 0 }), { count: 2, selected: 0 });
});
