import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(fileURLToPath(new URL('./PreviewPlayer.tsx', import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

test('the player makes an element only for media that a timeline clip uses, and lets go of the others (APP-925)', () => {
  assert.match(source, /const usedMediaIds = useMemo\(\(\) => \{[\s\S]*?clip\.mediaId[\s\S]*?\}, \[timelineClips\]\);/);
  assert.match(source, /mediaItems\.forEach\(item => \{\s*if \(!usedMediaIds\.has\(item\.id\)\) return;/, 'media nobody uses gets no element');
  assert.match(source, /if \(usedMediaIds\.has\(id\) && map\.has\(id\)\) return;\s*releaseMediaElement\(element\);\s*mediaElementsRef\.current\.delete\(id\);/, 'an element nobody uses any more is released');
  assert.match(source, /\}, \[mediaItems, usedMediaIds, requestRedraw\]\);/);
});

test('leaving the page releases every media element, and a release stops the network load and the decode', () => {
  assert.match(source, /return \(\) => \{\s*elements\.forEach\(\(element\) => releaseMediaElement\(element\)\);\s*elements\.clear\(\);\s*\};/);
  const helper = source.slice(source.indexOf('const releaseMediaElement'), source.indexOf('const PreviewPlayer = forwardRef'));
  assert.match(helper, /element\.pause\(\);\s*element\.removeAttribute\('src'\);\s*element\.load\(\);/);
});

test('the compositor still reads elements only by the media id of a clip', () => {
  const compositor = readFileSync(fileURLToPath(new URL('../playback/compositor.ts', import.meta.url)), 'utf8');
  assert.match(compositor, /env\.elements\.get\(clip\.mediaId\)/);
  assert.match(compositor, /env\.elements\.get\(nextTransitionClip\.mediaId\)/);
});
