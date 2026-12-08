import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorldViewerUrl } from './worldViewerUrl.ts';

test('accepts https World Labs viewer addresses', () => {
  assert.equal(isWorldViewerUrl('https://marble.worldlabs.ai/world/abc'), true);
  assert.equal(isWorldViewerUrl('https://worldlabs.ai/x'), true);
});

test('refuses other hosts, look-alikes, other schemes and credentials', () => {
  for (const bad of ['https://evil.example/x', 'https://worldlabs.ai.evil.example/x', 'https://notworldlabs.ai/x', 'http://marble.worldlabs.ai/x', 'javascript:alert(1)', 'https://user:pw@marble.worldlabs.ai/x', 'nonsense', '', null, undefined]) {
    assert.equal(isWorldViewerUrl(bad), false, String(bad));
  }
});
