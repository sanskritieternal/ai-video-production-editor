import test from 'node:test';
import assert from 'node:assert/strict';
import { blobToBase64, dataUrlResponse, forgetBlobUrl, installInPageUrlFetch, registerBlobUrl, registeredBlob } from './blobRegistry.ts';

type Calls = Array<{ input: unknown; init?: RequestInit }>;
/** A page whose own fetch refuses blob: and data: addresses like the real page's policy does, and notes what it was asked. */
const makePage = () => {
  const calls: Calls = [];
  const page = {
    URL: { createObjectURL: (object: Blob | MediaSource) => URL.createObjectURL(object), revokeObjectURL: (url: string) => URL.revokeObjectURL(url) },
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ input, init });
      const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (/^(blob|data):/i.test(address)) throw new TypeError('Failed to fetch');
      return new Response('from the network', { status: 200 });
    }) as typeof fetch,
  };
  return { page, calls };
};

test('a blob the page made can be fetched, though the page\'s own fetch refuses blob addresses', async () => {
  const { page, calls } = makePage();
  const before = page.URL.createObjectURL(new Blob(['made before'], { type: 'text/plain' }));
  installInPageUrlFetch(page);
  const url = page.URL.createObjectURL(new Blob(['hello'], { type: 'audio/wav' }));
  const response = await page.fetch(url);
  assert.deepEqual([response.ok, response.status, response.headers.get('content-type')], [true, 200, 'audio/wav']);
  assert.equal(await response.text(), 'hello');
  assert.equal((await (await page.fetch(url)).blob()).size, 5);
  assert.equal(new Uint8Array(await (await page.fetch(url)).arrayBuffer()).length, 5, 'bytes too, as often as asked');
  assert.equal(calls.length, 0, 'the network was never asked');
  // The same through the other ways to name an address, and a HEAD.
  assert.equal(await (await page.fetch(new Request(url))).text(), 'hello');
  assert.equal(await (await page.fetch(new URL(url))).text(), 'hello');
  assert.equal((await page.fetch(url, { method: 'HEAD' })).status, 200);
  assert.equal(calls.length, 0);
  // A blob made before the install is not known, so it goes to the page's own fetch, which refuses it as before.
  await assert.rejects(() => page.fetch(before), /Failed to fetch/);
  assert.equal(calls.length, 1);
  URL.revokeObjectURL(before);
  page.URL.revokeObjectURL(url);
});

test('a blob that was revoked is forgotten, and a request that is not a read goes to the network', async () => {
  const { page, calls } = makePage();
  installInPageUrlFetch(page);
  const url = page.URL.createObjectURL(new Blob(['x']));
  assert.ok(registeredBlob(url));
  page.URL.revokeObjectURL(url);
  assert.equal(registeredBlob(url), undefined);
  await assert.rejects(() => page.fetch(url), /Failed to fetch/);
  const again = page.URL.createObjectURL(new Blob(['y']));
  await assert.rejects(() => page.fetch(again, { method: 'POST', body: 'z' }), /Failed to fetch/, 'a write is not answered from memory');
  assert.equal(calls.length, 2);
  page.URL.revokeObjectURL(again);
});

test('every other address goes on to the page\'s own fetch with the very same arguments', async () => {
  const { page, calls } = makePage();
  installInPageUrlFetch(page);
  const init = { method: 'POST', body: 'payload', headers: { 'x-test': '1' } };
  const response = await page.fetch('https://api.example.com/v1/speech', init);
  assert.equal(await response.text(), 'from the network');
  assert.deepEqual(calls, [{ input: 'https://api.example.com/v1/speech', init }]);
  await page.fetch('http://127.0.0.1:3900/ping');
  await page.fetch('file:///C:/clip.wav');
  assert.equal(calls.length, 3);
});

