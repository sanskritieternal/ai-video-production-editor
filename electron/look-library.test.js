const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { sanitizeLooks, readLooks, writeLooks } = require('./look-library');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('malformed and duplicate looks are dropped', () => {
  const looks = sanitizeLooks([
    { id: 'custom:a', label: ' Dust and brass ', prompt: 'desert palette', avoid: 'chrome', imageUrl: PNG, extra: 'x' },
    { id: 'custom:a', label: 'Again', prompt: 'x' },
    { id: 'custom:b', label: 'No prompt' },
    { id: '', label: 'No id', prompt: 'x' },
    null,
    'text',
  ]);
  assert.deepEqual(looks, [{ id: 'custom:a', label: 'Dust and brass', prompt: 'desert palette', avoid: 'chrome', imageUrl: PNG }]);
  assert.deepEqual(sanitizeLooks('nope'), []);
});

test('only image data URLs are kept as thumbnails', () => {
  const [look] = sanitizeLooks([{ id: 'a', label: 'A', prompt: 'p', imageUrl: 'https://example.com/x.png' }]);
  assert.equal(look.imageUrl, undefined);
  const [script] = sanitizeLooks([{ id: 'b', label: 'B', prompt: 'p', imageUrl: 'data:text/html;base64,AAAA' }]);
  assert.equal(script.imageUrl, undefined);
});

test('the library round-trips through its file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'look-library-'));
  const file = path.join(dir, 'nested', 'look-library.json');
  try {
    assert.deepEqual(readLooks(file), []);
    assert.equal(writeLooks(file, [{ id: 'custom:a', label: 'A', prompt: 'p' }, { bad: true }]), 1);
    assert.deepEqual(readLooks(file), [{ id: 'custom:a', label: 'A', prompt: 'p' }]);
    fs.writeFileSync(file, 'not json');
    assert.deepEqual(readLooks(file), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
