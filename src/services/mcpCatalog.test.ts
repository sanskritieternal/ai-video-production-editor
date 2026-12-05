import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMcpCatalog, filterMcpCatalog } from './mcpCatalog.ts';
import type { StudioToolModule } from '../mcp/toolModules';

const handler = () => ({});
const modules: StudioToolModule[] = [{
  id: 'timeline',
  label: 'Timeline',
  tools: [
    { name: 'timeline_get', description: 'Read the timeline', parameters: { type: 'object' }, handler },
    { name: 'timeline_remove', description: 'Remove a clip', parameters: { type: 'object' }, writes: true, destructive: true, handler },
  ],
}];

test('modules keep their flags and extra declarations form their own group without doubles', () => {
  const groups = buildMcpCatalog(modules, [{ name: 'timeline_get' }, { name: 'ask_user', description: 'Ask' }]);
  assert.deepEqual(groups.map((g) => g.id), ['timeline', 'assistant']);
  assert.deepEqual(groups[1].tools.map((t) => t.name), ['ask_user']);
  assert.equal(groups[0].tools[1].destructive, true);
});

test('filters by flag and search words', () => {
  const groups = buildMcpCatalog(modules, [{ name: 'ask_user' }]);
  assert.deepEqual(filterMcpCatalog(groups, '', 'read').flatMap((g) => g.tools.map((t) => t.name)), ['timeline_get']);
  assert.deepEqual(filterMcpCatalog(groups, 'remove clip').flatMap((g) => g.tools.map((t) => t.name)), ['timeline_remove']);
  assert.equal(filterMcpCatalog(groups, '', 'paid').length, 0);
});
