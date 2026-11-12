import test from 'node:test';
import assert from 'node:assert/strict';
import { filterWorkspacesForRole, getAllowedWorkspacesForMode } from './uiModes.ts';

test('AI Assistant workspace is available in every UI mode', () => {
  for (const mode of ['beginner', 'advanced', 'pro'] as const) {
    assert.equal(getAllowedWorkspacesForMode(mode).includes('AI_ASSISTANT'), true, `${mode} should include AI Assistant`);
  }
});

test('AI Assistant is immediately before Review for directors', () => {
  for (const mode of ['advanced', 'pro'] as const) {
    const allowed = filterWorkspacesForRole(getAllowedWorkspacesForMode(mode), true);
    const assistantIndex = allowed.indexOf('AI_ASSISTANT');
    const reviewIndex = allowed.indexOf('REVIEW');
    assert.equal(assistantIndex, reviewIndex - 1);
  }
});

test('role filtering never removes AI Assistant', () => {
  const pro = getAllowedWorkspacesForMode('pro');
  assert.equal(filterWorkspacesForRole(pro, true).includes('AI_ASSISTANT'), true);
  assert.equal(filterWorkspacesForRole(pro, false).includes('AI_ASSISTANT'), true);
});
