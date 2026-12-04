import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BULK_QUEUE_STORAGE_KEY, DEFAULT_BULK_SETTINGS, addBulkPrompts, bulkFileName, deserializeQueue, flushBulkQueue, getBulkQueue,
  makeRows, parseCsv, parsePromptImport, promptSlug, requeueRows, resetBulkQueueForTests, resultExtension, serializeQueue,
} from './bulkQueue.ts';
import { exportScenes, makeScenes } from './scriptFlow.ts';
import { normalizeImportedRoutes, resolveBulkRouteId } from './bulkQueueRoutes.ts';
import { getBulkRunState, pauseBulkQueue, resetBulkRunnerForTests, resumeBulkQueue, runBulkQueue, stopBulkQueue } from './bulkQueueRunner.ts';
import { createTestContext } from '../mcp/mcpHarness.ts';
import type { MediaItem } from '../types';

const scenes = () => {
  const list = makeScenes([{ text: 'She enters the hall.', slugline: 'INT. HALL - DAY' }, { text: 'Rain falls, "hard".' }]);
  list[0].prompt = 'Slow push-in on a woman entering a marble hall';
  list[1].prompt = 'Close-up of rain, "heavy", on a window';
  return list;
};

test('one prompt per line drops blanks and scene numbering', () => {
  const prompts = parsePromptImport('Scene 1: A red fox\n\n2. A blue bird\n3) Green hills\nScene 4: (no prompt yet)\n');
  assert.deepEqual(prompts.map((entry) => entry.prompt), ['A red fox', 'A blue bird', 'Green hills']);
});

test('ScriptFlow exports import: txt, numbered, json and csv', () => {
  const list = scenes();
  const expected = list.map((scene) => scene.prompt);
  assert.deepEqual(parsePromptImport(exportScenes(list, 'txt')).map((entry) => entry.prompt), expected);
  assert.deepEqual(parsePromptImport(exportScenes(list, 'numbered')).map((entry) => entry.prompt), expected);
  assert.deepEqual(parsePromptImport(exportScenes(list, 'json')).map((entry) => entry.prompt), expected);
  assert.deepEqual(parsePromptImport(exportScenes(list, 'csv')).map((entry) => entry.prompt), expected);
});

test('CSV columns set per-row aspect, length, kind and model', () => {
  const csv = 'prompt,aspect_ratio,duration,type,model\n"A cat, sleeping",9:16,6s,video,wan-3.0-fal\n"A ""big"" tree\non a hill",square,,image,\n';
  const prompts = parsePromptImport(csv);
  assert.equal(prompts.length, 2);
  assert.deepEqual(prompts[0], { prompt: 'A cat, sleeping', aspectRatio: '9:16', seconds: 6, kind: 'video', route: 'wan-3.0-fal' });
  assert.deepEqual(prompts[1], { prompt: 'A "big" tree on a hill', aspectRatio: '1:1', kind: 'image' });
  const routed = normalizeImportedRoutes(prompts, 'video');
  assert.equal(routed[0].route, 'fal:wan-3.0-fal');
  assert.equal(routed[1].route, undefined);
  assert.equal(resolveBulkRouteId('custom-video', 'image'), undefined);
});

test('CSV without a prompt header uses the first column; JSON accepts strings and { prompts }', () => {
  assert.deepEqual(parsePromptImport('a,b\nc,d', 'csv').map((entry) => entry.prompt), ['a', 'c']);
  assert.deepEqual(parsePromptImport('{"prompts":["one",{"prompt":"two","aspect":"portrait"}]}'), [{ prompt: 'one' }, { prompt: 'two', aspectRatio: '9:16' }]);
  assert.throws(() => parsePromptImport('{"x":1}'), /no list of prompts/);
  assert.deepEqual(parseCsv('x,"y\nz"\r\n1,2'), [['x', 'y\nz'], ['1', '2']]);
});

