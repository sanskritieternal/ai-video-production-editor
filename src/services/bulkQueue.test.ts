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

test('a row that failed in a way that may pass is tried again, a refused key is not, and the limits hold (audit D-010)', async () => {
  const { setBulkQueue } = await import('./bulkQueue.ts');
  const { setSpendSettings, resetSessionSpend } = await import('./spendGuard.ts');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  resetSessionSpend();
  const memory = new Map<string, string>();
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } } });
  try {
    addBulkPrompts([{ prompt: 'busy' }, { prompt: 'key' }, { prompt: 'quota' }]);
    setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1, retries: 2 } }));
    const calls = new Map<string, number>();
    const waits: number[] = [];
    const result = await runBulkQueue({
      addMedia: () => undefined,
      sleep: async (ms) => { waits.push(ms); },
      generate: async (row) => {
        calls.set(row.prompt, (calls.get(row.prompt) ?? 0) + 1);
        if (row.prompt === 'busy' && calls.get('busy')! < 3) throw new Error('503 The model is overloaded');
        if (row.prompt === 'key') throw new Error('401 Unauthorized');
        if (row.prompt === 'quota') throw new Error('You exceeded your current quota, please check your plan and billing details');
        return fakeItem(row);
      },
    });
    assert.equal(calls.get('busy'), 3, 'two retries after two overloads');
    assert.equal(calls.get('key'), 1, 'a refused key is not retried');
    assert.equal(calls.get('quota'), 1, 'a spent quota is not retried');
    assert.deepEqual(waits, [2000, 4000]);
    const rows = getBulkQueue().rows;
    assert.deepEqual(rows.map((row) => row.status), ['done', 'error', 'error']);
    assert.equal(rows[0].attempts, 3);
    assert.match(rows[1].error || '', /refused the key.*Check the key in Settings/);
    assert.match(rows[2].error || '', /quota or credit.*run out/);
    assert.equal(result.done, 1);
    assert.equal(result.failed, 2);

    // a retry is a new submission: the per-run limit counts it
    resetBulkQueueForTests();
    resetBulkRunnerForTests();
    resetSessionSpend();
    setSpendSettings({ maxItemsPerRun: 2 });
    addBulkPrompts([{ prompt: 'busy' }]);
    setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1, retries: 3 } }));
    let sent = 0;
    await runBulkQueue({ addMedia: () => undefined, sleep: async () => undefined, generate: async () => { sent += 1; throw new Error('503 busy'); } });
    assert.equal(sent, 2, 'the third submission was held back by the limit of 2');
    assert.match(getBulkQueue().rows[0].error || '', /limit of 2 paid items/);
  } finally {
    if (originalLocalStorage) Object.defineProperty(globalThis, 'localStorage', originalLocalStorage); else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetBulkQueueForTests();
    resetBulkRunnerForTests();
    resetSessionSpend();
  }
});

test('Cancel running stops waiting for a row that cannot be called back and says the provider may still bill it (audit D-011)', async () => {
  const { setBulkQueue } = await import('./bulkQueue.ts');
  const { cancelRunningBulkRows } = await import('./bulkQueueRunner.ts');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  addBulkPrompts([{ prompt: 'slow' }, { prompt: 'later' }]);
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1 } }));
  const run = runBulkQueue({ addMedia: () => undefined, generate: () => new Promise<MediaItem>(() => undefined) });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(getBulkRunState(), 'running');
  cancelRunningBulkRows();
  const result = await run;
  assert.equal(result.stopped, true);
  const rows = getBulkQueue().rows;
  assert.equal(rows[0].status, 'error');
  assert.match(rows[0].error || '', /Stopped by you.*may still finish/);
  assert.equal(rows[1].status, 'queued', 'rows that had not started stay queued');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

const projectIo = () => {
  const files = new Map<string, string>();
  const order: string[] = [];
  return { files, order, io: { read: async (p: string) => files.get(p) ?? null, write: async (p: string, t: string) => { order.push(p); files.set(p, t); } } };
};

test('each project has its own queue in its own folder, and switching writes the old one first', async () => {
  const { bindBulkQueueToProject, flushBulkQueue } = await import('./bulkQueue.ts');
  resetBulkQueueForTests();
  const a = projectIo(); const b = projectIo();
  await bindBulkQueueToProject('/p/a', a.io);
  addBulkPrompts([{ prompt: 'a1' }, { prompt: 'a2' }]);
  await bindBulkQueueToProject('/p/b', b.io); // the pending (debounced) write of A is flushed by the switch
  assert.equal(getBulkQueue().rows.length, 0, 'B starts empty, not with A\'s rows');
  addBulkPrompts([{ prompt: 'b1' }]);
  await flushBulkQueue();
  assert.deepEqual(JSON.parse(a.files.get('bulk-queue.json') as string).rows.map((r: { prompt: string }) => r.prompt), ['a1', 'a2']);
  assert.deepEqual(JSON.parse(b.files.get('bulk-queue.json') as string).rows.map((r: { prompt: string }) => r.prompt), ['b1']);
  await bindBulkQueueToProject('/p/a', a.io);
  assert.deepEqual(getBulkQueue().rows.map((r) => r.prompt), ['a1', 'a2'], 'coming back to A brings its queue back');
  resetBulkQueueForTests();
});

