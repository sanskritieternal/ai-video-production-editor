import test from 'node:test';
import assert from 'node:assert/strict';

import { buildPackage, captionText, hashtagsOf, packageFolder, readmeText, videoTarget } from './publishPackage.ts';
import { emptyPublishDetails } from './publishDetails.ts';
import { PLATFORM_IDS } from './socialPlatforms.ts';

const details = () => ({
  ...emptyPublishDetails(),
  chosenTitle: 'Ayurveda Beyond Herbs',
  description: 'Most people think Ayurveda is just herbal remedies.',
  tags: ['ayurveda', ' #doshas ', 'daily rhythm'],
  thumbnailText: 'THE JAR',
  thumbnailPrompt: 'A brass jar on a shelf',
  pinnedComment: 'Which dosha are you?',
});

test('hashtags get one # and no spaces', () => {
  assert.deepEqual(hashtagsOf(['ayurveda', ' #doshas ', 'daily rhythm', '', '#']), ['#ayurveda', '#doshas', '#dailyrhythm']);
});

test('the caption is the description with the hashtags below it', () => {
  assert.equal(captionText(details()), 'Most people think Ayurveda is just herbal remedies.\n\n#ayurveda #doshas #dailyrhythm');
  assert.equal(captionText(undefined), '');
});

test('the package has a caption, a readme, a title and a pinned comment when they exist', () => {
  const built = buildPackage({ projectName: 'Ayurveda', platform: 'youtube', entry: { chosen: true, scheduledAt: '2026-12-10T18:00' }, details: details(), madeAt: '2026-12-07 10:00' });
  assert.equal(built.folder, 'Export/youtube');
  assert.deepEqual(built.files.map((file) => file.relativePath), [
    'Export/youtube/caption.txt',
    'Export/youtube/readme.md',
    'Export/youtube/title.txt',
    'Export/youtube/pinned_comment.txt',
  ]);
  assert.equal(built.files[2].text, 'Ayurveda Beyond Herbs\n');
});

test('a package without details still has a caption file and a readme', () => {
  const built = buildPackage({ projectName: 'Film', platform: 'tiktok', entry: { chosen: true }, madeAt: '2026-12-07 10:00' });
  assert.deepEqual(built.files.map((file) => file.relativePath), ['Export/tiktok/caption.txt', 'Export/tiktok/readme.md']);
});

test('the readme says what to upload, the limits, and the AI label where the platform asks for it', () => {
  const text = readmeText({ projectName: 'Ayurveda', platform: 'youtube', entry: { chosen: true, scheduledAt: '2026-12-10T18:00', videoPath: 'C:/x/final.mp4' }, details: details(), videoName: 'final.mp4', madeAt: '2026-12-07 10:00' });
  assert.match(text, /# YouTube: Ayurveda/);
  assert.match(text, /Video: `final.mp4`/);
  assert.match(text, /Time to publish: 2026-12-10 18:00/);
  assert.match(text, /AI label/);
  assert.match(text, /Text on the image: THE JAR/);
  assert.match(text, /checked 2026-12-07/);
});

test('a platform that does not ask for an AI label gets no AI section', () => {
  const text = readmeText({ projectName: 'Film', platform: 'vimeo', entry: { chosen: true }, madeAt: '2026-12-07 10:00' });
  assert.doesNotMatch(text, /## AI label/);
});

test('unknown limits are written as not known', () => {
  const text = readmeText({ projectName: 'Film', platform: 'rumble', entry: { chosen: true }, madeAt: '2026-12-07 10:00' });
  assert.match(text, /Length: not known/);
  assert.match(text, /Caption: not known/);
});

test('a video keeps its name, with odd characters replaced, inside the package folder', () => {
  assert.equal(videoTarget('youtube', 'C:\\films\\Final Cut (v2).mp4'), 'Export/youtube/Final Cut _v2_.mp4');
  assert.equal(videoTarget('vimeo', '/home/me/clip.mov'), 'Export/vimeo/clip.mov');
});

test('every platform gets its own folder', () => {
  const folders = PLATFORM_IDS.map(packageFolder);
  assert.equal(new Set(folders).size, PLATFORM_IDS.length);
});
