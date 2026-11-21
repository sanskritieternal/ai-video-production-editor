const test = require('node:test');
const assert = require('node:assert/strict');
const { createBatchGuard } = require('./batch-guard');

const fakeBlocker = () => {
  const log = [];
  let next = 1;
  return { log, start: (kind) => { log.push(`start:${kind}`); return next++; }, stop: (id) => { log.push(`stop:${id}`); } };
};

test('one blocker is held while any batch runs and dropped when the last one ends', () => {
  const blocker = fakeBlocker();
  const guard = createBatchGuard({ powerSaveBlocker: blocker });
  assert.equal(guard.acquire().awake, true);
  guard.acquire();
  guard.release();
  assert.deepEqual(blocker.log, ['start:prevent-app-suspension']);
  guard.release();
  assert.deepEqual(blocker.log, ['start:prevent-app-suspension', 'stop:1']);
  assert.deepEqual(guard.state(), { holders: 0, awake: false });
});

test('releasing with nothing held changes nothing, and releaseAll clears every holder', () => {
  const blocker = fakeBlocker();
  const guard = createBatchGuard({ powerSaveBlocker: blocker });
  assert.equal(guard.release().holders, 0);
  guard.acquire(); guard.acquire(); guard.acquire();
  guard.releaseAll();
  assert.deepEqual(guard.state(), { holders: 0, awake: false });
  assert.equal(blocker.log.filter((entry) => entry.startsWith('stop')).length, 1);
});

test('free space is read from the nearest folder that exists', async () => {
  const calls = [];
  const guard = createBatchGuard({
    statfs: async (target) => {
      calls.push(target);
      if (calls.length < 3) throw new Error('ENOENT');
      return { bsize: 4096, bavail: 1000, blocks: 4000 };
    },
  });
  const result = await guard.freeSpace('/a/b/c');
  assert.equal(result.ok, true);
  assert.equal(result.freeBytes, 4096 * 1000);
  assert.equal(result.totalBytes, 4096 * 4000);
  assert.equal(calls.length, 3);
});

test('a drive that cannot be read gives an error, not a crash', async () => {
  const guard = createBatchGuard({ statfs: async () => { throw new Error('denied'); } });
  const result = await guard.freeSpace('/x');
  assert.equal(result.ok, false);
});
