const test = require('node:test');
const assert = require('node:assert/strict');
const { readPage, register, checkUrl, MAX_BYTES } = require('./site-reader');

const PUBLIC = async () => [{ address: '93.184.216.34', family: 4 }];
const respond = (status, body, headers = {}) => ({
  status, ok: status >= 200 && status < 300,
  headers: new Headers(headers),
  body: body === null ? null : new Response(body).body,
});
const page = (html) => respond(200, html, { 'content-type': 'text/html; charset=utf-8' });

test('a public https page is read and its text and final address come back', async () => {
  const seen = [];
  const result = await readPage('https://example.org/about', {
    lookupHost: PUBLIC,
    fetchRemote: async (url, options) => { seen.push({ url, method: options.method, headers: Object.keys(options.headers) }); return page('<title>Hello</title>'); },
  });
  assert.deepEqual(result, { ok: true, text: '<title>Hello</title>', finalUrl: 'https://example.org/about' });
  assert.deepEqual(seen, [{ url: 'https://example.org/about', method: 'GET', headers: ['user-agent', 'accept'] }], 'a plain GET with no cookies or keys');
});

test('addresses that are not plain public https website names are refused before anything is sent', async () => {
  let sent = 0;
  const options = { lookupHost: PUBLIC, fetchRemote: async () => { sent += 1; return page('x'); } };
  const cases = [
    ['http://example.org', /Only https/], ['ftp://example.org', /Only https/], ['file:///C:/x', /Only https/], ['not a url', /not a web address/],
    ['https://user:pw@example.org', /user name/], ['https://example.org:8443', /port/], ['https://127.0.0.1', /not an address/],
    ['https://192.168.1.5/admin', /not an address/], ['https://[::1]/', /not an address/], ['https://localhost', /not an address or a local name/], ['https://intranet', /local name/],
  ];
  for (const [url, message] of cases) assert.match((await readPage(url, options)).error, message, url);
  assert.equal(sent, 0);
  assert.throws(() => checkUrl(''), /not a web address/);
});

test('a host that resolves to a private, loopback or link-local address is refused, even if only one of its addresses is', async () => {
  let sent = 0;
  const fetchRemote = async () => { sent += 1; return page('secret'); };
  for (const address of ['127.0.0.1', '10.0.0.8', '192.168.0.1', '169.254.169.254', '::1', 'fd00::1']) {
    const result = await readPage('https://sneaky.example.org', { lookupHost: async () => [{ address, family: address.includes(':') ? 6 : 4 }], fetchRemote });
    assert.match(result.error, /not a public website/, address);
  }
  const mixed = await readPage('https://sneaky.example.org', { lookupHost: async () => [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.1', family: 4 }], fetchRemote });
  assert.match(mixed.error, /not a public website/);
  const gone = await readPage('https://nothing.example.org', { lookupHost: async () => { throw new Error('ENOTFOUND'); }, fetchRemote });
  assert.match(gone.error, /could not be found/);
  assert.equal(sent, 0);
});

test('redirects are followed and every hop is checked: to http, to a private host, and too many are refused', async () => {
  const hops = [];
  const ok = await readPage('https://example.org/a', {
    lookupHost: PUBLIC,
    fetchRemote: async (url) => { hops.push(url); return url.endsWith('/a') ? respond(301, null, { location: '/b' }) : page('<h1>B</h1>'); },
  });
  assert.deepEqual(hops, ['https://example.org/a', 'https://example.org/b']);
  assert.equal(ok.finalUrl, 'https://example.org/b');

  const toHttp = await readPage('https://example.org/a', { lookupHost: PUBLIC, fetchRemote: async () => respond(302, null, { location: 'http://example.org/x' }) });
  assert.match(toHttp.error, /Only https/);

  const lookup = async (host) => (host === 'internal.example.org' ? [{ address: '10.1.1.1', family: 4 }] : [{ address: '93.184.216.34', family: 4 }]);
  const toPrivate = await readPage('https://example.org/a', { lookupHost: lookup, fetchRemote: async () => respond(302, null, { location: 'https://internal.example.org/' }) });
  assert.match(toPrivate.error, /not a public website/);

  const loop = await readPage('https://example.org/a', { lookupHost: PUBLIC, fetchRemote: async () => respond(302, null, { location: '/a' }) });
  assert.match(loop.error, /too many times/);
  const noPlace = await readPage('https://example.org/a', { lookupHost: PUBLIC, fetchRemote: async () => respond(302, null, {}) });
  assert.match(noPlace.error, /without a place/);
});

test('an error page, a file that is not a web page, and a page over the size limit are handled', async () => {
  const http404 = await readPage('https://example.org/x', { lookupHost: PUBLIC, fetchRemote: async () => respond(404, 'nope', { 'content-type': 'text/html' }) });
  assert.match(http404.error, /HTTP 404/);
  const image = await readPage('https://example.org/x.png', { lookupHost: PUBLIC, fetchRemote: async () => respond(200, 'PNG', { 'content-type': 'image/png' }) });
  assert.match(image.error, /not a web page/);
  const json = await readPage('https://example.org/api', { lookupHost: PUBLIC, fetchRemote: async () => respond(200, '{}', { 'content-type': 'application/json' }) });
  assert.match(json.error, /not a web page/);
  const big = await readPage('https://example.org/big', { lookupHost: PUBLIC, fetchRemote: async () => respond(200, 'a'.repeat(MAX_BYTES + 5000), { 'content-type': 'text/html' }) });
  assert.equal(big.ok, true);
  assert.ok(big.text.length <= MAX_BYTES, `kept ${big.text.length}`);
  const plain = await readPage('https://example.org/robots', { lookupHost: PUBLIC, fetchRemote: async () => respond(200, 'hello', { 'content-type': 'text/plain' }) });
  assert.equal(plain.ok, true);
  const noType = await readPage('https://example.org/y', { lookupHost: PUBLIC, fetchRemote: async () => respond(200, '<p>x</p>', {}) });
  assert.equal(noType.ok, true);
});

test('a slow site is stopped and a thrown error comes back as a reason', async () => {
  const boom = await readPage('https://example.org/x', { lookupHost: PUBLIC, fetchRemote: async () => { throw new Error('socket hang up'); } });
  assert.deepEqual(boom, { ok: false, error: 'socket hang up' });
  const originalSetTimeout = global.setTimeout;
  global.setTimeout = (fn, ms, ...rest) => originalSetTimeout(fn, ms >= 10_000 ? 20 : ms, ...rest);
  try {
    const slow = await readPage('https://example.org/slow', { lookupHost: PUBLIC, fetchRemote: (url, options) => new Promise((_resolve, reject) => { options.signal.addEventListener('abort', () => reject(new Error('aborted'))); }) });
    assert.match(slow.error, /took too long/);
  } finally { global.setTimeout = originalSetTimeout; }
});

test('the channel is registered and passes only the address on', async () => {
  const handlers = {};
  register({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } } });
  assert.deepEqual(Object.keys(handlers), ['reel:readPage']);
  const refused = await handlers['reel:readPage']({}, { url: 'http://example.org' });
  assert.match(refused.error, /Only https/);
  assert.match((await handlers['reel:readPage']({}, undefined)).error, /not a web address/);
});
