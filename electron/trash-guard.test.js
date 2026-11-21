const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { isInside, unsafeToTrashReason } = require('./trash-guard');

const root = path.parse(process.cwd()).root; // "F:\" on Windows, "/" elsewhere
const at = (...parts) => path.join(root, ...parts);

test('a folder that holds the running app, its data or the home folder is refused', () => {
  const protectedPaths = [
    { path: at('qa', 'p0-01-installed', 'AI Video Production Editor.exe'), label: 'the editor itself' },
    { path: at('Users', 'me', 'AppData', 'editor'), label: "the editor's own data" },
    { path: at('Users', 'me'), label: 'your user folder' },
  ];
  // The QA folder contains the installed app: refuse.
  assert.match(unsafeToTrashReason(at('qa'), protectedPaths), /contains the editor itself/);
  // The install folder itself: refuse.
  assert.match(unsafeToTrashReason(at('qa', 'p0-01-installed'), protectedPaths), /contains the editor itself/);
  // The home folder, or a folder above it: refuse.
  assert.match(unsafeToTrashReason(at('Users', 'me'), protectedPaths), /editor's own data|user folder/);
  assert.match(unsafeToTrashReason(at('Users'), protectedPaths), /Remove from list/);
  // An ordinary project folder next to the app, or inside the home folder: allowed.
  assert.equal(unsafeToTrashReason(at('qa', 'chat-move-test-b'), protectedPaths), null);
  assert.equal(unsafeToTrashReason(at('Users', 'me', 'Documents', 'My Film'), protectedPaths), null);
  // A sibling whose name merely starts the same is not "inside".
  assert.equal(unsafeToTrashReason(at('qa', 'p0-01-inst'), protectedPaths), null);
});

test('a whole drive is never deleted as a project', () => {
  assert.match(unsafeToTrashReason(root, []), /whole drive/);
});

test('isInside compares whole path segments', () => {
  assert.equal(isInside(at('a'), at('a', 'b', 'c')), true);
  assert.equal(isInside(at('a'), at('a')), true);
  assert.equal(isInside(at('a'), at('ab')), false);
  assert.equal(isInside(at('a', 'b'), at('a')), false);
});
