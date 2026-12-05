const test = require('node:test');
const assert = require('node:assert/strict');
const { createDevServerLoader } = require('./dev-server-loader');

const URLS = ['http://localhost:5173/studio.html', 'http://127.0.0.1:5173/studio.html'];

/** A window whose dev server starts answering at `answersAt` milliseconds of a fake clock. */
const setup = ({ answersAt, destroyAt = Infinity }) => {
  let clock = 0;
  const tried = [];
  const help = [];
  const win = {
    isDestroyed: () => clock >= destroyAt,
    loadURL: async (url) => {
      tried.push(url);
      if (clock < answersAt) throw new Error('ERR_CONNECTION_REFUSED');
    },
  };
  const loader = createDevServerLoader({
    win, urls: URLS, showHelp: () => { help.push(clock); }, retryMs: 600, helpAfterMs: 30_000,
    now: () => clock, wait: async (ms) => { clock += ms; }, log: () => {},
  });
  return { loader, tried, help };
};

test('a dev server that answers after a minute is still loaded, with the help page shown once meanwhile', async () => {
  const { loader, tried, help } = setup({ answersAt: 60_000 });
  assert.equal(await loader.load(), URLS[tried.length % 2 === 1 ? 0 : 1]);
  assert.equal(help.length, 1);
  assert.ok(help[0] >= 30_000 && help[0] < 60_000);
});

test('a server that answers at once is loaded on the first address, without a help page', async () => {
  const { loader, tried, help } = setup({ answersAt: 0 });
  assert.equal(await loader.load(), URLS[0]);
  assert.deepEqual(tried, [URLS[0]]);
  assert.deepEqual(help, []);
});

test('a second call while loading joins the first, and a closed window ends the tries', async () => {
  const { loader, tried } = setup({ answersAt: Infinity, destroyAt: 3000 });
  const first = loader.load();
  assert.equal(loader.load(), first);
  assert.equal(loader.isLoading(), true);
  assert.equal(await first, null);
  assert.equal(tried.length, 5);
  assert.equal(loader.isLoading(), false);
});
