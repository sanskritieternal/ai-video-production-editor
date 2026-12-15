import test from 'node:test';
import assert from 'node:assert/strict';
import { monitorMediaItems, proxyCandidates, proxyLookups, withProxy, remakeGroups, remakeCount, withRemadeProxies, filesInUse } from './proxyControls.ts';
import { isOldProxy } from './proxyNames.ts';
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

test('old proxy: an MP4 proxy without the k12 tag; k12 cache names, k12 project copies and WebM proxies are not old (APP-917)', () => {
    assert.equal(isOldProxy('file:///C:/cache/clip-0123456789ab.mp4'), true);
    assert.equal(isOldProxy('file:///C:/Project/media/proxies/clip_id1.mp4'), true);
    assert.equal(isOldProxy('file:///C:/cache/clip-k12-0123456789ab.mp4'), false);
    assert.equal(isOldProxy('file:///C:/Project/media/proxies/clip_id1-k12.mp4'), false);
    assert.equal(isOldProxy('file:///C:/cache/title-0123456789ab-alpha.webm'), false);
    assert.equal(isOldProxy('C:\\cache\\Clip-K12-0123456789AB.MP4'), false);
    assert.equal(isOldProxy('file:///C:/cache/my%20clip-0123456789ab.mp4?x=1'), true);
    assert.equal(isOldProxy(undefined), false);
});

test('remake: old proxies of videos with a local original, one group per original; new proxies and unproxied videos are left out (APP-917)', () => {
    const oldOne = item('a', { url: 'file:///C:/cache/a-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/a.mov', proxyPreview: true });
    const twin = item('a2', { url: 'file:///C:/cache/a-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/A.mov', proxyPreview: true });
    const fresh = item('n', { url: 'file:///C:/cache/n-k12-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/n.mov', proxyPreview: true });
    const noProxy = item('x');
    const webSource = item('w', { url: 'file:///C:/cache/w-0123456789ab.mp4', sourceUrl: 'https://example.com/w.mov', proxyPreview: true });
    const image = item('i', { type: 'image', url: 'file:///C:/cache/i-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/i.png', proxyPreview: true });
    const media = [oldOne, twin, fresh, noProxy, webSource, image];
    const groups = remakeGroups(media);
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].itemIds, ['a', 'a2']);
    assert.equal(groups[0].filePath, 'C:/clips/a.mov');
    assert.equal(remakeCount(media), 2);
    assert.equal(remakeCount([fresh, noProxy]), 0);
});

test('remake: every item of the group gets the new proxy, the original stays in sourceUrl, the input is not touched (APP-917)', () => {
    const a = item('a', { url: 'file:///C:/cache/a-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/a.mov', proxyPreview: true });
    const a2 = item('a2', { url: 'file:///C:/cache/a-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/a.mov', proxyPreview: true });
    const other = item('o', { url: 'file:///C:/cache/o-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/o.mov', proxyPreview: true });
    const media = [a, a2, other];
    const [group] = remakeGroups(media);
    const made = withRemadeProxies(media, group, { proxyUrl: 'file:///C:/cache/a-k12-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/a.mov' });
    assert.deepEqual(made.map((entry) => entry.id), ['a', 'a2']);
    assert.ok(made.every((entry) => entry.url === 'file:///C:/cache/a-k12-0123456789ab.mp4' && entry.sourceUrl === 'file:///C:/clips/a.mov' && entry.proxyPreview === true));
    assert.equal(a.url, 'file:///C:/cache/a-0123456789ab.mp4');
    // No new proxy (or the same file) changes nothing.
    assert.deepEqual(withRemadeProxies(media, group, { proxyUrl: null, sourceUrl: 'file:///C:/clips/a.mov' }), []);
    assert.deepEqual(withRemadeProxies(media, group, { proxyUrl: 'file:///C:/cache/a-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/a.mov' }), []);
    // The next look: the remade items are no longer candidates.
    assert.deepEqual(remakeGroups([...made, other]).map((entry) => entry.itemIds), [['o']]);
});

test('files in use: the proxy and the original of every item (the old proxy file is only deleted when it is not in this list)', () => {
    const media = [item('a', { url: 'file:///C:/cache/a%20b-k12-0123456789ab.mp4', sourceUrl: 'file:///C:/clips/a.mov', proxyPreview: true }), item('w', { url: 'https://example.com/w.mp4' })];
    assert.deepEqual(filesInUse(media).sort(), ['C:/cache/a b-k12-0123456789ab.mp4', 'C:/clips/a.mov']);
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
