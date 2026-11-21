const test = require('node:test');
const assert = require('node:assert/strict');
const { safeExternalUrl, isStudioNavigation } = require('./navigation-guard');

test('only safe external HTTPS links are opened', () => {
  assert.equal(safeExternalUrl('https://example.com/help'), 'https://example.com/help');
  for (const url of ['javascript:alert(1)', 'file:///private', 'http://example.com', 'https://127.0.0.1/', 'https://user:pass@example.com/']) {
    assert.equal(safeExternalUrl(url), null);
  }
});

test('Studio navigation stays on its loaded page', () => {
  assert.equal(isStudioNavigation('http://127.0.0.1:5173/studio.html#project', 'http://127.0.0.1:5173/studio.html'), true);
  assert.equal(isStudioNavigation('https://example.com/', 'http://127.0.0.1:5173/studio.html'), false);
  assert.equal(isStudioNavigation('http://127.0.0.1:5173/admin', 'http://127.0.0.1:5173/studio.html'), false);
});
