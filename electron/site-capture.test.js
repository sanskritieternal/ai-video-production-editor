const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { captureSite, createRequestPolicy, makeWindowFactory, register, scrollPositions, VIEW } = require('./site-capture');

const PUBLIC = async () => [{ address: '93.184.216.34', family: 4 }];
const noWait = async () => {};

/** A stand-in for the hidden browser window: records what is asked of it, and answers with a page of the given height. */
const fakeWindow = ({ pageHeight = 800, fail = null, never = false, blank = false, scrollbar = 0 } = {}) => {
  const log = { scrolls: [], captures: 0, destroyed: false, loaded: [] };
  const webContents = new EventEmitter();
  webContents.loadURL = async (url) => {
    log.loaded.push(url);
    if (never) return;
    setImmediate(() => (fail ? webContents.emit('did-fail-load', {}, -105, fail, url, true) : webContents.emit('did-finish-load')));
  };
  webContents.getURL = () => log.loaded[0];
  webContents.executeJavaScript = async (code) => {
    if (/scrollHeight/.test(code)) return pageHeight;
    if (/innerWidth/.test(code)) return [VIEW.width, VIEW.width - scrollbar];
    const match = /scrollTo\(0, (\d+)\)/.exec(code);
    if (match) log.scrolls.push(Number(match[1]));
    return true;
  };
  const makeImage = (width) => ({ isEmpty: () => blank, getSize: () => ({ width, height: VIEW.height }), toJPEG: (quality) => Buffer.from(`jpeg-${quality}-${width}`), crop: (rect) => { log.crops.push(rect); return makeImage(rect.width); } });
  log.crops = [];
  webContents.capturePage = async () => { log.captures += 1; return makeImage(Math.round(VIEW.width * 1.25)); };
  return { webContents, destroy: () => { log.destroyed = true; }, log };
};

test('a short page gives one picture, a tall page up to four, each at a scroll position that moves down the page', async () => {
  const short = fakeWindow({ pageHeight: 700 });
  const one = await captureSite('https://example.org/', { createWindow: () => short, lookupHost: PUBLIC, wait: noWait });
  assert.equal(one.ok, true);
  assert.equal(one.pictures.length, 1);
  assert.deepEqual(short.log.scrolls, [0]);
  assert.equal(short.log.destroyed, true, 'the window is destroyed');
  assert.deepEqual(short.log.crops, [], 'a page with no scrollbar is photographed whole');
  const barred = fakeWindow({ pageHeight: 700, scrollbar: 15 });
  const cropped = await captureSite('https://example.org/', { createWindow: () => barred, lookupHost: PUBLIC, wait: noWait });
  assert.equal(barred.log.crops.length, 1, 'the page scrollbar is cut off the right edge');
  assert.deepEqual(barred.log.crops[0], { x: 0, y: 0, width: Math.round(VIEW.width * 1.25) - Math.round(15 * 1.25), height: VIEW.height }, 'its width times the display scale');
  assert.equal(cropped.pictures[0].width, Math.round(VIEW.width * 1.25) - Math.round(15 * 1.25));

  const tall = fakeWindow({ pageHeight: 6000 });
  const four = await captureSite('https://www.example.org/pricing', { createWindow: () => tall, lookupHost: PUBLIC, wait: noWait });
  assert.equal(four.pictures.length, 4);
  assert.deepEqual(tall.log.scrolls, scrollPositions(6000));
  assert.ok(tall.log.scrolls.every((y, i, all) => i === 0 || y > all[i - 1]));
  assert.deepEqual(four.pictures.map((p) => p.mime), Array(4).fill('image/jpeg'));
  assert.match(four.pictures[0].name, /^example\.org \(top of the page\)$/);
  assert.match(four.pictures[1].name, /down the page, 1/);
  assert.equal(four.pictures[0].width, Math.round(VIEW.width * 1.25), "the size of the photograph, a high-density display being 1.25 times the view");
  assert.ok(Buffer.isBuffer(four.pictures[0].bytes));
});

test('an address that is not a plain public https website name is refused before any window is made', async () => {
  let made = 0;
  const options = { createWindow: () => { made += 1; return fakeWindow(); }, lookupHost: PUBLIC, wait: noWait };
  for (const url of ['http://example.org', 'file:///C:/secret', 'https://localhost', 'https://127.0.0.1/', 'https://192.168.1.1', 'https://user:pw@example.org', 'https://example.org:8443', 'not a url', '', 'https://intranet']) {
    const result = await captureSite(url, options);
    assert.equal(result.ok, false, url);
  }
  for (const address of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '::1', 'fd00::1']) {
    const result = await captureSite('https://sneaky.example.org', { ...options, lookupHost: async () => [{ address, family: address.includes(':') ? 6 : 4 }] });
    assert.match(result.error, /not a public website/, address);
  }
  assert.equal(made, 0, 'no window was ever made for these');
});

test('a page that fails to load, or never finishes, ends with a plain message and the window is destroyed', async () => {
  const failing = fakeWindow({ fail: 'ERR_NAME_NOT_RESOLVED' });
  const failed = await captureSite('https://example.org', { createWindow: () => failing, lookupHost: PUBLIC, wait: noWait });
  assert.equal(failed.ok, false);
  assert.match(failed.error, /did not load/);
  assert.equal(failing.log.destroyed, true);
  const hanging = fakeWindow({ never: true });
  const slow = await captureSite('https://example.org', { createWindow: () => hanging, lookupHost: PUBLIC, wait: noWait, loadTimeoutMs: 30 });
  assert.match(slow.error, /too long/);
  assert.equal(hanging.log.destroyed, true);
  const blank = fakeWindow({ blank: true });
  assert.match((await captureSite('https://example.org', { createWindow: () => blank, lookupHost: PUBLIC, wait: noWait })).error, /nothing that could be photographed/);
});

