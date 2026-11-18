const test = require('node:test');
const assert = require('node:assert/strict');
const { pickToolTarget } = require('./tool-target');

const win = (name, { visible = true, destroyed = false } = {}) => ({ isDestroyed: () => destroyed, isVisible: () => visible, webContents: { name } });
const host = (name, destroyed = false) => ({ name, isDestroyed: () => destroyed });

test('calls go to the renderer that registered the tools, even when its window is minimized', () => {
  const editor = host('editor');
  // The editor is minimized (not visible) and a hidden helper window comes first in the list.
  const windows = [win('midjourney-helper', { visible: false }), win('editor-window', { visible: false })];
  assert.equal(pickToolTarget(editor, windows), editor);
});

test('before registration, or after that renderer is gone, a visible window is used, then the first', () => {
  const windows = [win('helper', { visible: false }), win('editor', { visible: true })];
  assert.equal(pickToolTarget(null, windows).name, 'editor');
  assert.equal(pickToolTarget(host('old', true), windows).name, 'editor');
  assert.equal(pickToolTarget(null, [win('a', { visible: false }), win('b', { visible: false })]).name, 'a');
  assert.equal(pickToolTarget(null, [win('gone', { destroyed: true })]), null);
  assert.equal(pickToolTarget(null, []), null);
});