test('file names are 001_<prompt start>', () => {
  assert.equal(bulkFileName(1, 'Slow aerial push-in over a misty forest at dawn, golden light', 'mp4'), '001_slow-aerial-push-in-over-a-misty-forest.mp4');
  assert.equal(bulkFileName(12, '!!!', '.PNG'), '012_prompt.png');
  assert.equal(bulkFileName(1234, 'x', 'mp4'), '1234_x.mp4');
  assert.equal(promptSlug('मंदिर में सुबह की रोशनी'), 'मंदिर-में-सुबह-की-रोशनी');
  assert.equal(resultExtension({ name: 'veo_clip.mov' }), 'mov');
  assert.equal(resultExtension({ url: 'data:image/jpeg;base64,abc' }), 'jpg');
  assert.equal(resultExtension({ type: 'image', url: 'blob:http://x/1' }), 'png');
});

test('rows number on from the queue and requeue only failures', () => {
  const first = makeRows([{ prompt: 'a' }, { prompt: 'b', kind: 'image' }], DEFAULT_BULK_SETTINGS);
  assert.deepEqual(first.map((row) => [row.number, row.kind, row.route]), [[1, 'video', 'custom-video'], [2, 'image', 'veo-studio-image']]);
  const more = makeRows([{ prompt: 'c' }], DEFAULT_BULK_SETTINGS, [{ ...first[0], number: 7 }]);
  assert.equal(more[0].number, 8);
  const rows = [{ ...first[0], status: 'error' as const, error: 'x' }, { ...first[1], status: 'done' as const }];
  assert.deepEqual(requeueRows(rows).map((row) => row.status), ['queued', 'done']);
});

test('the queue survives a restart; a row that was running is NOT run again by itself, and data URLs are not stored', () => {
  const rows = makeRows([{ prompt: 'a' }, { prompt: 'b' }], DEFAULT_BULK_SETTINGS);
  rows[0] = { ...rows[0], status: 'running' };
  rows[1] = { ...rows[1], status: 'done', resultUrl: 'data:video/mp4;base64,AAAA', mediaId: 'm1' };
  const restored = deserializeQueue(serializeQueue({ rows, settings: { ...DEFAULT_BULK_SETTINGS, concurrency: 99 } }));
  assert.equal(restored.rows[0].status, 'error');
  assert.match(restored.rows[0].error || '', /may already have charged/);
  assert.equal(requeueRows(restored.rows)[0].status, 'queued', 'the user can still Retry it');
  assert.equal(restored.rows[1].resultUrl, undefined);
  assert.equal(restored.rows[1].mediaId, 'm1');
  assert.equal(restored.settings.concurrency, 6);
  assert.deepEqual(deserializeQueue('not json').rows, []);

  const store = new Map<string, string>();
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
  resetBulkQueueForTests(storage);
  addBulkPrompts([{ prompt: 'kept' }]);
  flushBulkQueue();
  assert.ok(store.get(BULK_QUEUE_STORAGE_KEY)?.includes('kept'));
  resetBulkQueueForTests(storage);
  store.set(BULK_QUEUE_STORAGE_KEY, store.get(BULK_QUEUE_STORAGE_KEY)!);
  assert.equal(getBulkQueue().rows[0].prompt, 'kept');
  resetBulkQueueForTests();
});

const fakeItem = (row: { number: number }, type: 'video' | 'image' = 'video'): MediaItem =>
  ({ id: `m${row.number}`, name: `clip.${type === 'video' ? 'mp4' : 'png'}`, type, url: `file:///tmp/${row.number}`, source: 'generated', duration: 4 } as MediaItem);

