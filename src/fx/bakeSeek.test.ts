import test from 'node:test';
import assert from 'node:assert/strict';
import { seek } from './bake.ts';

// APP-721: some engines never call requestVideoFrameCallback for a paused video that is not on the page,
// and the effect export then waited for ever at "Rendering Lens & Film FX".
const withWindow = async (run: () => Promise<void>) => {
  const before = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { setTimeout, clearTimeout };
  try { await run(); } finally { (globalThis as { window?: unknown }).window = before; }
};

const fakeVideo = (frameSignal?: (cb: () => void) => number) => {
  let onSeeked: (() => void) | undefined;
  let time = 0;
  return {
    readyState: 4,
    requestVideoFrameCallback: frameSignal,
    addEventListener: (_name: string, listener: () => void) => { onSeeked = listener; },
    get currentTime() { return time; },
    set currentTime(value: number) { time = value; setTimeout(() => onSeeked?.(), 1); },
  } as unknown as HTMLVideoElement;
};

const within = <T>(promise: Promise<T>, ms: number) => Promise.race([
  promise.then(() => 'done'),
  new Promise<string>((resolve) => setTimeout(() => resolve('still waiting'), ms)),
]);

test('a video that never signals its frame does not stop the export', async () => {
  await withWindow(async () => {
    assert.equal(await within(seek(fakeVideo(() => 0), 1), 2000), 'done');
    assert.equal(await within(seek(fakeVideo(() => 0), 0), 2000), 'done');
  });
});

test('seeking still works with a frame signal and without one', async () => {
  await withWindow(async () => {
    assert.equal(await within(seek(fakeVideo((cb) => { setTimeout(cb, 1); return 1; }), 1), 2000), 'done');
    assert.equal(await within(seek(fakeVideo(undefined), 1), 2000), 'done');
  });
});
