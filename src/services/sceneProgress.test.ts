import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSceneProgress, sceneLabel } from './sceneProgress.ts';
import { reconcileShotTracking } from './shotIdentity.ts';
import type { ShotPrompt } from '../types.ts';

const shot = (n: number, over: Partial<ShotPrompt> = {}): ShotPrompt => ({ shot: n, prompt: `prompt ${n}`, description: 'd', characters: [], environment: 'Harbor', ...over }) as ShotPrompt;
let counter = 0;
const id = () => `id-${(counter += 1)}`;

test('shots are counted per scene, scenes in order, shots without a scene last', () => {
  const result = buildSceneProgress([
    shot(1, { sceneNumber: 2, imageUrl: 'file:///a.png' }),
    shot(2, { sceneNumber: 1, imageUrl: 'file:///b.png', videoUrl: 'file:///b.mp4' }),
    shot(3, { sceneNumber: 1 }),
    shot(4),
    shot(5, { sceneNumber: 2, isFilming: true }),
  ]);
  assert.deepEqual(result.rows.map((row) => [row.scene, row.total, row.framed, row.filmed, row.working]), [
    [1, 2, 1, 1, 0],
    [2, 2, 1, 0, 1],
    [0, 1, 0, 0, 0],
  ]);
  assert.equal(result.rows[2].label, 'No scene');
});

test('the scene label carries the slugline once any shot of the scene has one', () => {
  assert.equal(sceneLabel(3), 'Scene 3');
  assert.equal(sceneLabel(3, ' INT. KITCHEN - DAY '), 'Scene 3: INT. KITCHEN - DAY');
  const result = buildSceneProgress([shot(1, { sceneNumber: 3 }), shot(2, { sceneNumber: 3, sceneSlugline: 'EXT. HARBOUR' })]);
  assert.equal(result.rows[0].label, 'Scene 3: EXT. HARBOUR');
});

test('a picture that no longer matches its shot is counted and listed by shot number', () => {
  let shots = reconcileShotTracking([shot(1, { sceneNumber: 1, imageUrl: 'file:///a.png' }), shot(2, { sceneNumber: 1, imageUrl: 'file:///b.png' })], id);
  shots = reconcileShotTracking(shots.map((s) => (s.shot === 2 ? { ...s, prompt: 'changed' } : s)), id);
  const result = buildSceneProgress(shots);
  assert.equal(result.rows[0].stale, 1);
  assert.deepEqual(result.attention, [{ shot: 2, scene: 1, kind: 'stale', text: 'picture is out of date' }]);
  assert.equal(result.attentionTotal, 1);
});

test('the attention list is cut at the limit but the total is kept', () => {
  let shots = reconcileShotTracking(Array.from({ length: 9 }, (_v, i) => shot(i + 1, { imageUrl: `file:///${i}.png` })), id);
  shots = reconcileShotTracking(shots.map((s) => ({ ...s, prompt: 'changed' })), id);
  const result = buildSceneProgress(shots);
  assert.equal(result.attention.length, 6);
  assert.equal(result.attentionTotal, 9);
  assert.deepEqual(result.attention.map((a) => a.shot), [1, 2, 3, 4, 5, 6]);
});

test('no shots gives no rows', () => {
  assert.deepEqual(buildSceneProgress([]), { rows: [], attention: [], attentionTotal: 0 });
});
