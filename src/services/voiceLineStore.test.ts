import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem } from '../types.ts';
import {
  DEFAULT_LINE_LIMITS, cleanStoredItem, createLineStore, planEviction,
  type LineInfo,
} from './voiceLineStore.ts';
import { createMemoryLineBackend } from './voiceLineStoreMemory.ts';

const DAY = 24 * 60 * 60 * 1000;
const LIMITS = { ...DEFAULT_LINE_LIMITS };

const dataUrl = (bytes: Uint8Array, mime = 'audio/mpeg') => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
const toBytes = (url: string) => {
  const match = /^data:([^;,]+);base64,(.*)$/.exec(url);
  return match ? { bytes: new Uint8Array(Buffer.from(match[2], 'base64')), mime: match[1] } : undefined;
};
const toUrl = (bytes: Uint8Array, mime: string) => dataUrl(bytes, mime);

const clip = (text: string, size = 100, extra: Partial<MediaItem> = {}): MediaItem => ({
  id: `tts-${text}`, name: `${text}.mp3`, type: 'audio', source: 'generated', generatedBy: 'Edge voice', prompt: text, duration: 1.5,
  url: dataUrl(new Uint8Array(size).fill(7)), ...extra,
});

let ids = 0;
const make = (backendBundle = createMemoryLineBackend(), options: { now?: () => number; limits?: Partial<typeof LIMITS> } = {}) => {
  const store = createLineStore({ backend: backendBundle.backend, toBytes, toUrl, newId: () => `back-${(ids += 1)}`, now: options.now, limits: options.limits });
  return { store, ...backendBundle };
};

test('planEviction drops the lines not used for too long, then the longest unused until the rest fits', () => {
  const now = 100 * DAY;
  const infos: LineInfo[] = [
    { key: 'old', size: 10, savedAt: 0, usedAt: now - 40 * DAY },
    { key: 'a', size: 40, savedAt: 0, usedAt: now - 3 * DAY },
    { key: 'b', size: 40, savedAt: 0, usedAt: now - 2 * DAY },
    { key: 'c', size: 40, savedAt: 0, usedAt: now - 1 * DAY },
  ];
  assert.deepEqual(planEviction(infos, { ...LIMITS, maxBytes: 1000 }, now), ['old']);
  assert.deepEqual(planEviction(infos, { ...LIMITS, maxBytes: 100 }, now).sort(), ['a', 'old']);
  assert.deepEqual(planEviction(infos, { ...LIMITS, maxBytes: 0 }, now).sort(), ['a', 'b', 'c', 'old']);
  assert.deepEqual(planEviction([], LIMITS, now), []);
});

test('planEviction drops what cannot be read and does not let a clock set back keep a line for ever', () => {
  const now = 100 * DAY;
  const infos = [
    { key: 'nan', size: NaN, savedAt: 0, usedAt: now },
    { key: 'zero', size: 0, savedAt: 0, usedAt: now },
    { key: 'neg', size: -5, savedAt: 0, usedAt: now },
    { key: 'never', size: 10, savedAt: 0, usedAt: NaN },
    { key: 'future', size: 50, savedAt: 0, usedAt: now + 365 * DAY },
    { key: 'recent', size: 50, savedAt: 0, usedAt: now - 1000 },
    null as unknown as LineInfo,
  ];
  // 100 bytes of room for the 100 that can be read: both fit. At 60 one must go: the time in the future counts as now, so the one used a second ago is the older.
  assert.deepEqual(planEviction(infos, { ...LIMITS, maxBytes: 100 }, now).sort(), ['nan', 'neg', 'never', 'zero']);
  assert.deepEqual(planEviction(infos, { ...LIMITS, maxBytes: 60 }, now).sort(), ['nan', 'neg', 'never', 'recent', 'zero']);
});

