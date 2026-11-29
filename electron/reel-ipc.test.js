const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { prepareReelJob, safeName, registerReelIpc } = require('./reel-ipc');

const track = { totalSeconds: 3, words: [], lines: [{ text: 'a', index: 0, start: 0, end: 1, role: 'hook', keyWords: [] }], clips: [{ index: 0, url: '', offset: 0, duration: 1, timing: 'estimated' }] };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'reel-ipc-test-'));

test('prepareReelJob writes the clips and music to files and returns their paths', () => {
  const dir = tmp();
  const job = prepareReelJob({ track, clipBytes: [new Uint8Array([1, 2, 3])], music: { bytes: new Uint8Array([4, 5]), mime: 'audio/wav', level: 0.4 } }, dir);
  assert.ok(path.isAbsolute(job.track.clips[0].url));
  assert.deepEqual([...fs.readFileSync(job.track.clips[0].url)], [1, 2, 3]);
  assert.ok(job.music.url.endsWith('.wav'));
  assert.equal(job.music.level, 0.4);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('prepareReelJob refuses a job whose clips do not match, a missing clip and an empty music file', () => {
  const dir = tmp();
  assert.throws(() => prepareReelJob({ track: { ...track, lines: [] }, clipBytes: [] }, dir), /no lines/);
  assert.throws(() => prepareReelJob({ track, clipBytes: [] }, dir), /do not match/);
  assert.throws(() => prepareReelJob({ track, clipBytes: [new Uint8Array(0)] }, dir), /no sound/);
  assert.throws(() => prepareReelJob({ track, clipBytes: [new Uint8Array([1])], music: { bytes: new Uint8Array(0) } }, dir), /empty/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('file names lose characters Windows refuses', () => {
  assert.equal(safeName('a/b:c*d?"e<f>g|h'), 'a b c d e f g h');
  assert.equal(safeName(''), 'reel');
});

test('the channels are registered, a cancel for an unknown job says so, and a bad job is refused with its reason', async () => {
  const handlers = {};
  registerReelIpc({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, app: {}, dialog: {}, BrowserWindow: {} });
  assert.deepEqual(Object.keys(handlers).sort(), ['reel:cancel', 'reel:render']);
  assert.deepEqual(await handlers['reel:cancel']({}, { jobId: 'nope' }), { ok: false });
  const refused = await handlers['reel:render']({ sender: {} }, { jobId: 'j', track: { lines: [] }, clipBytes: [] });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /no lines/);
});
