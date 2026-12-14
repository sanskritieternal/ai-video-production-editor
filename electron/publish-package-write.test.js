// writePackageDirectory: staged, verified, swapped in (APP-795, APP-796). Faults are injected through options.fs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writePackageDirectory, MANIFEST_NAME } = require('./publish-files');
const { resolveProjectPath } = require('./projectPaths');

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'publish-package-test-'));
const deps = { resolveProjectPath, assertNotSensitivePath: async () => {} };
const hashOf = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
/** name -> sha256 for every entry in a folder, so before and after can be compared. */
const snapshot = (dir) => {
  const out = {};
  for (const name of fs.readdirSync(dir).sort()) out[name] = fs.statSync(path.join(dir, name)).isFile() ? hashOf(path.join(dir, name)) : 'dir';
  return out;
};
const makeVideo = (bytes = 64, fill = 1, name = 'a.mp4') => {
  const file = path.join(scratch(), name);
  fs.writeFileSync(file, Buffer.alloc(bytes, fill));
  return file;
};
const payloadFor = (project, videoPath, videoName, extra = {}) => ({
  folderPath: project,
  folder: 'Export/youtube',
  files: [{ name: 'caption.txt', text: 'caption\n' }, { name: 'readme.md', text: 'readme\n' }, ...(extra.files || [])],
  video: videoPath ? { sourcePath: videoPath, name: videoName } : undefined,
});
const noStagingLeft = (project) => assert.deepEqual(fs.readdirSync(path.join(project, 'Export')).filter((name) => name.startsWith('.')), []);

test('a first export writes the files, the video and a manifest, with no staging folder left', async () => {
  const project = scratch();
  const result = await writePackageDirectory(payloadFor(project, makeVideo(64, 3), 'a.mp4'), deps);
  const dir = path.join(project, 'Export', 'youtube');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['a.mp4', 'caption.txt', MANIFEST_NAME, 'readme.md']);
  assert.equal(result.revision, 1);
  assert.equal(result.video.bytes, 64);
  assert.equal(result.files.find((file) => file.name === 'caption.txt').sha256, hashOf(path.join(dir, 'caption.txt')));
  noStagingLeft(project);
});

const faults = [
  ['a failed video copy', { copyFile: async () => { throw new Error('ENOSPC: no space left on device'); } }, /no space/],
  ['a full disk while writing text', { writeFile: async () => { throw new Error('ENOSPC: no space left on device'); } }, /no space/],
  ['a failed swap into place', { rename: async () => { throw new Error('EPERM: operation not permitted'); } }, /EPERM/],
];
for (const [label, override, pattern] of faults) {
  test(`${label} leaves the earlier package exactly as it was`, async () => {
    const project = scratch();
    await writePackageDirectory(payloadFor(project, makeVideo(64, 1), 'a.mp4'), deps);
    const dir = path.join(project, 'Export', 'youtube');
    const before = snapshot(dir);
    const second = payloadFor(project, makeVideo(80, 2, 'b.mp4'), 'b.mp4');
    second.files[0].text = 'new caption\n';
    await assert.rejects(writePackageDirectory(second, deps, { fs: override }), pattern);
    assert.deepEqual(snapshot(dir), before);
    noStagingLeft(project);
  });
}

test('a copy that comes out short is caught before anything is swapped', async () => {
  const project = scratch();
  await writePackageDirectory(payloadFor(project, makeVideo(64, 1), 'a.mp4'), deps);
  const dir = path.join(project, 'Export', 'youtube');
  const before = snapshot(dir);
  const shortCopy = async (_from, to) => fs.writeFileSync(to, Buffer.alloc(3));
  await assert.rejects(writePackageDirectory(payloadFor(project, makeVideo(80, 2, 'b.mp4'), 'b.mp4'), deps, { fs: { copyFile: shortCopy } }), /not copied completely/);
  assert.deepEqual(snapshot(dir), before);
  noStagingLeft(project);
});

