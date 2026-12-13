import test from 'node:test';
import assert from 'node:assert/strict';

import { canWritePackages, writePackage } from './publishPackageFiles.ts';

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
