const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { register, isVideoName, isInside } = require('./publish-files');
const { resolveProjectPath } = require('./projectPaths');

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'publish-files-test-'));

const setup = (dialogResult) => {
  const handlers = new Map();
  const deps = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    dialog: { showOpenDialog: async () => dialogResult },
    resolveProjectPath,
    assertNotSensitivePath: async () => {},
  };
  register(deps);
  return handlers;
};

test('only video extensions count as video', () => {
  assert.equal(isVideoName('final.MP4'), true);
  assert.equal(isVideoName('final.mov'), true);
  assert.equal(isVideoName('caption.txt'), false);
  assert.equal(isVideoName('noext'), false);
});

test('a path is inside the project only when it is below the folder', () => {
  const root = path.join(os.tmpdir(), 'proj');
  assert.equal(isInside(root, path.join(root, 'Export', 'youtube', 'a.mp4')), true);
  assert.equal(isInside(root, path.join(root, '..', 'other', 'a.mp4')), false);
  assert.equal(isInside(root, root), false);
});

test('picking a video returns its path, name and size', async () => {
  const dir = scratch();
  const file = path.join(dir, 'final.mp4');
  fs.writeFileSync(file, Buffer.alloc(42));
  const handlers = setup({ canceled: false, filePaths: [file] });
  const picked = await handlers.get('publish:pickVideo')();
  assert.deepEqual({ path: picked.path, name: picked.name, bytes: picked.bytes }, { path: file, name: "final.mp4", bytes: 42 });
  assert.equal(typeof picked.modifiedMs, "number");
});

test('cancelling the picker returns null', async () => {
  const handlers = setup({ canceled: true, filePaths: [] });
  assert.equal(await handlers.get('publish:pickVideo')(), null);
});

test('a non-video file cannot be picked', async () => {
  const dir = scratch();
  const file = path.join(dir, 'notes.txt');
  fs.writeFileSync(file, 'x');
  const handlers = setup({ canceled: false, filePaths: [file] });
  await assert.rejects(handlers.get('publish:pickVideo')(), /Pick a video file/);
});

test('copying copies the video into the project package folder', async () => {
  const dir = scratch();
  const source = path.join(dir, 'final.mp4');
  fs.writeFileSync(source, Buffer.alloc(100, 7));
  const project = scratch();
  const handlers = setup({ canceled: true, filePaths: [] });
  const result = await handlers.get('publish:copyIntoProject')(null, { folderPath: project, sourcePath: source, relativePath: 'Export/youtube/final.mp4' });
  assert.deepEqual(result, { ok: true, bytes: 100 });
  assert.equal(fs.readFileSync(path.join(project, 'Export', 'youtube', 'final.mp4')).length, 100);
});

test('a copy to a path outside the project is refused', async () => {
  const dir = scratch();
  const source = path.join(dir, 'final.mp4');
  fs.writeFileSync(source, 'x');
  const project = scratch();
  const handlers = setup({ canceled: true, filePaths: [] });
  await assert.rejects(
    handlers.get('publish:copyIntoProject')(null, { folderPath: project, sourcePath: source, relativePath: '../escape/final.mp4' }),
    /inside the project folder|escape|outside/i,
  );
});

test('a copy of a missing or non-video file is refused', async () => {
  const project = scratch();
  const handlers = setup({ canceled: true, filePaths: [] });
  await assert.rejects(handlers.get('publish:copyIntoProject')(null, { folderPath: project, sourcePath: path.join(project, 'gone.mp4'), relativePath: 'Export/x/gone.mp4' }), /no longer there/);
  await assert.rejects(handlers.get('publish:copyIntoProject')(null, { folderPath: project, sourcePath: path.join(project, 'a.txt'), relativePath: 'Export/x/a.txt' }), /Only video/);
});