test('runner names results, adds them to Media, keeps going after a failure and places in order', async () => {
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  addBulkPrompts([{ prompt: 'First shot' }, { prompt: 'Broken' }, { prompt: 'Third shot' }]);
  const { ctx } = createTestContext();
  const { setBulkQueue } = await import('./bulkQueue.ts');
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, placeOnTimeline: true, concurrency: 3 } }));
  const added: MediaItem[] = [];
  const result = await runBulkQueue({
    addMedia: (item) => { added.push(item); ctx.actions.addMediaItem(item); },
    timeline: ctx,
    generate: async (row) => {
      await new Promise((resolve) => setTimeout(resolve, row.number === 1 ? 20 : 1));
      if (row.prompt === 'Broken') throw new Error('provider said no');
      return fakeItem(row);
    },
  });
  assert.deepEqual({ done: result.done, failed: result.failed, placed: result.placed }, { done: 2, failed: 1, placed: 2 });
  assert.deepEqual(added.map((item) => item.name).sort(), ['001_first-shot.mp4', '003_third-shot.mp4']);
  const rows = getBulkQueue().rows;
  assert.deepEqual(rows.map((row) => row.status), ['done', 'error', 'done']);
  assert.equal(rows[1].error, 'provider said no');
  assert.equal(rows[0].attempts, 1);
  const clips = ctx.getState().timelineClips.sort((a, b) => a.start - b.start);
  assert.deepEqual(clips.map((clip) => clip.mediaId), ['m1', 'm3']);
  assert.equal(getBulkRunState(), 'idle');
  resetBulkQueueForTests();
});

test('pause holds new rows, resume continues, stop leaves the rest queued', async () => {
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  addBulkPrompts([{ prompt: 'a' }, { prompt: 'b' }, { prompt: 'c' }, { prompt: 'd' }]);
  const { setBulkQueue } = await import('./bulkQueue.ts');
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1 } }));
  const started: number[] = [];
  let release: (() => void) | null = null;
  const run = runBulkQueue({
    addMedia: () => undefined,
    generate: (row) => new Promise((resolve) => { started.push(row.number); release = () => resolve(fakeItem(row)); }),
  });
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(started, [1]);
  pauseBulkQueue();
  assert.equal(getBulkRunState(), 'paused');
  release!();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(started, [1], 'no new row while paused');
  resumeBulkQueue();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(started, [1, 2]);
  stopBulkQueue();
  release!();
  const result = await run;
  assert.equal(result.stopped, true);
  assert.equal(result.done, 2);
  assert.deepEqual(getBulkQueue().rows.map((row) => row.status), ['done', 'done', 'queued', 'queued']);
  const again = runBulkQueue({ addMedia: () => undefined, generate: async (row) => fakeItem(row) });
  await assert.rejects(runBulkQueue({ addMedia: () => undefined }), /already running/);
  assert.equal((await again).done, 2);
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

test('a per-run spending limit stops the bulk run: later rows stay queued and nothing is sent for them', async () => {
  const { setSpendSettings, resetSessionSpend } = await import('./spendGuard.ts');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  resetSessionSpend();
  const memory = new Map<string, string>();
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } } });
  try {
    setSpendSettings({ maxItemsPerRun: 2 });
    addBulkPrompts([{ prompt: 'a' }, { prompt: 'b' }, { prompt: 'c' }, { prompt: 'd' }]);
    const { setBulkQueue } = await import('./bulkQueue.ts');
    setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1 } }));
    const sent: number[] = [];
    const result = await runBulkQueue({ addMedia: () => undefined, generate: async (row) => { sent.push(row.number); return fakeItem(row); } });
    assert.deepEqual(sent, [1, 2], 'only two rows were sent to the provider');
    assert.equal(result.done, 2);
    assert.equal(result.stopped, true);
    assert.match(result.firstError || '', /limit of 2 paid items/);
    assert.deepEqual(getBulkQueue().rows.map((row) => row.status), ['done', 'done', 'queued', 'queued']);
  } finally {
    if (originalLocalStorage) Object.defineProperty(globalThis, 'localStorage', originalLocalStorage); else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetBulkQueueForTests();
    resetBulkRunnerForTests();
    resetSessionSpend();
  }
});
