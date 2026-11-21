import test from 'node:test';
import assert from 'node:assert/strict';

import { gridCells, gridScenes, gridSummary, sampleTimes } from './shotGrid.ts';

const shots = [
  { shot: 2, sceneNumber: 1, imageUrl: 'b.jpg' },
  { shot: 1, sceneNumber: 1, imageUrl: 'a.jpg', videoUrl: 'a.mp4', shotLabel: 'S01-01' },
  { shot: 3, sceneNumber: 2 },
  { shot: 4, sceneNumber: 2, imageUrl: 'd.jpg', qa: { flags: [{ code: 'x', message: 'Extra text' }] } },
];

test('cells follow the shot order and show the picture for the chosen mode', () => {
  const frames = gridCells(shots, 'frames', null);
  assert.deepEqual(frames.map((cell) => cell.shot), [1, 2, 3, 4]);
  assert.equal(frames[0].label, 'S01-01');
  assert.equal(frames[1].label, 'Shot 2');
  assert.deepEqual(frames.map((cell) => cell.state), ['done', 'done', 'empty', 'done']);
  const clips = gridCells(shots, 'clips', null);
  assert.deepEqual(clips.map((cell) => cell.state), ['done', 'empty', 'empty', 'empty']);
  assert.equal(clips[0].media, 'a.mp4');
});

test('the batch decides running, waiting and failed cells', () => {
  const cells = gridCells(shots, 'frames', { pending: ['3'], active: ['2'], completed: ['1'], failed: [{ id: '4', error: 'Provider refused' }] });
  assert.deepEqual(cells.map((cell) => cell.state), ['done', 'active', 'pending', 'failed']);
  assert.equal(cells[3].error, 'Provider refused');
  assert.equal(gridSummary(cells), '1 done · 1 running · 1 waiting · 1 failed · 1 flagged');
});

test('one scene can be shown on its own', () => {
  assert.deepEqual(gridScenes(shots), [1, 2]);
  assert.deepEqual(gridCells(shots, 'frames', null, 2).map((cell) => cell.shot), [3, 4]);
});

test('a clip is sampled at the start, middle and end', () => {
  assert.deepEqual(sampleTimes(7.85), [0.3, 3.93, 7.55]);
  assert.deepEqual(sampleTimes(Number.NaN), [0.3, 4, 7.7]);
});