test('cleanStoredItem keeps what a voice clip is and drops the rest', () => {
  const item = cleanStoredItem({
    id: 'x', url: 'data:audio/mpeg;base64,AAAA', name: 'Aria_1.mp3', type: 'video', source: 'upload', generatedBy: 'Edge voice', prompt: 'Hello', duration: 2,
    wordTimings: [{ text: 'Hello', start: 0, end: 0.5, extra: 1 }], wordTimingSource: 'edge', speechRuns: [{ start: 0.1, end: 0.6 }], originUrl: 'https://x', junk: { a: 1 },
  });
  assert.deepEqual(item, {
    name: 'Aria_1.mp3', type: 'audio', source: 'generated', generatedBy: 'Edge voice', prompt: 'Hello', duration: 2,
    wordTimings: [{ text: 'Hello', start: 0, end: 0.5 }], wordTimingSource: 'edge', speechRuns: [{ start: 0.1, end: 0.6 }],
  });
});

test('cleanStoredItem refuses what is not a clip and drops a list with one bad entry whole', () => {
  for (const raw of [undefined, null, 5, 'x', [], {}, { name: '' }, { name: 3 }]) assert.equal(cleanStoredItem(raw), undefined);
  const item = cleanStoredItem({
    name: 'a.mp3', duration: -1, wordTimings: [{ text: 'a', start: 0, end: 1 }, { text: 'b', start: 2, end: 1 }], wordTimingSource: 'edge',
    speechRuns: [{ start: 0, end: NaN }],
  });
  assert.deepEqual(item, { name: 'a.mp3', type: 'audio', source: 'generated' });
  assert.equal(cleanStoredItem({ name: 'a.mp3', duration: Infinity })?.duration, undefined);
  assert.equal(cleanStoredItem({ name: 'x'.repeat(500) })?.name.length, 200);
});

test('a kept line comes back as the same clip with a new id and a playable address', async () => {
  const { store } = make();
  const item = clip('Hello', 300, { wordTimings: [{ text: 'Hello', start: 0, end: 0.6 }], wordTimingSource: 'edge', speechRuns: [{ start: 0.05, end: 0.7 }] });
  assert.equal(await store.save('k1', item), true);
  assert.equal(store.has('k1'), true);
  const back = await store.restore('k1');
  assert.ok(back);
  assert.notEqual(back.id, item.id);
  assert.equal(back.url, item.url);
  assert.deepEqual({ ...back, id: '' }, { ...item, id: '' });
});

test('a second session finds what the first kept (a restart)', async () => {
  const bundle = createMemoryLineBackend();
  const first = make(bundle);
  await first.store.save('k1', clip('One'));
  await first.store.save('k2', clip('Two'));
  const second = make(bundle);
  assert.equal(second.store.has('k1'), false, 'not known before the first look is done');
  await second.store.ready();
  assert.equal(second.store.has('k1'), true);
  assert.equal(second.store.has('k2'), true);
  assert.equal(second.store.has('k3'), false);
  assert.equal(second.store.stats().lines, 2);
  const back = await second.store.restore('k2');
  assert.equal(back?.prompt, 'Two');
});

test('a clip that cannot be read here, is too long, is not sound or is empty is not kept', async () => {
  const { store, lines } = make(undefined, { limits: { maxLineBytes: 500 } });
  assert.equal(await store.save('blob', { ...clip('a'), url: 'blob:http://x/1' }), false);
  assert.equal(await store.save('big', clip('b', 600)), false);
  assert.equal(await store.save('video', { ...clip('c'), url: dataUrl(new Uint8Array(10), 'video/mp4') }), false);
  assert.equal(await store.save('empty', { ...clip('d'), url: dataUrl(new Uint8Array(0)) }), false);
  assert.equal(await store.save('', clip('e')), false);
  assert.equal(await store.save('noname', { ...clip('f'), name: '' }), false);
  assert.equal(await store.save('ok', clip('g', 500)), true);
  assert.deepEqual([...lines.keys()], ['ok']);
});

test('the lines unused longest are dropped when the memory is full, and a line used again is kept', async () => {
  let clock = 1_000_000;
  const { store, lines } = make(undefined, { now: () => clock, limits: { maxBytes: 350 } });
  for (const key of ['a', 'b', 'c']) { await store.save(key, clip(key, 100)); clock += 1000; }
  assert.equal(store.stats().lines, 3);
  await store.restore('a');
  clock += 1000;
  await store.ready();
  await store.save('d', clip('d', 100));
  assert.deepEqual([...lines.keys()].sort(), ['a', 'c', 'd'], 'b was used longest ago');
  assert.equal(store.has('b'), false);
  assert.ok(store.stats().bytes <= 350);
});

