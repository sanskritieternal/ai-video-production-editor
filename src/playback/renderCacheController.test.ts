import test from 'node:test';
import assert from 'node:assert/strict';
import { RenderCacheController, cacheFileUrl, type CacheFileInfo } from './renderCacheController.ts';
import { renderSize, segmentFrameTimes } from './renderCacheRunner.ts';
import type { RenderSegment } from './renderSegments.ts';

const seg = (key: string, start: number, end: number, weight: 'light' | 'heavy' = 'heavy'): RenderSegment => ({ start, end, clipIds: [key], key, weight, cost: weight === 'heavy' ? 5 : 0 });
const A = seg('aaaaaaaaaaaaaa-aaaaaa', 0, 2);
const B = seg('bbbbbbbbbbbbbb-bbbbbb', 2, 5);
const C = seg('cccccccccccccc-cccccc', 5, 6, 'light');

const makeApi = (files: CacheFileInfo[]) => ({
    list: async () => ({ ok: true, dir: 'C:\\Users\\me\\AppData\\Roaming\\App\\playback-cache', files: [...files], totalBytes: files.reduce((sum, file) => sum + file.bytes, 0), limitBytes: 1000 }),
    clear: async () => { const n = files.length; files.length = 0; return { ok: true, removed: n }; },
    setLimit: async (bytes: number) => ({ ok: true, limitBytes: bytes }),
});

test('frame times: start of every frame, rounded up to whole frames', () => {
    assert.deepEqual(segmentFrameTimes(1, 2, 4), [1, 1.25, 1.5, 1.75]);
    assert.equal(segmentFrameTimes(0, 1.01, 30).length, 31);
    assert.equal(segmentFrameTimes(0, 1, 30).length, 30);
    assert.equal(segmentFrameTimes(3, 3.001, 30).length, 1);
    assert.equal(segmentFrameTimes(0, 1, 0).length, 30);
});

test('render size is even and never tiny', () => {
    assert.deepEqual(renderSize(1281, 721), { width: 1280, height: 720 });
    assert.deepEqual(renderSize(3, 3), { width: 16, height: 16 });
});

test('cache file addresses are file URLs with the drive letter, spaces and hashes escaped', () => {
    assert.equal(cacheFileUrl('C:\\Users\\me\\App Data\\playback-cache', 'abc-def'), 'file:///C:/Users/me/App%20Data/playback-cache/abc-def.mp4');
    assert.equal(cacheFileUrl('/home/me/c#', 'k'), 'file:///home/me/c%23/k.mp4');
});

test('refresh reads the folder; status is light, heavy, rendered', async () => {
    const files: CacheFileInfo[] = [{ key: A.key, bytes: 100, mtimeMs: 1 }];
    const controller = new RenderCacheController({ cacheApi: makeApi(files), renderSection: async () => undefined, currentSegments: () => [A, B, C] });
    await controller.refresh();
    const snap = controller.getSnapshot();
    assert.equal(snap.fileCount, 1);
    assert.equal(snap.totalBytes, 100);
    assert.equal(snap.urls.get(A.key), `file:///C:/Users/me/AppData/Roaming/App/playback-cache/${A.key}.mp4`);
    assert.equal(controller.status(A), 'rendered');
    assert.equal(controller.status(B), 'heavy');
    assert.equal(controller.status(C), 'light');
});

test('the queue renders sections one after the other, skips cached ones and reports progress', async () => {
    const files: CacheFileInfo[] = [{ key: A.key, bytes: 100, mtimeMs: 1 }];
    const order: string[] = [];
    const progress: number[] = [];
    const controller = new RenderCacheController({
        cacheApi: makeApi(files),
        currentSegments: () => [A, B, C],
        renderSection: async (segment, _signal, onProgress) => {
            order.push(segment.key);
            onProgress(1, 2); onProgress(2, 2);
            progress.push(controller.getSnapshot().rendering?.done ?? -1);
            files.push({ key: segment.key, bytes: 50, mtimeMs: 2 });
        },
    });
    await controller.refresh();
    assert.equal(controller.enqueue([A, B, C]), 2);
    assert.equal(controller.enqueue([B]), 0, 'already queued');
    await controller.idle();
    assert.deepEqual(order, [B.key, C.key]);
    assert.deepEqual(progress, [2, 2]);
    assert.equal(controller.getSnapshot().fileCount, 3);
    assert.equal(controller.getSnapshot().rendering, null);
    assert.equal(controller.getSnapshot().queued, 0);
    assert.equal(controller.status(B), 'rendered');
});