test('the first project opened takes over a queue left in the old global storage, once', async () => {
  const { bindBulkQueueToProject } = await import('./bulkQueue.ts');
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
  resetBulkQueueForTests(storage as never);
  addBulkPrompts([{ prompt: 'old queue row' }]);
  flushBulkQueue();
  assert.ok(mem.get(BULK_QUEUE_STORAGE_KEY));
  const first = projectIo(); const second = projectIo();
  await bindBulkQueueToProject('/p/first', first.io);
  assert.deepEqual(getBulkQueue().rows.map((r) => r.prompt), ['old queue row']);
  assert.equal(mem.has(BULK_QUEUE_STORAGE_KEY), false, 'the global copy is gone');
  assert.ok(first.files.has('bulk-queue.json'));
  await bindBulkQueueToProject('/p/second', second.io);
  assert.equal(getBulkQueue().rows.length, 0, 'the second project does not inherit it');
  resetBulkQueueForTests();
});

test('inside a project the queue may hold far more than the old 1,000 rows; with no project the old limit still applies', async () => {
  const { bindBulkQueueToProject, MAX_ROWS, MAX_ROWS_UNBOUND } = await import('./bulkQueue.ts');
  resetBulkQueueForTests();
  addBulkPrompts(Array.from({ length: 1200 }, (_, i) => ({ prompt: `p${i}` })));
  assert.equal(getBulkQueue().rows.length, MAX_ROWS_UNBOUND);
  resetBulkQueueForTests();
  const p = projectIo();
  await bindBulkQueueToProject('/p/big', p.io);
  addBulkPrompts(Array.from({ length: 1200 }, (_, i) => ({ prompt: `p${i}` })));
  assert.equal(getBulkQueue().rows.length, 1200);
  assert.ok(MAX_ROWS > MAX_ROWS_UNBOUND);
  resetBulkQueueForTests();
});

test('a failing project write does not crash the queue, and a row that was running comes back as an interrupted error', async () => {
  const { bindBulkQueueToProject } = await import('./bulkQueue.ts');
  resetBulkQueueForTests();
  const warn = console.warn; console.warn = () => undefined;
  try {
    await bindBulkQueueToProject('/p/x', { read: async () => null, write: async () => { throw new Error('disk full'); } });
    addBulkPrompts([{ prompt: 'x' }]);
    await flushBulkQueue();
  } finally { console.warn = warn; }
  const p = projectIo();
  const rows = makeRows([{ prompt: 'r' }], DEFAULT_BULK_SETTINGS);
  p.files.set('bulk-queue.json', serializeQueue({ rows: [{ ...rows[0], status: 'running' }], settings: { ...DEFAULT_BULK_SETTINGS } }));
  await bindBulkQueueToProject('/p/y', p.io);
  assert.equal(getBulkQueue().rows[0].status, 'error');
  assert.match(getBulkQueue().rows[0].error || '', /may already have charged/);
  resetBulkQueueForTests();
});

// ---- Scene and shot on a bulk row (plan 98 follow-up, APP-820) ----

test('an imported file may name the scene and shot of a row; only whole numbers from 1 are taken', () => {
  const json = parsePromptImport(JSON.stringify([{ prompt: 'a', scene: 2, shot: '3' }, { prompt: 'b', 'Scene Number': 4 }, { prompt: 'c', scene: 'two', shot: 0 }, { prompt: 'd', scene: 2.5, shot: '-1' }]), 'json');
  assert.deepEqual(json.map((p) => [p.sceneNumber, p.shot]), [[2, 3], [4, undefined], [undefined, undefined], [undefined, undefined]]);
  const csv = parsePromptImport('prompt,scene,shot\nfox,1,2\nbird,,\n', 'csv');
  assert.deepEqual(csv.map((p) => [p.sceneNumber, p.shot]), [[1, 2], [undefined, undefined]]);
});

