const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createRecentProjectsStore, sanitize, MAX_ENTRIES } = require('./recent-projects-store');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'recent-store-'));

test('a list written can be read back, with the optional fields kept', async () => {
  const dir = tmp();
  try {
    const store = createRecentProjectsStore({ dir });
    const list = [
      { path: 'F:/films/A', name: 'A', lastOpened: '2026-12-01T10:00:00Z', lastSavedAt: '2026-12-01T11:00:00Z', projectGroup: 'Series', projectSubgroup: 'S1' },
      { path: 'F:/films/B', name: 'B', lastOpened: '2026-11-30T10:00:00Z' },
    ];
    assert.equal(await store.write(list), 2);
    assert.deepEqual(await store.read(), list);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('no file, or a file that is not a list, reads as an empty list', async () => {
  const dir = tmp();
  try {
    const store = createRecentProjectsStore({ dir: path.join(dir, 'not-there-yet') });
    assert.deepEqual(await store.read(), []);
    fs.writeFileSync(path.join(dir, 'recent-projects.json'), '{"oops": true}');
    assert.deepEqual(await createRecentProjectsStore({ dir }).read(), []);
    fs.writeFileSync(path.join(dir, 'recent-projects.json'), 'not json at all');
    assert.deepEqual(await createRecentProjectsStore({ dir }).read(), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('malformed and repeated entries are dropped, the list is capped, and no temporary file is left', async () => {
  assert.deepEqual(sanitize([null, 5, { name: 'no path' }, { path: '  ' }, { path: 'a', name: 7 }, { path: 'a', name: 'again' }]), [{ path: 'a', name: '', lastOpened: '' }]);
  const many = Array.from({ length: MAX_ENTRIES + 10 }, (_v, i) => ({ path: `p${i}`, name: `n${i}`, lastOpened: '' }));
  assert.equal(sanitize(many).length, MAX_ENTRIES);
  const dir = tmp();
  try {
    await createRecentProjectsStore({ dir }).write(many);
    assert.deepEqual(fs.readdirSync(dir), ['recent-projects.json']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
