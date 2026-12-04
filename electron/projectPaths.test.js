const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { resolveProjectPath, toFileUrl } = require('./projectPaths');

// A Windows-style root only means something on Windows; elsewhere use a POSIX one, so the same assertions hold on both.
const WIN = process.platform === 'win32';
const ROOT = WIN ? path.join('C:', 'Projects', 'MyVideo') : path.join(path.sep, 'projects', 'MyVideo');
const OUTSIDE = WIN ? path.join('C:', 'Windows', 'System32', 'config') : path.join(path.sep, 'etc', 'passwd');

test('resolveProjectPath accepts an ordinary relative path inside the project', () => {
  const target = resolveProjectPath(ROOT, path.join('media', 'clip.mp4'));
  assert.equal(target, path.join(ROOT, 'media', 'clip.mp4'));
});

test('resolveProjectPath rejects a path that escapes the project folder with ../', () => {
  assert.throws(() => resolveProjectPath(ROOT, path.join('..', '..', '..', 'Users', 'victim', '.ssh', 'id_rsa')), /escapes the project folder/);
});

test('resolveProjectPath rejects an absolute path outside the project folder', () => {
  assert.throws(() => resolveProjectPath(ROOT, OUTSIDE), /escapes the project folder/);
});

test('resolveProjectPath rejects a path that only looks like a sibling (prefix match, not a real subdirectory)', () => {
  // "MyVideo2" starts with "MyVideo" as a string, but is not inside it on disk.
  assert.throws(() => resolveProjectPath(ROOT, path.join('..', 'MyVideo2', 'secret.txt')), /escapes the project folder/);
});

test('toFileUrl returns a real file:// URL for a path inside the project', () => {
  const url = toFileUrl(ROOT, path.join('media', 'clip.mp4'));
  assert.match(url, WIN ? /^file:\/\/\/?C:\/Projects\/MyVideo\/media\/clip\.mp4$/ : /^file:\/\/\/projects\/MyVideo\/media\/clip\.mp4$/);
});

test('toFileUrl falls back to an empty string instead of ever pointing outside the project, e.g. for a path taken from someone else\'s project.json', () => {
  assert.equal(toFileUrl(ROOT, path.join('..', '..', '..', 'Users', 'victim', '.ssh', 'id_rsa')), '');
});