test('a staging folder that Windows reports busy is still removed after a failed copy (APP-825)', async () => {
  const project = scratch();
  await writePackageDirectory(payloadFor(project, makeVideo(64, 1), 'a.mp4'), deps);
  let busy = 2;
  const rm = async (...args) => {
    if (busy > 0) { busy -= 1; throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' }); }
    return fs.promises.rm(...args);
  };
  const shortCopy = async (_from, to) => fs.writeFileSync(to, Buffer.alloc(3));
  await assert.rejects(writePackageDirectory(payloadFor(project, makeVideo(80, 2, 'b.mp4'), 'b.mp4'), deps, { fs: { copyFile: shortCopy, rm } }), /not copied completely/);
  assert.equal(busy, 0);
  noStagingLeft(project);
});

for (const stage of ['start', 'write-text', 'copy-video', 'verify', 'promote']) {
  test(`cancelling at "${stage}" leaves the earlier package unchanged`, async () => {
    const project = scratch();
    await writePackageDirectory(payloadFor(project, makeVideo(64, 1), 'a.mp4'), deps);
    const dir = path.join(project, 'Export', 'youtube');
    const before = snapshot(dir);
    const controller = new AbortController();
    await assert.rejects(
      writePackageDirectory(payloadFor(project, makeVideo(80, 2, 'b.mp4'), 'b.mp4'), deps, { signal: controller.signal, onStage: (name) => { if (name === stage) controller.abort(); } }),
      /cancelled/,
    );
    assert.deepEqual(snapshot(dir), before);
    noStagingLeft(project);
  });
}

test('a failed first export leaves no package folder behind', async () => {
  const project = scratch();
  await assert.rejects(writePackageDirectory(payloadFor(project, makeVideo(), 'a.mp4'), deps, { fs: { copyFile: async () => { throw new Error('boom'); } } }), /boom/);
  assert.equal(fs.existsSync(path.join(project, 'Export', 'youtube')), false);
});

test('a second export removes what the app wrote before and no longer needs, and keeps what the owner added', async () => {
  const project = scratch();
  const first = payloadFor(project, makeVideo(64, 1, 'a.mp4'), 'a.mp4', { files: [{ name: 'title.txt', text: 'Title\n' }, { name: 'pinned_comment.txt', text: 'Hi\n' }] });
  await writePackageDirectory(first, deps);
  const dir = path.join(project, 'Export', 'youtube');
  fs.writeFileSync(path.join(dir, 'my-notes.txt'), 'mine');
  fs.mkdirSync(path.join(dir, 'thumbs'));
  fs.writeFileSync(path.join(dir, 'thumbs', 't.png'), 'png');
  const result = await writePackageDirectory(payloadFor(project, makeVideo(80, 2, 'b.mp4'), 'b.mp4'), deps);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['b.mp4', 'caption.txt', MANIFEST_NAME, 'my-notes.txt', 'readme.md', 'thumbs'].sort());
  assert.equal(fs.readFileSync(path.join(dir, 'my-notes.txt'), 'utf8'), 'mine');
  assert.equal(fs.readFileSync(path.join(dir, 'thumbs', 't.png'), 'utf8'), 'png');
  assert.deepEqual([...result.kept].sort(), ['my-notes.txt', 'thumbs']);
  assert.equal(result.revision, 2);
  noStagingLeft(project);
});

test('a package an older build wrote (no manifest) loses its old video and text files but keeps the owner files', async () => {
  const project = scratch();
  const dir = path.join(project, 'Export', 'youtube');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ['caption.txt', 'readme.md', 'title.txt', 'old.mp4']) fs.writeFileSync(path.join(dir, name), 'x');
  fs.writeFileSync(path.join(dir, 'keep.psd'), 'mine');
  await writePackageDirectory(payloadFor(project, makeVideo(64, 1, 'new.mp4'), 'new.mp4'), deps);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['caption.txt', 'keep.psd', MANIFEST_NAME, 'new.mp4', 'readme.md'].sort());
});

test('an owner file with the name the export needs is not overwritten: the export stops with a plain reason', async () => {
  const project = scratch();
  await writePackageDirectory(payloadFor(project, makeVideo(64, 1, 'a.mp4'), 'a.mp4'), deps);
  const dir = path.join(project, 'Export', 'youtube');
  fs.writeFileSync(path.join(dir, 'b.mp4'), 'the owner own video');
  const before = snapshot(dir);
  await assert.rejects(writePackageDirectory(payloadFor(project, makeVideo(80, 2, 'b.mp4'), 'b.mp4'), deps), /A file you added/);
  assert.deepEqual(snapshot(dir), before);
});

test('an export interrupted between the two swaps is recovered by the next one', async () => {
  const project = scratch();
  await writePackageDirectory(payloadFor(project, makeVideo(64, 1, 'a.mp4'), 'a.mp4'), deps);
  const exportDir = path.join(project, 'Export');
  fs.renameSync(path.join(exportDir, 'youtube'), path.join(exportDir, '.previous-youtube-dead'));
  fs.mkdirSync(path.join(exportDir, '.staging-youtube-dead'));
  await writePackageDirectory(payloadFor(project, makeVideo(64, 1, 'a.mp4'), 'a.mp4'), deps);
  assert.equal(JSON.parse(fs.readFileSync(path.join(exportDir, 'youtube', MANIFEST_NAME), 'utf8')).revision, 2);
  noStagingLeft(project);
});

test('package names that could escape the folder are refused', async () => {
  const project = scratch();
  await assert.rejects(writePackageDirectory({ folderPath: project, folder: 'Export/youtube', files: [{ name: '../x.txt', text: '' }] }, deps), /not a usable file name/);
  await assert.rejects(writePackageDirectory({ folderPath: project, folder: '../out', files: [] }, deps), /inside the project|escape|outside/i);
});