test('the request policy lets through https to public hosts and inline data, and nothing else', async () => {
  const lookups = [];
  const allow = createRequestPolicy(async (host) => { lookups.push(host); return host.startsWith('internal') ? [{ address: '10.0.0.5', family: 4 }] : host === 'mixed.example.org' ? [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }] : [{ address: '93.184.216.34', family: 4 }]; });
  assert.equal(await allow('https://cdn.example.org/a.png'), true);
  assert.equal(await allow('https://cdn.example.org/b.css'), true);
  assert.deepEqual(lookups, ['cdn.example.org'], 'one look-up per host');
  assert.equal(await allow('data:image/png;base64,AAAA'), true);
  for (const bad of ['http://cdn.example.org/a.png', 'ws://cdn.example.org/socket', 'wss://cdn.example.org/socket', 'file:///C:/x', 'ftp://example.org', 'chrome://gpu', 'https://localhost/x', 'https://127.0.0.1:8188/api', 'https://[::1]/x', 'https://192.168.0.7/', 'https://intranet/x', 'https://internal.example.org/x', 'https://mixed.example.org/x', 'not a url']) {
    assert.equal(await allow(bad), false, bad);
  }
  const broken = createRequestPolicy(async () => { throw new Error('ENOTFOUND'); });
  assert.equal(await broken('https://nowhere.example.org/'), false);
});

test('the real window is built with nothing of the user in it: memory-only session, sandbox, no permissions, no downloads, no pop-ups, cancelled bad requests', async () => {
  const seen = {};
  class FakeBrowserWindow {
    constructor(options) { seen.options = options; this.webContents = { setWindowOpenHandler: (fn) => { seen.open = fn; } }; }
    setMenuBarVisibility() {}
    on(name, fn) { seen[`on:${name}`] = fn; }
  }
  const handlers = {};
  const fakeSession = { fromPartition: (partition) => { seen.partition = partition; return { setPermissionRequestHandler: (fn) => { handlers.permission = fn; }, setPermissionCheckHandler: (fn) => { handlers.check = fn; }, on: (name, fn) => { handlers[name] = fn; }, webRequest: { onBeforeRequest: (_filter, fn) => { handlers.request = fn; } }, clearStorageData: () => { seen.cleared = true; } }; } };
  const allow = createRequestPolicy(PUBLIC);
  makeWindowFactory({ BrowserWindow: FakeBrowserWindow, session: fakeSession })({ allow });
  const prefs = seen.options.webPreferences;
  assert.equal(seen.options.show, false);
  assert.equal(prefs.sandbox, true); assert.equal(prefs.nodeIntegration, false); assert.equal(prefs.contextIsolation, true);
  assert.equal(prefs.preload, undefined, 'no preload: the page gets no bridge to the app');
  assert.equal(prefs.partition, seen.partition);
  assert.ok(!prefs.partition.startsWith('persist:'), 'memory only');
  let granted = 'unset'; handlers.permission({}, 'media', (yes) => { granted = yes; });
  assert.equal(granted, false);
  assert.equal(handlers.check(), false);
  let prevented = false; handlers['will-download']({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.deepEqual(seen.open(), { action: 'deny' });
  const answer = (url) => new Promise((resolve) => handlers.request({ url }, resolve));
  assert.deepEqual(await answer('https://cdn.example.org/a.js'), { cancel: false });
  assert.deepEqual(await answer('http://cdn.example.org/a.js'), { cancel: true });
  assert.deepEqual(await answer('https://127.0.0.1:38108/api/tools'), { cancel: true });
  seen['on:closed']();
  assert.equal(seen.cleared, true);
});

test('the channel registers and says why an address was refused', async () => {
  const handlers = {};
  class W { constructor() { this.webContents = {}; } }
  register({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, BrowserWindow: W, session: { fromPartition: () => ({}) } });
  assert.deepEqual(Object.keys(handlers), ['reel:captureSite']);
  assert.deepEqual(await handlers['reel:captureSite']({}, { url: 'http://example.org' }), { ok: false, error: 'Only https addresses can be read.' });
  assert.deepEqual(await handlers['reel:captureSite']({}, null), { ok: false, error: 'That is not a web address.' });
});

test('the channel sends pictures as base64, and a second page is refused while the first is being photographed', async () => {
  const handlers = {};
  let finish;
  const capture = () => new Promise((resolve) => { finish = () => resolve({ ok: true, finalUrl: 'https://example.org/', pictures: [{ name: 'a', mime: 'image/jpeg', bytes: Buffer.from('abc'), width: 1280, height: 800 }] }); });
  register({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, BrowserWindow: class {}, session: { fromPartition: () => ({}) }, capture });
  const first = handlers['reel:captureSite']({}, { url: 'https://example.org' });
  assert.deepEqual(await handlers['reel:captureSite']({}, { url: 'https://example.org/other' }), { ok: false, error: 'A page is already being photographed.' });
  finish();
  const done = await first;
  assert.deepEqual(done, { ok: true, finalUrl: 'https://example.org/', pictures: [{ name: 'a', mime: 'image/jpeg', base64: Buffer.from('abc').toString('base64'), width: 1280, height: 800 }] });
  // and the guard is released afterwards
  const again = handlers['reel:captureSite']({}, { url: 'https://example.org' });
  finish();
  assert.equal((await again).ok, true);
});
