const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { resolveSourcePath, ensureFilenameExtension } = require('./ffmpeg-handler');

test('ensureFilenameExtension strips a traversal attempt down to its basename', () => {
  assert.equal(ensureFilenameExtension('../../../Windows/System32/evil', 'mp4'), 'evil.mp4');
  assert.equal(ensureFilenameExtension('..\\..\\evil', 'mp4'), 'evil.mp4');
  assert.equal(ensureFilenameExtension('My Final Cut.mov', 'mp4'), 'My Final Cut.mp4');
  assert.equal(ensureFilenameExtension('', 'mp4'), 'export.mp4');
});

test('resolveSourcePath does not let a mediaItem.path escape the project folder', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-ffmpeg-paths-'));
  try {
    const outsideFile = path.join(os.tmpdir(), `studio-outside-${Date.now()}.txt`);
    fs.writeFileSync(outsideFile, 'secret');
    try {
      const traversal = path.relative(root, outsideFile);
      const resolved = resolveSourcePath(root, { path: traversal, url: '', sourceUrl: '' });
      assert.notEqual(resolved, outsideFile, 'a path.join of the traversal would have resolved to the outside file');
      assert.equal(resolved, null, 'with no other media reference, resolution finds nothing rather than escaping the project');
    } finally {
      fs.rmSync(outsideFile, { force: true });
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resolveSourcePath still resolves an ordinary path inside the project', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-ffmpeg-paths-'));
  try {
    fs.mkdirSync(path.join(root, 'media'));
    fs.writeFileSync(path.join(root, 'media', 'clip.mp4'), 'data');
    const resolved = resolveSourcePath(root, { path: path.join('media', 'clip.mp4'), url: '', sourceUrl: '' });
    assert.equal(resolved, path.join(root, 'media', 'clip.mp4'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
