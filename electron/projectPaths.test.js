const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { resolveProjectPath, toFileUrl } = require('./projectPaths');

const ROOT = path.join('C:', 'Projects', 'MyVideo');

test('resolveProjectPath accepts an ordinary relative path inside the project', () => {
  const target = resolveProjectPath(ROOT, path.join('media', 'clip.mp4'));
  assert.equal(target, path.join(ROOT, 'media', 'clip.mp4'));
});

test('resolveProjectPath rejects a path that escapes the project folder with ../', () => {
  assert.throws(() => resolveProjectPath(ROOT, path.join('..', '..', '..', 'Users', 'victim', '.ssh', 'id_rsa')), /escapes the project folder/);
});

test('resolveProjectPath rejects an absolute path outside the project folder', () => {
  assert.throws(() => resolveProjectPath(ROOT, path.join('C:', 'Windows', 'System32', 'config')), /escapes the project folder/);
});

test('resolveProjectPath rejects a path that only looks like a sibling (prefix match, not a real subdirectory)', () => {
  // "MyVideo2" starts with "MyVideo" as a string, but is not inside it on disk.
  assert.throws(() => resolveProjectPath(ROOT, path.join('..', 'MyVideo2', 'secret.txt')), /escapes the project folder/);
});

test('toFileUrl returns a real file:// URL for a path inside the project', () => {
  const url = toFileUrl(ROOT, path.join('media', 'clip.mp4'));
  assert.match(url, /^file:\/\/\/?C:\/Projects\/MyVideo\/media\/clip\.mp4$/);
});

test('toFileUrl falls back to an empty string instead of ever pointing outside the project, e.g. for a path taken from someone else\'s project.json', () => {
  assert.equal(toFileUrl(ROOT, path.join('..', '..', '..', 'Users', 'victim', '.ssh', 'id_rsa')), '');
});
