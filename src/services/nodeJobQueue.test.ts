import test from 'node:test';
import assert from 'node:assert/strict';
import { canCancelNodeJob, canRetryNodeJob, createNodeJob, normalizeNodeJobs, recoverInterruptedNodeJobs, updateNodeJob } from './nodeJobQueue.ts';

test('normalization rejects malformed jobs and preserves compatible completed history', () => {
  const jobs = normalizeNodeJobs([null, { id: 'bad' }, {
    id: 'job-1', status: 'completed', createdAt: '2026-11-11T00:00:00.000Z', executionMode: 'local',
    steps: [{ id: 's1', nodeId: 'output-1', label: 'Output', status: 'completed', detail: 'Saved', outputMediaId: 'media-1' }],
    outputMediaIds: ['media-1'],
  }]);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].steps[0].outputMediaId, 'media-1');
});

test('active jobs recover as interrupted without automatic resubmission', () => {
  const job = createNodeJob({ id: 'job-1', graphFingerprint: 'graph', executionMode: 'hybrid', now: '2026-11-11T00:00:00.000Z', steps: [{ id: 's1', nodeId: 'video-1', label: 'Video', detail: 'video generate' }] });
  const [recovered] = recoverInterruptedNodeJobs([{ ...job, status: 'running', steps: [{ ...job.steps[0], status: 'running' }] }], '2026-11-11T00:01:00.000Z');
  assert.equal(recovered.status, 'interrupted');
  assert.equal(recovered.steps[0].status, 'interrupted');
  assert.match(recovered.error || '', /Nothing was automatically resubmitted/);
  assert.equal(canRetryNodeJob(recovered), true);
  assert.equal(canCancelNodeJob(recovered), false);
});

test('job updates retain stable identity and creation time', () => {
  const job = createNodeJob({ id: 'job-1', graphFingerprint: 'graph', executionMode: 'local', now: '2026-11-11T00:00:00.000Z', steps: [] });
  const [updated] = updateNodeJob([job], 'job-1', { id: 'changed', status: 'completed', createdAt: 'changed' }, '2026-11-11T00:02:00.000Z');
  assert.equal(updated.id, 'job-1');
  assert.equal(updated.createdAt, '2026-11-11T00:00:00.000Z');
  assert.equal(updated.status, 'completed');
  assert.equal(updated.updatedAt, '2026-11-11T00:02:00.000Z');
});

test('a resumed run keeps what the earlier run finished and runs only the rest (audit D-019)', async () => {
  const { finishedSteps, createNodeJob, updateNodeJob } = await import('./nodeJobQueue.ts');
  let jobs = [createNodeJob({ id: 'j1', graphFingerprint: 'f', executionMode: 'hybrid', steps: [
    { id: 's1', nodeId: 'n1', label: 'A', detail: '' }, { id: 's2', nodeId: 'n2', label: 'B', detail: '' }, { id: 's3', nodeId: 'n3', label: 'C', detail: '' }, { id: 's4', nodeId: 'n4', label: 'D', detail: '' },
  ] })];
  jobs = updateNodeJob(jobs, 'j1', {
    status: 'interrupted',
    steps: [
      { id: 's1', nodeId: 'n1', label: 'A', detail: '', status: 'completed', outputMediaId: 'media-1' },
      { id: 's2', nodeId: 'n2', label: 'B', detail: '', status: 'completed', outputMediaId: 'media-gone' },
      { id: 's3', nodeId: 'n3', label: 'C', detail: '', status: 'completed' },
      { id: 's4', nodeId: 'n4', label: 'D', detail: '', status: 'failed' },
    ],
    textOutputs: [{ id: 'llm-1-n3', model: 'LLM', text: 'hello' }],
  });
  const kept = finishedSteps(jobs[0], (id) => id !== 'media-gone');
  assert.deepEqual([...kept.nodeIds].sort(), ['n1', 'n3']);
  assert.deepEqual(kept.outputMediaIds, ['media-1']);
  assert.deepEqual(kept.textOutputs.map((entry) => entry.text), ['hello']);
});
