import test from 'node:test';
import assert from 'node:assert/strict';
import { monitorMediaItems, proxyCandidates, proxyLookups, withProxy } from './proxyControls.ts';
import type { MediaItem } from '../types.ts';

const item = (id: string, extra: Partial<MediaItem> = {}): MediaItem => ({ id, name: id, type: 'video', url: `file:///C:/clips/${id}.mov`, source: 'upload', ...extra });
const proxied = item('p', { url: 'file:///C:/cache/p-proxy.mp4', sourceUrl: 'file:///C:/clips/p.mov', proxyPreview: true });

test('proxies on: the monitor reads the items as they are', () => {
    const media = [item('a'), proxied];
    assert.equal(monitorMediaItems(media, true), media);
});

test('proxies off: a proxy item shows its original, nothing else changes, the input is not touched', () => {
    const media = [item('a'), proxied, item('i', { type: 'image' })];
    const shown = monitorMediaItems(media, false);
    assert.equal(shown[0], media[0]);
    assert.equal(shown[2], media[2]);
    assert.equal(shown[1].url, 'file:///C:/clips/p.mov');
    assert.equal(shown[1].proxyPreview, false);
    assert.equal(media[1].url, 'file:///C:/cache/p-proxy.mp4');
    assert.equal(media[1].proxyPreview, true);
    const plain = [item('a')];
    assert.equal(monitorMediaItems(plain, false), plain);
});

test('candidates: local videos without a proxy', () => {
    const media = [item('a'), proxied, item('i', { type: 'image' }), item('web', { url: 'https://example.com/a.mp4' }), item('b', { url: 'blob:x', sourceUrl: 'file:///C:/clips/b.mov' })];
    assert.deepEqual(proxyCandidates(media).map((entry) => entry.item.id), ['a', 'b']);
    assert.equal(proxyCandidates(media)[0].filePath, 'C:/clips/a.mov');
    assert.deepEqual(proxyCandidates(media, new Set(['b'])).map((entry) => entry.item.id), ['b']);
});

test('candidates: the file a project copied the video from is named too, when it is a different local file', () => {
    const copied = item('c', { url: 'file:///C:/Project/media/videos/c.mp4', originUrl: 'file:///C:/clips/c.mp4' });
    const same = item('s', { url: 'file:///C:/clips/s.mp4', originUrl: 'file:///C:/clips/s.mp4' });
    const web = item('w', { url: 'file:///C:/Project/media/videos/w.mp4', originUrl: 'https://example.com/w.mp4' });
    const found = proxyCandidates([copied, same, web, item('n')]);
    assert.deepEqual(found.map((entry) => entry.alsoFrom), [['C:/clips/c.mp4'], [], [], []]);
});

test('withProxy keeps the original in sourceUrl and marks the item', () => {
    const made = withProxy(item('a'), { proxyUrl: 'file:///C:/cache/a.mp4', sourceUrl: 'file:///C:/clips/a.mov' });
    assert.equal(made?.url, 'file:///C:/cache/a.mp4');
    assert.equal(made?.sourceUrl, 'file:///C:/clips/a.mov');
    assert.equal(made?.proxyPreview, true);
    assert.equal(withProxy(item('a'), { proxyUrl: 'file:///C:/clips/a.mov', sourceUrl: 'file:///C:/clips/a.mov' }), null);
    assert.equal(withProxy(item('a'), { sourceUrl: 'file:///C:/clips/a.mov' }), null);
});

test('withProxy takes no proxy when the look for an existing one found none (proxyUrl null)', () => {
    assert.equal(withProxy(item('a'), { proxyUrl: null, sourceUrl: 'file:///C:/clips/a.mov' }), null);
});

test('lookups: the videos without a proxy that were not looked at yet, so a reopened project finds the proxies that exist (APP-893)', () => {
    const a = item('a');
    const b = item('b');
    const media = [a, b, proxied, item('i', { type: 'image' })];
    const looked = new WeakSet<MediaItem>();
    assert.deepEqual(proxyLookups(media, looked).map((entry) => entry.item.id), ['a', 'b']);
    looked.add(a);
    assert.deepEqual(proxyLookups(media, looked).map((entry) => entry.item.id), ['b']);
    looked.add(b);
    assert.deepEqual(proxyLookups(media, looked), []);
    // A changed item (a new object) is looked at once more; a proxy found for it takes it out of the list for good.
    const renamed = { ...a, name: 'renamed' };
    assert.deepEqual(proxyLookups([renamed, b], looked).map((entry) => entry.item.id), ['a']);
    const found = withProxy(renamed, { proxyUrl: 'file:///C:/cache/a.mp4', sourceUrl: 'file:///C:/clips/a.mov' });
    assert.deepEqual(proxyLookups([found!, b], looked), []);
});
