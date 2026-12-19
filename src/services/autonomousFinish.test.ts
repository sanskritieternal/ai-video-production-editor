import test from 'node:test';
import assert from 'node:assert/strict';
import { narrationStatus, roughCutStatus, type FinishDeps } from './autonomousFinish.ts';

const base = (over: Partial<FinishDeps> = {}): FinishDeps => ({
  shots: [{ shot: 1, voiceoverText: 'Hello' }, { shot: 2, voiceoverText: 'World', voiceoverUrl: 'a.mp3' }, { shot: 3 }] as FinishDeps['shots'],
  storyBible: {} as FinishDeps['storyBible'], references: [], setShotPrompts: () => {}, setMediaItems: () => {}, setStoryBible: () => {}, ...over,
});

test('narration: pending lines are counted; the Voice setting that records nothing leaves none pending, with the reason', () => {
  assert.deepEqual(narrationStatus(base()), { pending: 1 });
  assert.equal(narrationStatus(base({ storyBible: { voiceSource: 'model' } as FinishDeps['storyBible'] })).pending, 0);
  assert.match(narrationStatus(base({ storyBible: { voiceSource: 'none' } as FinishDeps['storyBible'] })).detail || '', /No voice/);
  assert.equal(narrationStatus(base({ shots: [{ shot: 1 }] as FinishDeps['shots'] })).pending, 0);
});

test('rough cut: no Timeline is a problem for the person; a filmed shot not on the Timeline is pending; all placed is done', () => {
  assert.match(roughCutStatus(base()).problem || '', /Timeline is not available/);
  const context = (clips: unknown[]) => ({ getState: () => ({ timelineClips: clips, mediaItems: [], timelineTracks: [] }) }) as unknown as FinishDeps['context'];
  const filmed = [{ shot: 1, videoUrl: 'v1' }] as FinishDeps['shots'];
  assert.equal(roughCutStatus(base({ shots: [{ shot: 1 }] as FinishDeps['shots'], context: context([]) })).pending, 0);
  assert.equal(roughCutStatus(base({ shots: filmed, context: context([]) })).pending, 1);
});

test('final render: pending until a finished Media job of this timeline exists; the run adds a job, has the page render it, and reports a failure as a problem', async () => {
  const { finalRenderStatus, renderFinalForRun } = await import('./autonomousFinish.ts');
  const { getExportState, setExportState, resetExportStoreForTests } = await import('../workspaces/export-pro/exportStore.ts');
  const { registerLiveCommand } = await import('../mcp/liveCommands.ts');
  resetExportStoreForTests();
  const clips = [{ id: 'c1', end: 12 }];
  const context = { getState: () => ({ timelineClips: clips, projectPath: 'C:/films/Audit', playheadPosition: 0, mediaItems: [], timelineTracks: [] }), actions: { setActiveWorkspace: () => {} } } as unknown as FinishDeps['context'];
  const deps = base({ context });
  assert.equal(finalRenderStatus(deps).pending, 1);
  assert.equal(finalRenderStatus(base({ context: { ...context!, getState: () => ({ timelineClips: [], projectPath: '', playheadPosition: 0 }) } as unknown as FinishDeps['context'] })).pending, 0, 'an empty Timeline has nothing to render');

  let outcome: 'done' | 'error' = 'done';
  const off = registerLiveCommand('export.queue.renderJob', (args) => {
    const jobId = String((args as { jobId: string }).jobId);
    setExportState((state) => ({ ...state, queue: state.queue.map((job) => (job.id === jobId ? { ...job, status: outcome, detail: outcome === 'error' ? 'disk full' : job.detail, outputPath: 'C:/films/Audit/Audit.mp4' } : job)) }));
    return { ok: true };
  });
  const quick = { wait: async () => {} };
  const first = await renderFinalForRun(deps, quick);
  assert.equal(first.problem, undefined);
  assert.match(first.detail, /Audit\.mp4/);
  assert.ok(getExportState().queue.some((job) => job.kind === 'media' && job.status === 'done'));
  assert.equal(finalRenderStatus(deps).pending, 0, 'a finished render of this timeline is not rendered again');
  const elsewhere = base({ context: { ...context!, getState: () => ({ timelineClips: clips.slice(0, 1), projectPath: 'D:/other/Audit', playheadPosition: 0, mediaItems: [], timelineTracks: [] }) } as unknown as FinishDeps['context'] });
  assert.equal(finalRenderStatus(elsewhere).pending, 1, 'a render of another project with the same folder name does not count');

  outcome = 'error';
  clips.push({ id: 'c2', end: 20 });
  const failed = await renderFinalForRun(deps, quick);
  assert.match(String(failed.problem), /disk full/);
  assert.equal(finalRenderStatus(deps).pending, 1, 'a longer timeline is not covered by the earlier render');
  off();
});
