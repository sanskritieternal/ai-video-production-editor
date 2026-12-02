import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_WAITING_TEXT, availabilityFor, bridgeLine, checkOutcome, routeFor } from './aiRoute.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { EMPTY_SETTINGS } from './types.ts';

test('the route is the app model unless the settings say mcp', () => {
  assert.equal(routeFor(undefined), 'app');
  assert.equal(routeFor(null), 'app');
  assert.equal(routeFor({}), 'app', 'an older save has no aiRoute');
  assert.equal(routeFor({ aiRoute: 'mcp' }), 'mcp');
  assert.equal(routeFor({ aiRoute: 'other' as 'app' }), 'app');
  assert.equal(EMPTY_SETTINGS().aiRoute, 'app');
});

test('an old settings row without aiRoute reads as app, and the choice is saved', async () => {
  const backend = createMemoryBackend();
  await backend.put('settings', 'settings', { frameRules: EMPTY_SETTINGS().frameRules, variations: [], imports: [], backupBeforeRedo: false });
  const store = createScriptGenStore(backend);
  assert.equal(routeFor(await store.getSettings()), 'app');
  await store.saveSettings({ ...await store.getSettings(), aiRoute: 'mcp' });
  assert.equal(routeFor(await store.getSettings()), 'mcp');
  assert.equal((await store.getSettings()).backupBeforeRedo, false, 'the other settings are kept');
});

test('the agent route lifts the "model not ready" lock; the app route keeps it', () => {
  const notReady = { available: false, reason: 'No key' };
  assert.deepEqual(availabilityFor('mcp', notReady), { available: true, reason: '' });
  assert.deepEqual(availabilityFor('app', notReady), notReady);
});

test('the Check button says whether the agent saved anything', () => {
  assert.match(checkOutcome({ updatedAt: 'a' }, { updatedAt: 'b' }), /Loaded/);
  assert.match(checkOutcome({ updatedAt: 'a' }, { updatedAt: 'a' }), /Nothing new/);
  assert.match(checkOutcome({ updatedAt: 'a' }, null), /not found/);
  assert.match(AGENT_WAITING_TEXT, /script_generator_get_run/);
});

test('the bridge line tells whether the MCP server runs', () => {
  assert.equal(bridgeLine(null).running, false);
  assert.match(bridgeLine({ server: { running: false, toolCount: 0 } }).message, /not running/);
  const up = bridgeLine({ server: { running: true, toolCount: 812 } });
  assert.equal(up.running, true);
  assert.match(up.message, /812 tools/);
});
