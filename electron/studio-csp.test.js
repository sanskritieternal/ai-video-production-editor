// Audit F-015 (the part that can be held without a live check): the editor page's content security policy keeps its strict parts.
// frame-src is narrowed to the World Labs viewer (the only frame the editor shows). Not changed: the wide https img/media sources (provider CDNs and custom endpoints cannot be listed), any localhost port;
// each needs a list of the hosts the app really uses and a live check before it can be narrowed or widened.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'studio.html'), 'utf8');
const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] || '';
const directive = (name) => policy.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) || '';

test('scripts run only from the app itself, with no inline or eval allowance', () => {
  assert.equal(directive('script-src'), "script-src 'self'");
});

test('no plug-in objects, no other base address, forms go only to the app', () => {
  assert.equal(directive('object-src'), "object-src 'none'");
  assert.equal(directive('base-uri'), "base-uri 'self'");
  assert.equal(directive('form-action'), "form-action 'self'");
});

test('the page may only call out to itself and to this computer', () => {
  const sources = directive('connect-src').split(/\s+/).slice(1);
  assert.ok(sources.includes("'self'"));
  for (const source of sources) {
    assert.ok(source === "'self'" || /^(http|ws):\/\/(127\.0\.0\.1|localhost):\*$/.test(source), `connect-src opens to ${source}`);
  }
});

test('frames may show only the World Labs viewer, and nothing else over https', () => {
  const sources = directive('frame-src').split(/\s+/).slice(1);
  assert.deepEqual(sources, ["'self'", 'https://worldlabs.ai', 'https://*.worldlabs.ai']);
});
