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
