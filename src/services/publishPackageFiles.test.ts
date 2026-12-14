import test from 'node:test';
import assert from 'node:assert/strict';

import { canWritePackages, plainPublishError, writePackage } from './publishPackageFiles.ts';

type Payload = { folderPath: string; folder: string; files: Array<{ name: string; text: string }>; video?: { sourcePath: string; name: string } };

const withBridge = async (writePackageCall: ((payload: Payload) => Promise<unknown>) | undefined, run: () => Promise<void>) => {
  const g = globalThis as { window?: unknown };
  const before = g.window;
  g.window = { electron: { publishFiles: writePackageCall ? { writePackage: writePackageCall } : {} } };
  try { await run(); } finally { g.window = before; }
};

test('the package goes to the desktop app in one call, with the video named once and used for the readme too', async () => {
  const calls: Payload[] = [];
  await withBridge(async (payload) => {
    calls.push(payload);
    return { ok: true, folder: payload.folder, revision: 3, files: [{ name: 'caption.txt', bytes: 1, sha256: 'x' }, { name: 'café.mp4', bytes: 9, sha256: 'y' }], video: { name: 'café.mp4', bytes: 9, mtimeMs: 5, sha256: 'y' }, kept: ['notes.txt'] };
  }, async () => {
    assert.equal(canWritePackages(), true);
    const written = await writePackage('C:/proj', { projectName: 'P', platform: 'youtube', entry: { chosen: true }, videoPath: 'D:/x/café.mp4', madeAt: 'now' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].folder, 'Export/youtube');
    assert.equal(calls[0].video?.name, 'café.mp4');
    assert.deepEqual(calls[0].files.map((file) => file.name), ['caption.txt', 'readme.md']);
    assert.match(calls[0].files[1].text, /Video: `café\.mp4`/);
    assert.equal(written.revision, 3);
    assert.deepEqual(written.kept, ['notes.txt']);
    assert.equal(written.videoModifiedMs, 5);
  });
});

test('a failed write throws, so the caller records a failure instead of a success', async () => {
  await withBridge(async () => { throw new Error('No space left on device'); }, async () => {
    await assert.rejects(writePackage('C:/proj', { projectName: 'P', platform: 'youtube', entry: { chosen: true }, madeAt: 'now' }), /No space/);
  });
});

test('without a saved project or the desktop app there is a plain reason', async () => {
  await withBridge(undefined, async () => {
    assert.equal(canWritePackages(), false);
    await assert.rejects(writePackage('C:/proj', { projectName: 'P', platform: 'youtube', entry: { chosen: true }, madeAt: 'now' }), /desktop app/);
  });
  await assert.rejects(writePackage(undefined, { projectName: 'P', platform: 'youtube', entry: { chosen: true }, madeAt: 'now' }), /Save the project first/);
});

const wrap = (message: string) => new Error(`Error invoking remote method 'publish:writePackage': Error: ${message}`);

test('plainPublishError removes the Electron prefix and keeps our own sentence', () => {
  assert.equal(
    plainPublishError(wrap('The chosen video is no longer there. Pick it again.')),
    'The chosen video is no longer there. Pick it again.',
  );
  assert.equal(plainPublishError(new Error('Plain message.')), 'Plain message.');
});

test('plainPublishError turns permission, disk and busy errors into plain sentences without raw paths', () => {
  const eperm = plainPublishError(wrap("EPERM: operation not permitted, mkdtemp 'F:/proj/Export/.staging-youtube-XXXXXX'"));
  assert.equal(eperm, 'The app cannot write to this folder. Choose another folder or check its permissions.');
  assert.ok(!/staging|XXXXXX|EPERM|invoking/.test(eperm));
  assert.match(plainPublishError(wrap("EACCES: permission denied, mkdir 'C:/x'")), /cannot write to this folder/);
  assert.match(plainPublishError(wrap("ENOSPC: no space left on device, write")), /disk is full/);
  const rename = plainPublishError(wrap("The new package could not be put in place; the earlier one is unchanged. EPERM: operation not permitted, rename 'a' -> 'b'"));
  assert.match(rename, /cannot write to this folder/);
  assert.match(rename, /earlier package is unchanged/);
  assert.ok(!rename.includes("'a'"));
});

test('plainPublishError falls back for empty or unknown input', () => {
  assert.equal(plainPublishError(undefined), 'The package could not be written.');
  assert.equal(plainPublishError(null, 'x'), 'x');
  assert.equal(plainPublishError(wrap('Something odd happened.')), 'Something odd happened.');
});

test('writePackage throws the plain reason, not the Electron text', async () => {
  await withBridge(async () => { throw wrap('The chosen video is no longer there. Pick it again.'); }, async () => {
    await assert.rejects(
      writePackage('C:/proj', { projectName: 'P', platform: 'youtube', entry: { chosen: true }, madeAt: 'now' }),
      (error: Error) => error.message === 'The chosen video is no longer there. Pick it again.',
    );
  });
});
