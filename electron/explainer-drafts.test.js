// Explainer drafts, the store on a real folder: what is saved is read back byte for byte, a later save sends only what changed, files nothing refers to are deleted,
// and nothing outside the draft's own folder is ever touched.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('./explainer-drafts');
const { pictureFile, clipFile, videoFile } = require('../src/explainer/explainerDraft.ts');

const dirs = [];
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const store = (limits) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'drafts-test-')); dirs.push(d); return { dir: d, s: createStore(d, limits) }; };

const draft = (id = 'd-test001', over = {}) => ({
  version: 1, id, name: 'Why the sky is blue', savedAt: 1,
  settings: { mode: 'script', topic: '', topicScenes: 5, script: 'One two three. Four five six.', language: 'en', styleId: 'blueprint-plans', aspect: '16:9', speed: 'normal', sceneCount: 2, voiceName: 'v', captionsOn: true, captionStyleId: 'quiet-mono', routeId: 'nano-banana-2' },
  planned: { scenes: [{ index: 0, text: 'One two three.', firstWord: 0, wordCount: 3 }, { index: 1, text: 'Four five six.', firstWord: 3, wordCount: 3 }], cues: [[{ prompt: 'a sun', anchor: 'One' }], [{ prompt: 'a bird', anchor: 'Four' }]] },
  plannedFrom: 'One two three. Four five six.',
  track: { clips: [{ index: 0, url: '', offset: 0.35, duration: 2, timing: 'voice' }, { index: 1, url: '', offset: 2.6, duration: 2, timing: 'voice' }], words: [], lines: [], totalSeconds: 5, clipMimes: ['audio/mpeg', 'audio/mpeg'] },
  pictures: { '0-0': pictureFile('0-0'), '1-0': pictureFile('1-0') }, failed: {},
  ...over,
});
const FILES = () => ({ 'clip-0': new Uint8Array([1, 2, 3]), 'clip-1': new Uint8Array([4, 5]), 'pic-0-0': new Uint8Array([9, 9, 9, 9]), 'pic-1-0': new Uint8Array([7]) });

test('saved work is read back with every file byte for byte, and listed newest first', () => {
  const { s } = store();
  const first = s.save({ draft: draft('d-aaa001'), files: FILES() });
  assert.equal(first.ok, true);
  const second = s.save({ draft: draft('d-bbb002', { name: 'Second' }), files: FILES() });
  assert.equal(second.ok, true);
  const read = s.read('d-aaa001');
  assert.equal(read.ok, true);
  assert.deepEqual([...read.files['pic-0-0']], [9, 9, 9, 9]);
  assert.deepEqual([...read.files['clip-1']], [4, 5]);
  assert.equal(read.draft.settings.styleId, 'blueprint-plans');
  assert.deepEqual(s.list().map((entry) => entry.id), ['d-bbb002', 'd-aaa001']);
  assert.equal(s.list()[0].pictures, 2);
});

test('a later save sends only what changed: the rest stays from before, and a picture that is no longer used is deleted', () => {
  const { s, dir } = store();
  s.save({ draft: draft(), files: FILES() });
  // the second picture is cleared, the first is kept without sending its bytes again
  const lessPictures = draft('d-test001', { pictures: { '0-0': pictureFile('0-0') } });
  assert.equal(s.save({ draft: lessPictures, files: {} }).ok, true);
  const names = fs.readdirSync(path.join(dir, 'd-test001')).sort();
  assert.deepEqual(names, ['clip-0', 'clip-1', 'draft.json', 'pic-0-0']);
  assert.deepEqual([...s.read('d-test001').files['pic-0-0']], [9, 9, 9, 9]);
});

test('a save that refers to a file that was never given is refused and says which', () => {
  const { s } = store();
  const result = s.save({ draft: draft(), files: { 'clip-0': new Uint8Array([1]) } });
  assert.equal(result.ok, false);
  assert.match(result.error, /clip-1/);
  assert.deepEqual(s.list(), []);
});

