import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyConnectSources, extraConnectSources } from './csp-hosts.mjs';

test('a hosted Supabase project adds its web address and its realtime socket', () => {
  assert.deepEqual(extraConnectSources({ supabaseUrl: 'https://abcd1234.supabase.co' }), ['https://abcd1234.supabase.co', 'wss://abcd1234.supabase.co']);
  assert.deepEqual(extraConnectSources({ supabaseUrl: 'https://abcd1234.supabase.co/rest/v1/?x=1' }), ['https://abcd1234.supabase.co', 'wss://abcd1234.supabase.co']);
});

test('a Hocuspocus server adds only its own address', () => {
  assert.deepEqual(extraConnectSources({ hocuspocusUrl: 'wss://collab.example.com:1234/room' }), ['wss://collab.example.com:1234']);
  assert.deepEqual(extraConnectSources({ hocuspocusUrl: 'ws://192.168.1.20:1234' }), ['ws://192.168.1.20:1234']);
});

test('nothing is added for a missing, odd or unsafe address', () => {
  for (const bad of [undefined, '', 'not a url', 'http://plain.example.com', 'ftp://x.example.com', 'https://user:pass@x.example.com', 'https://*.example.com']) {
    assert.deepEqual(extraConnectSources({ supabaseUrl: bad }), [], String(bad));
  }
  for (const bad of [undefined, 'https://collab.example.com', 'http://collab.example.com', 'ws://*.example.com', 'wss://user:pw@h.example.com']) {
    assert.deepEqual(extraConnectSources({ hocuspocusUrl: bad }), [], String(bad));
  }
});

test('the same host given twice is added once', () => {
  assert.deepEqual(extraConnectSources({ supabaseUrl: 'https://a.example.com', hocuspocusUrl: 'wss://a.example.com' }), ['https://a.example.com', 'wss://a.example.com']);
});

test('the sources go into the connect-src of studio.html and nowhere else', () => {
  const html = readFileSync(new URL('../studio.html', import.meta.url), 'utf8');
  assert.equal(applyConnectSources(html, []), html, 'with no hosts the page is untouched');
  const out = applyConnectSources(html, ['https://a.example.com', 'wss://a.example.com']);
  const directive = (text, name) => (/content="([^"]+)"/.exec(text)?.[1] || '').split(';').map((p) => p.trim()).find((p) => p.startsWith(`${name} `));
  assert.match(directive(out, 'connect-src'), /ws:\/\/localhost:\* https:\/\/a\.example\.com wss:\/\/a\.example\.com$/);
  for (const name of ['script-src', 'img-src', 'media-src', 'frame-src', 'object-src', 'default-src']) assert.equal(directive(out, name), directive(html, name), name);
});
