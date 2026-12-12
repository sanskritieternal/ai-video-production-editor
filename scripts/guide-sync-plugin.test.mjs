import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { handleGuideSync } from './guide-sync-plugin.mjs';
import { makeFixtureRepo } from './docs-gen/fixture.mjs';

const local = '127.0.0.1';

test('only this computer may ask, and a run needs the header', () => {
  const root = makeFixtureRepo(Array.from({ length: 30 }, (_, i) => `f${i}`));
  assert.equal(handleGuideSync({ method: 'GET', headers: {}, remoteAddress: '192.168.1.5' }, root).code, 403);
  assert.equal(handleGuideSync({ method: 'POST', headers: {}, remoteAddress: local }, root).code, 403);
  assert.equal(handleGuideSync({ method: 'DELETE', headers: {}, remoteAddress: local }, root).code, 405);
  assert.equal(fs.existsSync(`${root}/docs`), false, 'a refused request writes nothing');
});

test('GET checks without writing; POST syncs', () => {
  const root = makeFixtureRepo(Array.from({ length: 30 }, (_, i) => `f${i}`));
  const check = handleGuideSync({ method: 'GET', headers: {}, remoteAddress: local }, root);
  assert.equal(check.body.status, 'stale');
  assert.equal(fs.existsSync(`${root}/docs`), false);
  const run = handleGuideSync({ method: 'POST', headers: { 'x-guide-sync': '1' }, remoteAddress: '::1' }, root);
  assert.equal(run.body.status, 'ok');
  assert.equal(handleGuideSync({ method: 'GET', headers: {}, remoteAddress: local }, root).body.status, 'unchanged');
});
