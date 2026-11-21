import test from 'node:test';
import assert from 'node:assert/strict';
import { cancelStudioAgentTask, loadStudioAgentHandoffRecord, loadStudioAgentHandoffStore, saveStudioAgentHandoffRecord, STUDIO_AGENT_HANDOFF_KEY, transferStudioAgentHandoffs } from './studioAgentHandoffStore.ts';
import type { StudioAgentTask } from '../types.ts';

const memoryStorage = () => { const values = new Map<string, string>(); return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), values }; };
const task = (id: string): StudioAgentTask => ({ id, title: 'Run', goal: 'Goal', agent: 'automation', status: 'running', policy: 'safe_auto', createdAt: '2026-01-01', updatedAt: '2026-01-01', steps: [{ id: 'one', title: 'One', status: 'completed', updatedAt: '2026-01-01' }, { id: 'two', title: 'Two', status: 'running', updatedAt: '2026-01-01' }, { id: 'three', title: 'Three', status: 'pending', updatedAt: '2026-01-01' }] });

test('handoff records remain isolated by project and thread', () => {
  const storage = memoryStorage();
  saveStudioAgentHandoffRecord(storage as any, { projectId: 'a', threadId: 'one', tasks: [task('a1')], activeTaskId: 'a1', approvalBundle: null, yielded: true, yieldReason: 'Manual takeover', pendingApproval: null, pendingInput: null, updatedAt: '' });
  saveStudioAgentHandoffRecord(storage as any, { projectId: 'a', threadId: 'two', tasks: [task('a2')], activeTaskId: 'a2', approvalBundle: null, yielded: false, yieldReason: null, pendingApproval: null, pendingInput: null, updatedAt: '' });
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'a', 'one').tasks[0].id, 'a1');
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'a', 'two').tasks[0].id, 'a2');
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'b', 'one').tasks.length, 0);
  assert.ok(storage.values.has(STUDIO_AGENT_HANDOFF_KEY));
});

test('cancelled runs preserve completed work and leave future work resumable', () => {
  const cancelled = cancelStudioAgentTask(task('run'), 'Stopped by user.');
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(cancelled.steps.map((step) => step.status), ['completed', 'cancelled', 'pending']);
  assert.equal(cancelled.steps[1].detail, 'Stopped by user.');
});

test('damaged storage fails closed to an empty record', () => {
  const storage = memoryStorage(); storage.setItem(STUDIO_AGENT_HANDOFF_KEY, '{bad');
  assert.deepEqual(loadStudioAgentHandoffStore(storage as any), { version: 1, contexts: {} });
});

test('first save moves handoffs and Save As copies them to remapped threads', () => {
  const storage = memoryStorage();
  saveStudioAgentHandoffRecord(storage as any, { projectId: 'unsaved', threadId: 'old', tasks: [task('run')], activeTaskId: 'run', approvalBundle: null, yielded: false, yieldReason: null, pendingApproval: null, pendingInput: null, updatedAt: '' });
  transferStudioAgentHandoffs(storage as any, 'unsaved', 'saved-a', new Map([['old', 'new-a']]), 'move');
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'unsaved', 'old').tasks.length, 0);
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'saved-a', 'new-a').tasks[0].originProjectId, 'saved-a');
  transferStudioAgentHandoffs(storage as any, 'saved-a', 'saved-b', new Map([['new-a', 'new-b']]), 'copy');
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'saved-a', 'new-a').tasks.length, 1);
  assert.equal(loadStudioAgentHandoffRecord(storage as any, 'saved-b', 'new-b').tasks[0].originThreadId, 'new-b');
});

test('an in-flight run becomes an actionable retry after app restart', () => {
  const storage = memoryStorage();
  saveStudioAgentHandoffRecord(storage as any, { projectId: 'a', threadId: 'one', tasks: [task('run')], activeTaskId: 'run', approvalBundle: null, yielded: false, yieldReason: null, pendingApproval: null, pendingInput: null, updatedAt: '' });
  const restored = loadStudioAgentHandoffRecord(storage as any, 'a', 'one').tasks[0];
  assert.equal(restored.status, 'failed');
  assert.equal(restored.steps[1].status, 'failed');
  assert.match(restored.resultSummary || '', /previous app session ended/i);
});