test('rows carry the scene and shot only when the import had them; an old queue opens and saves unchanged', () => {
  const rows = makeRows([{ prompt: 'a', sceneNumber: 2, shot: 5 }, { prompt: 'b' }], DEFAULT_BULK_SETTINGS);
  assert.deepEqual([rows[0].sceneNumber, rows[0].shot], [2, 5]);
  assert.equal('sceneNumber' in rows[1] || 'shot' in rows[1], false);
  const reopened = deserializeQueue(serializeQueue({ rows, settings: { ...DEFAULT_BULK_SETTINGS } }));
  assert.deepEqual([reopened.rows[0].sceneNumber, reopened.rows[0].shot], [2, 5]);
  assert.deepEqual(JSON.parse(JSON.stringify(reopened.rows[1])), JSON.parse(JSON.stringify(rows[1])));
  const oldFile = JSON.stringify({ settings: {}, rows: [{ id: 'x', number: 1, prompt: 'old', kind: 'video', route: 'custom-video', aspectRatio: '16:9', seconds: 5, status: 'done', attempts: 1 }] });
  assert.equal(JSON.stringify(deserializeQueue(oldFile).rows[0]).includes('scene'), false);
});

test('two rows running together on one provider each get their own scene and shot, because the tag goes to the route; a row without them gets a job id and outcome only', async () => {
  const { subscribeUsage, subscribeUsageUpdates, appendUsageEntry, applyUsageUpdate, recordUsage, usageFields } = await import('../utils/usageTracker.ts');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  const { setBulkQueue } = await import('./bulkQueue.ts');
  addBulkPrompts([{ prompt: 'one', sceneNumber: 1, shot: 1 }, { prompt: 'two', sceneNumber: 2, shot: 4 }, { prompt: 'three' }]);
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 3, retries: 0 } }));
  let ledgerEntries: import('../types').UsageEntry[] = [];
  const off1 = subscribeUsage((entry) => { ledgerEntries = appendUsageEntry(ledgerEntries, entry); });
  const off2 = subscribeUsageUpdates((id, patch) => { ledgerEntries = applyUsageUpdate(ledgerEntries, id, patch); });
  try {
    await runBulkQueue({
      addMedia: () => undefined,
      generate: async (row, _progress, usage) => {
        await new Promise((resolve) => setTimeout(resolve, row.number === 1 ? 6 : 2));
        // Rows 1 and 2 use a service that takes the tag; row 3's service does not, and three rows are open at once.
        recordUsage({ provider: 'fal', kind: 'video', units: 1, unitLabel: 'clip', model: 'm', ...(row.number < 3 ? usageFields(usage) : {}) });
        await new Promise((resolve) => setTimeout(resolve, 8));
        return fakeItem(row);
      },
    });
  } finally { off1(); off2(); }
  const byJob = (suffix: string) => ledgerEntries.find((entry) => entry.jobId?.endsWith(suffix));
  const rows = getBulkQueue().rows;
  const e1 = ledgerEntries.find((entry) => entry.jobId === `bulk:${rows[0].id}`)!;
  const e2 = ledgerEntries.find((entry) => entry.jobId === `bulk:${rows[1].id}`)!;
  assert.deepEqual([e1.sceneNumber, e1.shot, e1.outcome, e1.attempt], [1, 1, 'succeeded', 1]);
  assert.deepEqual([e2.sceneNumber, e2.shot, e2.outcome, e2.attempt], [2, 4, 'succeeded', 1]);
  const untagged = ledgerEntries.filter((entry) => entry.jobId === undefined);
  assert.equal(untagged.length, 1, 'row 3 recorded while three calls were open: it cannot be attributed, so it stays untagged');
  assert.equal(untagged[0].sceneNumber, undefined);
  assert.equal(byJob(rows[2].id), undefined);
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

test('a single bulk row without scene or shot is claimed with job id and outcome only, and a failed row is recorded as pending against its provider', async () => {
  const { subscribeUsage, subscribeUsageUpdates, appendUsageEntry, applyUsageUpdate } = await import('../utils/usageTracker.ts');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  const { setBulkQueue } = await import('./bulkQueue.ts');
  addBulkPrompts([{ prompt: 'broken', route: 'fal:wan-3.0-fal', kind: 'video' }]);
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1, retries: 0 } }));
  let ledgerEntries: import('../types').UsageEntry[] = [];
  const off1 = subscribeUsage((entry) => { ledgerEntries = appendUsageEntry(ledgerEntries, entry); });
  const off2 = subscribeUsageUpdates((id, patch) => { ledgerEntries = applyUsageUpdate(ledgerEntries, id, patch); });
  try {
    await runBulkQueue({ addMedia: () => undefined, generate: async () => { throw new Error('provider said no'); } });
  } finally { off1(); off2(); }
  assert.equal(ledgerEntries.length, 1);
  assert.deepEqual([ledgerEntries[0].provider, ledgerEntries[0].outcome, ledgerEntries[0].sceneNumber, ledgerEntries[0].shot], ['fal', 'failed', undefined, undefined]);
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});
