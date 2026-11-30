const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { prepareReelJob, safeName, registerReelIpc, chooseOutput } = require('./reel-ipc');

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

test('a presenter video is written to a file; only known size, corner and shape are used, anything else falls back', () => {
  const dir = tmp();
  const job = prepareReelJob({ track, clipBytes: [new Uint8Array([1])], presenter: { bytes: new Uint8Array([9, 9]), size: 'large', corner: 'top-left', shape: 'rounded' } }, dir);
  assert.ok(path.isAbsolute(job.presenter.file));
  assert.deepEqual([...fs.readFileSync(job.presenter.file)], [9, 9]);
  assert.deepEqual({ size: job.presenter.size, corner: job.presenter.corner, shape: job.presenter.shape }, { size: 'large', corner: 'top-left', shape: 'rounded' });
  const odd = prepareReelJob({ track, clipBytes: [new Uint8Array([1])], presenter: { bytes: new Uint8Array([9]), size: '../../x', corner: 'constructor', shape: 'star' } }, dir);
  assert.deepEqual({ size: odd.presenter.size, corner: odd.presenter.corner, shape: odd.presenter.shape }, { size: 'medium', corner: 'bottom-right', shape: 'circle' });
  assert.equal(prepareReelJob({ track, clipBytes: [new Uint8Array([1])] }, dir).presenter, undefined);
  assert.throws(() => prepareReelJob({ track, clipBytes: [new Uint8Array([1])], presenter: { bytes: new Uint8Array(0), size: 'small' } }, dir), /no sound|empty|presenter/i);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('file names lose characters Windows refuses', () => {
  assert.equal(safeName('a/b:c*d?"e<f>g|h'), 'a b c d e f g h');
  assert.equal(safeName(''), 'reel');
});

test('the channels are registered, a cancel for an unknown job says so, and a bad job is refused with its reason', async () => {
  const handlers = {};
  registerReelIpc({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, app: {}, dialog: {}, BrowserWindow: {} });
  assert.deepEqual(Object.keys(handlers).sort(), ['reel:cancel', 'reel:chooseFolder', 'reel:presenterAudio', 'reel:render']);
  assert.deepEqual(await handlers['reel:cancel']({}, { jobId: 'nope' }), { ok: false });
  const refused = await handlers['reel:render']({ sender: {} }, { jobId: 'j', track: { lines: [] }, clipBytes: [] });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /no lines/);
});

test('a normal run asks with the save dialog; only a packaged test copy with a folder skips it', async () => {
  const saved = { ...process.env };
  const asked = [];
  const dialog = { showSaveDialog: async (_win, options) => { asked.push(options.defaultPath); return { canceled: false, filePath: 'chosen.mp4' }; } };
  const app = { getPath: () => path.join(os.tmpdir(), 'Videos') };
  try {
    delete process.env.STUDIO_PACKAGED_TEST; process.env.STUDIO_TEST_REEL_DIR = os.tmpdir();
    assert.equal((await chooseOutput({ dialog, app, name: 'A/B' })).filePath, 'chosen.mp4');
    assert.match(asked[0], /A B\.mp4$/);
    process.env.STUDIO_PACKAGED_TEST = '1';
    const dir = path.join(os.tmpdir(), 'reel-choose-test');
    process.env.STUDIO_TEST_REEL_DIR = dir;
    assert.equal((await chooseOutput({ dialog, app, name: 'X' })).filePath, path.join(dir, 'X.mp4'));
    assert.equal(asked.length, 1, 'the dialog was not opened for the test copy');
    process.env.STUDIO_TEST_REEL_DIR = 'relative/dir';
    await chooseOutput({ dialog, app, name: 'Y' });
    assert.equal(asked.length, 2, 'a relative folder is ignored');
    fs.rmSync(dir, { recursive: true, force: true });
  } finally {
    for (const key of ['STUDIO_PACKAGED_TEST', 'STUDIO_TEST_REEL_DIR']) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; }
  }
});

