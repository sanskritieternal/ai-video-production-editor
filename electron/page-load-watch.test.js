const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('events');
const { watchPageLoad, RETRY_AFTER_MS } = require('./page-load-watch');

const harness = (load = () => {}) => {
  const webContents = new EventEmitter();
  const lines = [];
  let clock = 0;
  const timers = [];
  let calls = 0;
  const stop = watchPageLoad({
    webContents,
    load: () => { calls += 1; return load(); },
    log: (line) => lines.push(line),
    now: () => clock,
    setTimer: (run, ms) => { const timer = { run, at: clock + ms, done: false }; timers.push(timer); return timer; },
    clearTimer: (timer) => { timer.done = true; },
  });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const advance = async (ms) => {
    await settle();
    const end = clock + ms;
    for (;;) {
      const next = timers.filter((t) => !t.done && t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      clock = next.at; next.done = true; next.run();
      await settle();
    }
    clock = end;
  };
  const fail = (code = -6, main = true) => webContents.emit('did-fail-load', {}, code, 'ERR_FILE_NOT_FOUND', 'file:///x', main);
  return { webContents, lines, advance, fail, stop, calls: () => calls };
};

test('a page that loads is loaded once, with the time in the log and nothing left waiting', async () => {
  const h = harness();
  await h.advance(8000);
  h.webContents.emit('did-finish-load');
  await h.advance(600000);
  assert.equal(h.calls(), 1);
  assert.deepEqual(h.lines, ['page loaded after 8.0 s']);
});

test('a load that fails is tried again, three more times and then no more', async () => {
  const h = harness();
  await h.advance(1);
  for (const wait of RETRY_AFTER_MS) { h.fail(); await h.advance(wait); }
  assert.equal(h.calls(), 4);
  h.fail();
  await h.advance(60000);
  assert.equal(h.calls(), 4);
  assert.match(h.lines.filter((line) => /failed/.test(line)).at(-1), /page load 4 failed.*no more tries/);
});

test('a replaced load and a failing frame inside the page are not failures; a slow page is written down', async () => {
  const h = harness();
  await h.advance(1);
  h.fail(-3);
  h.fail(-6, false);
  await h.advance(61000);
  assert.equal(h.calls(), 1);
  assert.deepEqual(h.lines, ['page not loaded after 20 s (try 1)', 'page not loaded after 60 s (try 1)']);
});

test('a refused load is written down, and a closed window is left alone', async () => {
  const h = harness(() => Promise.reject(new Error('asar busy')));
  await h.advance(1);
  assert.match(h.lines[0], /page load 1 was refused: asar busy/);
  h.stop();
  h.fail();
  await h.advance(60000);
  assert.equal(h.calls(), 1);
});
