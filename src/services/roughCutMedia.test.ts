import test from 'node:test';
import assert from 'node:assert/strict';
import { roughCutShotOf } from './roughCutReplace.ts';
import { planRoughCut, shotClipMedia } from './roughCut.ts';

test('a filmed clip the library does not hold becomes a library item the rough cut can place', () => {
  const media = shotClipMedia({ shot: 12, videoUrl: 'file:///project/media/videos/storyboards/shot_12_video.mp4', description: '012 / S08-02 | 8s | WS\nSCENE 08' });
  assert.ok(media);
  assert.equal(media!.type, 'video');
  assert.equal(media!.url, 'file:///project/media/videos/storyboards/shot_12_video.mp4');
  assert.equal(roughCutShotOf(media!.id), 12);
  assert.match(media!.name, /^Shot 12: /);
  assert.equal(media!.sourceUrl, undefined);
  const plan = planRoughCut([{ label: 'Shot 12', text: '', video: { ...media!, duration: 8 }, voice: null }], { clips: true, voice: true, subtitles: false, crossFade: 0 }, 0);
  assert.equal(plan.scenes.filter((scene) => scene.video).length, 1);
});

test('a clip held as video data keeps its saved file as the source, and a shot without a clip gives nothing', () => {
  const media = shotClipMedia({ shot: 3, videoUrl: 'data:video/mp4;base64,AAAA', description: '' }, 'file:///project/media/videos/storyboards/shot_03_video.mp4');
  assert.equal(media!.sourceUrl, 'file:///project/media/videos/storyboards/shot_03_video.mp4');
  assert.equal(shotClipMedia({ shot: 4, videoUrl: null, description: 'x' }), null);
  assert.equal(shotClipMedia({ shot: 5 }), null);
});