test('a queued section that an edit has made stale is dropped, not rendered', async () => {
    const files: CacheFileInfo[] = [];
    const order: string[] = [];
    let segments = [A, B];
    const controller = new RenderCacheController({
        cacheApi: makeApi(files),
        currentSegments: () => segments,
        renderSection: async (segment) => { order.push(segment.key); segments = [A]; files.push({ key: segment.key, bytes: 1, mtimeMs: 1 }); },
    });
    controller.enqueue([A, B]);
    await controller.idle();
    assert.deepEqual(order, [A.key], 'B vanished while A rendered');
});

test('cancel stops the section being rendered and empties the queue without an error', async () => {
    const files: CacheFileInfo[] = [];
    const order: string[] = [];
    const controller = new RenderCacheController({
        cacheApi: makeApi(files),
        currentSegments: () => [A, B, C],
        renderSection: (segment, signal) => new Promise((_resolve, reject) => {
            order.push(segment.key);
            signal.addEventListener('abort', () => { const error = new Error('x'); error.name = 'RenderCancelled'; reject(error); });
        }),
    });
    controller.enqueue([A, B, C]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(controller.getSnapshot().rendering?.key, A.key);
    assert.equal(controller.getSnapshot().queued, 2);
    controller.cancel();
    await controller.idle();
    assert.deepEqual(order, [A.key]);
    assert.equal(controller.getSnapshot().lastError, '');
    assert.equal(controller.getSnapshot().queued, 0);
});

test('a failing render stops the queue and keeps the message', async () => {
    const controller = new RenderCacheController({
        cacheApi: makeApi([]),
        currentSegments: () => [A, B],
        renderSection: async () => { throw new Error('Not enough free space.'); },
    });
    controller.enqueue([A, B]);
    await controller.idle();
    assert.equal(controller.getSnapshot().lastError, 'Not enough free space.');
    assert.equal(controller.getSnapshot().queued, 0);
});

test('clear cancels, empties the folder and refreshes', async () => {
    const files: CacheFileInfo[] = [{ key: A.key, bytes: 100, mtimeMs: 1 }, { key: B.key, bytes: 100, mtimeMs: 1 }];
    const controller = new RenderCacheController({ cacheApi: makeApi(files), renderSection: async () => undefined, currentSegments: () => [A, B] });
    await controller.refresh();
    assert.equal(await controller.clear(), 2);
    assert.equal(controller.getSnapshot().fileCount, 0);
    assert.equal(controller.status(A), 'heavy');
});

test('without the desktop app there is no cache and refresh does nothing', async () => {
    const controller = new RenderCacheController({ cacheApi: undefined, renderSection: async () => undefined, currentSegments: () => [A] });
    assert.equal(controller.available, false);
    await controller.refresh();
    assert.equal(controller.getSnapshot().fileCount, 0);
    assert.equal(await controller.clear(), 0);
});

test('subscribers are told about every change', async () => {
    const controller = new RenderCacheController({ cacheApi: makeApi([]), renderSection: async () => undefined, currentSegments: () => [A] });
    let calls = 0;
    const off = controller.subscribe(() => { calls += 1; });
    await controller.refresh();
    assert.ok(calls >= 1);
    const before = controller.getSnapshot().revision;
    off();
    await controller.refresh();
    assert.equal(calls, 1);
    assert.ok(controller.getSnapshot().revision > before);
});
