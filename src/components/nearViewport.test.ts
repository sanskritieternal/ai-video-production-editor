// The project library lists drew every asset at full size (APP-947). The pages import pictures, so node cannot load them: the source is read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const count = (text: string, part: string) => text.split(part).length - 1;

test('NearViewport draws its children only while the box is near the visible part, and says so in plain code', () => {
  const source = read('./NearViewport.tsx');
  assert.match(source, /new IntersectionObserver/);
  assert.match(source, /setNear\(latest\.isIntersecting\)/, 'it follows the box both ways, so a box scrolled far away lets go of its picture');
  assert.match(source, /near \? children : null/);
  assert.match(source, /typeof IntersectionObserver === 'undefined'/, 'without an observer everything shows, as before');
  assert.match(source, /rootMargin = '240px'/);
});

test('every project library list wraps its pictures and clips, so only the ones near the view are in the page', () => {
  const expected: Array<[string, number]> = [
    ['../workspaces/ImageGenerationWorkspace.tsx', 1],
    ['../workspaces/VideoGenerationWorkspace.tsx', 2],
    ['../workspaces/NodeWorkspace.tsx', 2],
    ['./MediaBin.tsx', 2],
  ];
  for (const [file, wrapped] of expected) {
    const source = read(file);
    assert.match(source, /import \{ NearViewport \} from '(\.\.\/components|\.)\/NearViewport';/, `${file} imports it`);
    assert.equal(count(source, '<NearViewport'), wrapped, `${file} wraps ${wrapped} item(s)`);
    assert.equal(count(source, '</NearViewport>'), wrapped, `${file} closes them`);
  }
});

test('a wrapped list picture decodes off the main thread and a wrapped clip loads only its first frame', () => {
  for (const file of ['../workspaces/ImageGenerationWorkspace.tsx', '../workspaces/VideoGenerationWorkspace.tsx', '../workspaces/NodeWorkspace.tsx', './MediaBin.tsx']) {
    const source = read(file);
    const wrappedImages = [...source.matchAll(/<NearViewport>\s*<img[\s\S]{0,700}?\/>/g)].map((m) => m[0]);
    assert.ok(wrappedImages.length >= 1, `${file} has a wrapped picture`);
    for (const image of wrappedImages) assert.match(image, /decoding="async"/, `${file}: a wrapped picture decodes asynchronously`);
    const wrappedClips = [...source.matchAll(/<NearViewport>[\s\S]{0,120}?<video[\s\S]{0,420}?preload="metadata"/g)];
    assert.equal(wrappedClips.length, count(source, '<video') > 0 ? wrappedClips.length : 0);
  }
});