test('a batch saves only into a folder the user chose, under the product name, and never over an existing file', () => {
  const { batchTarget } = require('./reel-ipc');
  const dir = tmp();
  const allowed = new Set([dir]);
  const first = batchTarget({ dir, allowed, name: 'Blue Mug' });
  assert.equal(first, path.join(dir, 'Blue Mug.mp4'));
  fs.writeFileSync(first, 'x');
  assert.equal(batchTarget({ dir, allowed, name: 'Blue Mug' }), path.join(dir, 'Blue Mug (2).mp4'));
  const evil = batchTarget({ dir, allowed, name: '../../evil:name' });
  assert.equal(path.dirname(evil), dir, 'a name cannot leave the folder');
  assert.equal(path.basename(evil), `${safeName('../../evil:name')}.mp4`);
  assert.throws(() => batchTarget({ dir: path.join(dir, 'other'), allowed, name: 'x' }), /Choose the folder/);
  assert.throws(() => batchTarget({ dir: '', allowed, name: 'x' }), /Choose the folder/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('picture choices are checked: known looks, a #RRGGBB brand colour and known shapes; anything else falls back', () => {
  const { pictureOptions } = require('./reel-ipc');
  assert.deepEqual(pictureOptions({ look: 'sunset', brand: '#FF8800', format: '16:9' }), { look: 'sunset', brand: '#FF8800', width: 1920, height: 1080 });
  assert.deepEqual(pictureOptions({ look: 'bold-type', format: '1:1' }), { look: 'bold-type', brand: undefined, width: 1080, height: 1080 });
  assert.deepEqual(pictureOptions({ look: '../evil', brand: 'red', format: '__proto__' }), { look: 'paper-notes', brand: undefined });
  assert.deepEqual(pictureOptions({}), { look: 'paper-notes', brand: undefined });
});

test('a cancelled second render never replaces the good file, and leaves no partial file behind', async () => {
  const { spawnSync } = require('child_process');
  const { resolveFfmpegPath } = require('./studio-render');
  const dir = tmp();
  const tone = path.join(dir, 'tone.wav');
  spawnSync(resolveFfmpegPath(), ['-y', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=3', tone]);
  const bytes = fs.readFileSync(tone);
  const lineTrack = { totalSeconds: 4, words: [{ text: 'a', start: 0.35, end: 1 }], lines: [{ text: 'a', index: 0, start: 0.35, end: 1, role: 'hook', keyWords: [] }], clips: [{ index: 0, url: '', offset: 0.35, duration: 3, timing: 'estimated' }] };
  const target = path.join(dir, 'reel.mp4');
  const handlers = {};
  registerReelIpc({
    ipcMain: { handle: (name, fn) => { handlers[name] = fn; } },
    app: { getPath: () => dir },
    dialog: { showSaveDialog: async () => ({ canceled: false, filePath: target }) },
    BrowserWindow: { fromWebContents: () => null },
  });
  const event = { sender: { send() {} } };
  const payload = (jobId) => ({ jobId, track: lineTrack, clipBytes: [new Uint8Array(bytes)], look: 'bold-type', rtl: false, captionStyleId: null, suggestedName: 'reel' });
  const first = await handlers['reel:render'](event, payload('one'));
  assert.equal(first.ok, true);
  assert.equal(first.path, target);
  const goodSize = fs.statSync(target).size;
  assert.ok(goodSize > 1000);
  const second = handlers['reel:render'](event, payload('two'));
  await new Promise((resolve) => setTimeout(resolve, 600));
  await handlers['reel:cancel'](event, { jobId: 'two' });
  const outcome = await second;
  assert.equal(outcome.ok, false);
  assert.equal(outcome.canceled, true);
  assert.equal(fs.statSync(target).size, goodSize, 'the earlier file is untouched');
  assert.deepEqual(fs.readdirSync(dir).filter((name) => name.includes('.rendering')), [], 'no partial file left');
  fs.rmSync(dir, { recursive: true, force: true });
});