test('a data: address is answered from the address itself, in base64 or as text', async () => {
  const { page, calls } = makePage();
  installInPageUrlFetch(page);
  const wav = await page.fetch('data:audio/wav;base64,SGVsbG8=');
  assert.equal(wav.headers.get('content-type'), 'audio/wav');
  assert.equal(await wav.text(), 'Hello');
  assert.equal(await (await page.fetch('data:text/plain;charset=utf-8,Hello%20there')).text(), 'Hello there');
  assert.equal(await (await page.fetch('data:,plain')).text(), 'plain');
  assert.equal((await page.fetch('data:,plain')).headers.get('content-type'), 'text/plain');
  assert.equal(await (await page.fetch('DATA:text/plain;base64,aGk=')).text(), 'hi', 'the scheme is not case sensitive');
  assert.deepEqual(Array.from(new Uint8Array(await (await page.fetch('data:application/octet-stream;base64,AAH/')).arrayBuffer())), [0, 1, 255]);
  assert.equal(calls.length, 0);
  // An address that cannot be read is left to the page's own fetch, which refuses it.
  await assert.rejects(() => page.fetch('data:audio/wav;base64,%%%not-base64'), /Failed to fetch/);
  assert.equal(calls.length, 1);
  assert.equal(dataUrlResponse('https://x.test/a'), null);
  assert.equal(dataUrlResponse('data:no comma'), null);
});

test('installing twice wraps once, so a request is not passed through twice', async () => {
  const { page, calls } = makePage();
  installInPageUrlFetch(page);
  installInPageUrlFetch(page);
  await page.fetch('https://example.com/once');
  assert.equal(calls.length, 1);
  const url = page.URL.createObjectURL(new Blob(['a']));
  assert.equal(await (await page.fetch(url)).text(), 'a');
  page.URL.revokeObjectURL(url);
});

test('registerBlobUrl makes a blob address and remembers the Blob without the patch, and a large Blob is read whole', async () => {
  const blob = new Blob(['hello'], { type: 'audio/wav' });
  const url = registerBlobUrl(blob);
  assert.match(url, /^blob:/);
  assert.equal(registeredBlob(url), blob);
  forgetBlobUrl(url);
  assert.equal(registeredBlob(url), undefined);
  URL.revokeObjectURL(url);
  const big = new Uint8Array(70000).fill(65);
  assert.equal(await blobToBase64(new Blob([big])), Buffer.from(big).toString('base64'));
  assert.equal(await blobToBase64(new Blob([])), '');
});

test('the app installs it before the desktop request bridge, which would otherwise hand blob addresses to a fetch that refuses them', async () => {
  const { readFileSync } = await import('node:fs');
  const entry = readFileSync(new URL('../index.tsx', import.meta.url), 'utf8');
  const install = entry.indexOf('installInPageUrlFetch(window)');
  const bridge = entry.indexOf('installDesktopNetworkProxy()');
  assert.ok(install > 0, 'index.tsx installs the in-page address support');
  assert.ok(bridge > 0, 'index.tsx installs the desktop request bridge');
  assert.ok(install < bridge, 'the support comes first: the bridge wraps whatever fetch is there when it runs');
});

test('a local file the page may not fetch is read through the desktop file bridge', async () => {
  const read: string[] = [];
  const page = {
    URL: { createObjectURL: (object: Blob | MediaSource) => URL.createObjectURL(object), revokeObjectURL: (url: string) => URL.revokeObjectURL(url) },
    fetch: (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch,
    electron: undefined as undefined | { project: { readFile: (payload: { filePath: string }) => Promise<Uint8Array> } },
  };
  installInPageUrlFetch(page);
  await assert.rejects(() => page.fetch('file:///F:/pictures/lake.jpg'), /Failed to fetch/, 'without the bridge (a plain browser) nothing changes');
  page.electron = { project: { readFile: async ({ filePath }) => { read.push(filePath); return new Uint8Array([1, 2, 3]); } } };
  const response = await page.fetch('file:///F:/pictures/still%20lake.JPG');
  assert.deepEqual([response.ok, response.headers.get('content-type'), (await response.blob()).size], [true, 'image/jpeg', 3]);
  await page.fetch('file:///home/me/clip.mp4');
  await page.fetch('file://server/share/a.png');
  assert.deepEqual(read, ['F:/pictures/still lake.JPG', '/home/me/clip.mp4', '//server/share/a.png']);
  await assert.rejects(() => page.fetch('https://api.example.com/x'), /Failed to fetch/);
  assert.equal(read.length, 3, 'only file addresses go to the bridge');
});