test('a line not used for 30 days is dropped when the next session looks', async () => {
  const bundle = createMemoryLineBackend();
  let clock = 5 * DAY;
  const first = make(bundle, { now: () => clock });
  await first.store.save('old', clip('old'));
  clock += 20 * DAY;
  await first.store.save('mid', clip('mid'));
  clock += 15 * DAY;
  const second = make(bundle, { now: () => clock });
  await second.store.ready();
  assert.equal(second.store.has('old'), false);
  assert.equal(second.store.has('mid'), true);
  assert.deepEqual([...bundle.lines.keys()], ['mid']);
});

test('a damaged line is forgotten and gives nothing, so the voice is asked again', async () => {
  const bundle = createMemoryLineBackend();
  const { store, lines } = make(bundle);
  await store.save('bad-item', clip('a'));
  await store.save('bad-bytes', clip('b'));
  await store.save('bad-mime', clip('c'));
  await store.save('wrong-key', clip('d'));
  lines.get('bad-item')!.item = { junk: true } as never;
  lines.get('bad-bytes')!.bytes = new Uint8Array(0);
  lines.get('bad-mime')!.mime = 'text/plain';
  lines.get('wrong-key')!.key = 'another';
  for (const key of ['bad-item', 'bad-bytes', 'bad-mime', 'wrong-key']) {
    assert.equal(await store.restore(key), undefined, key);
    assert.equal(store.has(key), false, key);
  }
  assert.equal(await store.restore('never-kept'), undefined);
});

test('a store that cannot be opened remembers nothing and never throws', async () => {
  const bundle = createMemoryLineBackend();
  bundle.fail.list = true;
  const { store } = make(bundle);
  await store.ready();
  assert.equal(store.has('k'), false);
  assert.equal(await store.save('k', clip('a')), false);
  assert.equal(await store.restore('k'), undefined);
  const stats = store.stats();
  assert.equal(stats.ready, false);
  assert.match(stats.error, /no database/);
  await store.forget();
});

test('a full database drops the oldest quarter and tries once more, then gives up in words', async () => {
  let clock = 1000;
  const bundle = createMemoryLineBackend();
  const { store, lines } = make(bundle, { now: () => clock });
  for (const key of ['a', 'b', 'c', 'd']) { await store.save(key, clip(key)); clock += 10; }
  bundle.fail.write = 1;
  assert.equal(await store.save('e', clip('e')), true);
  assert.deepEqual([...lines.keys()].sort(), ['b', 'c', 'd', 'e'], 'a was the oldest');
  assert.equal(store.stats().error, '');
  bundle.fail.write = 2;
  assert.equal(await store.save('f', clip('f')), false);
  assert.match(store.stats().error, /Quota/);
  assert.equal(store.has('f'), false);
  assert.equal(await store.save('g', clip('g')), true, 'it tries again on the next line, and a success clears the note');
  assert.equal(store.stats().error, '');
});

test('a read that fails gives nothing now and leaves the line for later', async () => {
  const bundle = createMemoryLineBackend();
  const { store } = make(bundle);
  await store.save('k', clip('a'));
  bundle.fail.read = true;
  assert.equal(await store.restore('k'), undefined);
  assert.equal(store.has('k'), true);
  bundle.fail.read = false;
  assert.equal((await store.restore('k'))?.prompt, 'a');
});

test('turning it off forgets what was kept and keeps nothing more; turning it on keeps again', async () => {
  const bundle = createMemoryLineBackend();
  const { store, lines } = make(bundle);
  await store.save('k', clip('a'));
  store.setEnabled(false);
  assert.equal(store.has('k'), false);
  assert.equal(await store.save('j', clip('b')), false);
  await store.forget();
  assert.equal(lines.size, 0);
  assert.equal(await store.restore('k'), undefined);
  store.setEnabled(true);
  assert.equal(await store.save('m', clip('c')), true);
  assert.equal(store.has('m'), true);
});

test('forget before the first look is done does not bring the old lines back', async () => {
  const bundle = createMemoryLineBackend();
  await make(bundle).store.save('old', clip('a'));
  const second = make(bundle);
  await second.store.forget();
  await second.store.ready();
  assert.equal(second.store.has('old'), false);
  assert.equal(bundle.lines.size, 0);
});

