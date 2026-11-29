import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeStage } from '../scene/stageModel.ts';
import type { ShotPrompt } from '../types';
import { syncShots } from './shotList.ts';
import { BLOCKING_NOTE_PREFIX, syncStoryboard } from './storyboardLink.ts';

const linkedStage = () => {
  const stage = syncShots(normalizeStage({ cameras: [{ id: 'cam-a', name: 'A', position: { x: 0, y: 1.6, z: 5 }, focalLengthMm: 35 }] }));
  assert.ok(stage.shots.length > 0, 'a camera gives a shot');
  return { ...stage, shots: stage.shots.map((shot, index) => (index === 0 ? { ...shot, storyboardShot: 1 } : shot)) };
};

test('the camera note of a synced shot starts with the English prefix', () => {
  assert.equal(BLOCKING_NOTE_PREFIX, 'Camera plan:');
  const prompts = [{ shot: 1, description: 'A door opens', analysisNotes: [] }] as unknown as ShotPrompt[];
  const out = syncStoryboard(linkedStage(), prompts);
  const notes = out.shotPrompts[0].analysisNotes ?? [];
  assert.equal(notes.length, 1);
  assert.ok(notes[0].startsWith(BLOCKING_NOTE_PREFIX), notes[0]);
});

test('a note saved with the older German prefix is replaced, not repeated', () => {
  const prompts = [{ shot: 1, description: 'A door opens', analysisNotes: ['Kameraplan: 1A – old note', 'Keep this note'] }] as unknown as ShotPrompt[];
  const out = syncStoryboard(linkedStage(), prompts);
  const notes = out.shotPrompts[0].analysisNotes ?? [];
  assert.equal(notes.filter((note) => note.startsWith('Kameraplan:')).length, 0, 'the old German note is gone');
  assert.equal(notes.filter((note) => note.startsWith(BLOCKING_NOTE_PREFIX)).length, 1, 'one new camera note');
  assert.ok(notes.includes('Keep this note'), 'other notes stay');
});

test('syncing twice keeps one camera note', () => {
  const prompts = [{ shot: 1, description: 'A door opens', analysisNotes: [] }] as unknown as ShotPrompt[];
  const once = syncStoryboard(linkedStage(), prompts);
  const twice = syncStoryboard(linkedStage(), once.shotPrompts);
  assert.equal((twice.shotPrompts[0].analysisNotes ?? []).filter((note) => note.startsWith(BLOCKING_NOTE_PREFIX)).length, 1);
});