test('nothing outside the draft\'s own folder is read, written or deleted', () => {
  const { s, dir } = store();
  fs.writeFileSync(path.join(dir, 'outside.txt'), 'keep');
  assert.equal(s.save({ draft: draft('../escape'), files: FILES() }).ok, false);
  assert.equal(s.read('../escape').ok, false);
  assert.equal(s.remove('..').ok, false);
  assert.equal(s.save({ draft: draft(), files: { ...FILES(), '../../evil': new Uint8Array([1]), 'draft.json': new Uint8Array([1]) } }).ok, true);
  assert.equal(fs.readFileSync(path.join(dir, 'outside.txt'), 'utf8'), 'keep');
  assert.equal(fs.existsSync(path.join(dir, '..', '..', 'evil')), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'd-test001', 'draft.json'), 'utf8')).id, 'd-test001');
});

test('removing a draft takes its folder; a damaged draft is skipped, not fatal; a lost clip drops the voice, a lost picture is asked for again', () => {
  const { s, dir } = store();
  s.save({ draft: draft('d-aaa001'), files: FILES() });
  s.save({ draft: draft('d-bbb002'), files: FILES() });
  fs.writeFileSync(path.join(dir, 'd-bbb002', 'draft.json'), '{not json');
  assert.deepEqual(s.list().map((entry) => entry.id), ['d-aaa001']);
  assert.equal(s.read('d-bbb002').ok, false);
  fs.rmSync(path.join(dir, 'd-aaa001', 'clip-1'));
  fs.rmSync(path.join(dir, 'd-aaa001', 'pic-1-0'));
  const read = s.read('d-aaa001');
  assert.equal(read.draft.track, null);
  assert.deepEqual(Object.keys(read.draft.pictures), ['0-0']);
  assert.equal(s.remove('d-aaa001').ok, true);
  assert.equal(fs.existsSync(path.join(dir, 'd-aaa001')), false);
});

test('too many drafts drops the oldest, and a file over the limit is refused', () => {
  const { s } = store({ maxDrafts: 2, maxFilesPerDraft: 160, maxFileBytes: 10 });
  const small = { 'clip-0': new Uint8Array([1]), 'clip-1': new Uint8Array([1]), 'pic-0-0': new Uint8Array([1]), 'pic-1-0': new Uint8Array([1]) };
  const now = Date.now;
  let t = 1000;
  Date.now = () => (t += 1000);
  try {
    for (const id of ['d-aaa001', 'd-bbb002', 'd-ccc003']) assert.equal(s.save({ draft: draft(id), files: small }).ok, true);
  } finally { Date.now = now; }
  assert.deepEqual(s.list().map((entry) => entry.id), ['d-ccc003', 'd-bbb002']);
  const big = s.save({ draft: draft('d-ddd004'), files: { ...small, 'pic-0-0': new Uint8Array(11) } });
  assert.equal(big.ok, false);
  assert.match(big.error, /too big/);
});

test('stickman clips are kept as files like the pictures: read back byte for byte, a replaced clip is deleted, and a lost clip is asked for again', () => {
  const { s, dir } = store();
  const stick = (over = {}) => draft('d-stick01', { settings: { ...draft().settings, kind: 'stickman', videoRouteId: 'gemini-omni' }, pictures: {}, clips: { '0': videoFile(0), '1': videoFile(1) }, clipsFailed: {}, ...over });
  const files = { 'clip-0': new Uint8Array([1]), 'clip-1': new Uint8Array([2]), 'vid-0': new Uint8Array([7, 7, 7]), 'vid-1': new Uint8Array([8, 8]) };
  assert.equal(s.save({ draft: stick(), files }).ok, true);
  assert.equal(s.list()[0].kind, 'stickman');
  assert.equal(s.list()[0].clips, 2);
  const read = s.read('d-stick01');
  assert.deepEqual([...read.files['vid-0']], [7, 7, 7]);
  assert.equal(read.draft.settings.kind, 'stickman');
  assert.equal(s.save({ draft: stick({ clips: { '0': videoFile(0) }, clipsFailed: { '1': 'Quota used up' } }), files: {} }).ok, true);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'd-stick01')).sort(), ['clip-0', 'clip-1', 'draft.json', 'vid-0']);
  fs.rmSync(path.join(dir, 'd-stick01', 'vid-0'));
  const lost = s.read('d-stick01');
  assert.deepEqual(lost.draft.clips, {});
  assert.deepEqual(lost.draft.clipsFailed, { '1': 'Quota used up' });
});
