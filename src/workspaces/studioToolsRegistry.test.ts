import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_TOOLS,
  checkStudioTools,
  findStudioTool,
  isStudioToolId,
  studioToolIdsForMode,
  studioToolsForGroup,
  type StudioToolEntry,
} from './studioToolsRegistry.ts';
import { getAllowedWorkspacesForMode } from '../config/uiModes.ts';

const sample = (over: Partial<StudioToolEntry> & { id: string }): StudioToolEntry => ({
  name: 'Sample',
  description: 'A sample tool.',
  icon: (() => null) as unknown as StudioToolEntry['icon'],
  group: 'CREATE',
  load: async () => ({ default: () => null }),
  ...over,
});

const BUILTIN = ['DASHBOARD', 'VOICE', 'EXPORT'];

test('the shipped registry is valid', () => {
  assert.deepEqual(checkStudioTools(STUDIO_TOOLS, BUILTIN), []);
});

test('checkStudioTools reports bad ids, duplicates and clashes with built-in pages', () => {
  const problems = checkStudioTools(
    [sample({ id: 'reel' }), sample({ id: 'REEL_MAKER' }), sample({ id: 'REEL_MAKER' }), sample({ id: 'VOICE' }), sample({ id: 'NO_NAME', name: ' ' })],
    BUILTIN,
  );
  assert.ok(problems.some((p) => p.startsWith('reel:') && p.includes('UPPER_SNAKE_CASE')));
  assert.ok(problems.some((p) => p.startsWith('REEL_MAKER:') && p.includes('twice')));
  assert.ok(problems.some((p) => p.startsWith('VOICE:') && p.includes('built-in')));
  assert.ok(problems.some((p) => p.startsWith('NO_NAME:') && p.includes('empty name')));
});

test('lookup helpers read the list they are given', () => {
  const list = [sample({ id: 'A_TOOL', group: 'CREATE' }), sample({ id: 'B_TOOL', group: 'REVIEW', modes: ['pro'] })];
  assert.equal(isStudioToolId('A_TOOL', list), true);
  assert.equal(isStudioToolId('VOICE', list), false);
  assert.equal(findStudioTool('B_TOOL', list)?.group, 'REVIEW');
  assert.deepEqual(studioToolsForGroup('CREATE', list).map((t) => t.id), ['A_TOOL']);
  assert.deepEqual(studioToolIdsForMode('beginner', list), ['A_TOOL']);
  assert.deepEqual(studioToolIdsForMode('pro', list), ['A_TOOL', 'B_TOOL']);
});

test('registered tools add their pages to the modes they list, once, and leave the built-in pages alone', () => {
  for (const mode of ['beginner', 'advanced', 'pro'] as const) {
    const allowed = getAllowedWorkspacesForMode(mode);
    assert.equal(new Set(allowed).size, allowed.length, `${mode} has no duplicates`);
    assert.ok(allowed.includes('VOICE'));
    for (const tool of STUDIO_TOOLS) {
      const shown = !tool.modes || (tool.modes as readonly string[]).includes(mode);
      assert.equal(allowed.includes(tool.id as never), shown, `${tool.id} in ${mode}`);
    }
  }
});