test('saving at the very start waits for the first look instead of racing it', async () => {
  const bundle = createMemoryLineBackend();
  await make(bundle).store.save('old', clip('a'));
  const second = make(bundle);
  const saved = await Promise.all([second.store.save('n1', clip('b')), second.store.save('n2', clip('c')), second.store.save('n1', clip('b2'))]);
  assert.deepEqual(saved, [true, true, true]);
  await second.store.ready();
  assert.deepEqual([...bundle.lines.keys()].sort(), ['n1', 'n2', 'old']);
  assert.deepEqual([...bundle.lines.keys()].sort(), [...(await bundle.backend.list())].map((info) => info.key).sort());
  assert.equal(second.store.stats().lines, 3);
});

test('many lines kept at once leave the index and the database in agreement', async () => {
  const { store, lines } = make(undefined, { limits: { maxBytes: 1500 } });
  await Promise.all(Array.from({ length: 40 }, (_, i) => store.save(`k${i % 25}`, clip(`t${i}`, 100))));
  const kept = new Set(lines.keys());
  const stats = store.stats();
  assert.equal(stats.lines, kept.size);
  assert.ok(stats.bytes <= 1500);
  for (const key of kept) assert.equal(store.has(key), true);
});

test('listeners hear about changes, and one that throws does not stop the others', async () => {
  const { store } = make();
  let heard = 0;
  store.subscribe(() => { throw new Error('bad listener'); });
  const stop = store.subscribe(() => { heard += 1; });
  await store.save('k', clip('a'));
  assert.ok(heard >= 1);
  const before = heard;
  stop();
  await store.save('j', clip('b'));
  assert.equal(heard, before);
});

test('a backend that answers with nonsense is read safely', async () => {
  const bundle = createMemoryLineBackend();
  bundle.backend.list = async () => ([null, 5, { key: 3 }, { key: 'ok', size: 10, savedAt: 1, usedAt: Date.now() }, { key: 'nan', size: NaN, savedAt: 1, usedAt: 1 }] as unknown as LineInfo[]);
  const { store } = make(bundle);
  await store.ready();
  assert.equal(store.has('ok'), true);
  assert.equal(store.has('nan'), false);
  assert.equal(store.stats().lines, 1);
  bundle.backend.list = async () => 'nope' as unknown as LineInfo[];
  const other = make(bundle);
  await other.store.ready();
  assert.equal(other.store.stats().lines, 0);
});

test('a clip whose sound is read asynchronously (a blob address the page made) is kept like any other', async () => {
  const blobs = new Map<string, { bytes: Uint8Array; mime: string }>([['blob:one', { bytes: new Uint8Array(64).fill(9), mime: 'audio/mpeg' }]]);
  const bundle = createMemoryLineBackend();
  const store = createLineStore({ backend: bundle.backend, toBytes: async (url) => blobs.get(url), toUrl, newId: () => 'back-1' });
  assert.equal(await store.save('k', { ...clip('a'), url: 'blob:one' }), true);
  assert.equal(await store.save('gone', { ...clip('b'), url: 'blob:revoked' }), false);
  const back = await store.restore('k');
  assert.equal(back?.prompt, 'a');
  assert.equal(back?.url, dataUrl(new Uint8Array(64).fill(9)));
});

test('a reader of sounds that throws, rejects or answers nonsense keeps nothing and breaks nothing', async () => {
  const bundle = createMemoryLineBackend();
  const readers: Array<(url: string) => unknown> = [
    () => { throw new Error('sync fault'); },
    async () => { throw new Error('async fault'); },
    () => ({ bytes: 'not bytes', mime: 'audio/mpeg' }),
    () => ({ bytes: new Uint8Array(5), mime: 7 }),
    () => null,
    () => undefined,
  ];
  for (const reader of readers) {
    const store = createLineStore({ backend: bundle.backend, toBytes: reader as never, toUrl, newId: () => 'x' });
    assert.equal(await store.save('k', clip('a')), false);
    assert.equal(store.has('k'), false);
  }
  assert.equal(bundle.lines.size, 0);
});
