import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSceneWallFromProjectContext, moveSceneWallScene, parseSluglinesFromScript } from './sceneWallTypes.ts';
import type { ShotPrompt } from '../types.ts';

test('Unicode sluglines and uneven shot counts preserve real scene grouping', () => {
  const scriptText = 'EXT. ARAVALLI HILLS — DAWN\nAction.\nINT. GOGUNDA — HALL — DAY, 1572';
  assert.equal(parseSluglinesFromScript(scriptText).length, 2);
  const shotPrompts = Array.from({ length: 10 }, (_, i) => ({ shot: i + 1, sceneNumber: i < 3 ? 1 : 2, prompt: '', description: '', characters: [], environment: null } as ShotPrompt));
  const wall = buildSceneWallFromProjectContext({ scriptText, shotPrompts });
  assert.equal(wall.scenes.length, 2);
  assert.deepEqual(wall.scenes.map(scene => scene.linkedShotNumbers), [[1, 2, 3], [4, 5, 6, 7, 8, 9, 10]]);
  const inflated = buildSceneWallFromProjectContext({ shotPrompts: [] });
  const repaired = buildSceneWallFromProjectContext({ scriptText, shotPrompts, existing: inflated });
  assert.equal(repaired.scenes.length, 2);
  assert.equal(repaired.scenes[0].id, inflated.scenes[0].id);
});

test('sync preserves custom scenes and parked cards', () => {
  const existing = buildSceneWallFromProjectContext({ scriptText: 'INT. HALL - DAY' });
  existing.scenes.push({ ...existing.scenes[0], id: 'manual', sceneNumber: 3, slugline: 'EXT. MANUAL - NIGHT' });
  existing.scenes.push({ ...existing.scenes[0], id: 'parked', sceneNumber: 4, parked: true });
  const result = buildSceneWallFromProjectContext({ scriptText: 'INT. HALL - DAY', existing });
  assert.ok(result.scenes.some(scene => scene.id === 'manual'));
  assert.ok(result.scenes.some(scene => scene.id === 'parked' && scene.parked));
});

test('LLM beat splits cannot inflate explicit screenplay boundaries', () => {
  const result = buildSceneWallFromProjectContext({
    scriptText: 'EXT. RIDGE — DAWN\nINT. HALL — DAY',
    sceneEntries: [{slugline:'EXT. RIDGE - DAWN'}, {slugline:'EXT. WELL - DAWN'}, {slugline:'INT. HALL - DAY'}],
  });
  assert.equal(result.scenes.filter(scene => !scene.parked).length, 2);
  assert.deepEqual(result.scenes.map(scene => scene.slugline), ['EXT. RIDGE — DAWN', 'INT. HALL — DAY']);
});

test('stable identities survive screenplay insertion and duplicate headings', () => {
  const original = buildSceneWallFromProjectContext({
    scriptText: 'INT. HALL - DAY\nEXT. ROAD - NIGHT\nINT. HALL - DAY',
  });
  const ids = original.scenes.map(scene => scene.id);
  const synced = buildSceneWallFromProjectContext({
    scriptText: 'EXT. GARDEN - DAWN\nINT. HALL - DAY\nEXT. ROAD - NIGHT\nINT. HALL - DAY',
    existing: original,
  });
  assert.deepEqual(synced.scenes.slice(1).map(scene => scene.id), ids);
  assert.deepEqual(synced.syncReport?.duplicateSluglines, ['INT. HALL - DAY']);
});

test('user edits and reel assignment survive sync while removed custom scenes are parked', () => {
  const original = buildSceneWallFromProjectContext({ scriptText: 'INT. HALL - DAY\nEXT. ROAD - NIGHT' });
  original.reels.push({ id: 'custom-reel', name: 'Finale', index: 2, sceneRange: { start: 21, end: 40 } });
  original.scenes[1] = { ...original.scenes[1], slugline: 'EXT. ROAD - BLUE HOUR', notes: 'Keep this edit', reelId: 'custom-reel' };
  const synced = buildSceneWallFromProjectContext({ scriptText: 'INT. HALL - DAY', existing: original });
  const removed = synced.scenes.find(scene => scene.id === original.scenes[1].id);
  assert.equal(removed?.parked, true);
  assert.equal(removed?.slugline, 'EXT. ROAD - BLUE HOUR');
  assert.equal(removed?.notes, 'Keep this edit');
  assert.equal(removed?.originalReelId, 'custom-reel');
});

test('invalid explicit shot associations are reported instead of silently redistributed', () => {
  const shotPrompts = [
    { shot: 1, sceneNumber: 1, prompt: '', description: '', characters: [], environment: null },
    { shot: 2, sceneNumber: 99, prompt: '', description: '', characters: [], environment: null },
  ] as ShotPrompt[];
  const wall = buildSceneWallFromProjectContext({ scriptText: 'INT. HALL - DAY', shotPrompts });
  assert.deepEqual(wall.scenes[0].linkedShotNumbers, [1]);
  assert.deepEqual(wall.syncReport?.unmatchedShotNumbers, [2]);
  assert.equal(wall.syncReport?.status, 'attention');
});

test('scene movement is deterministic across reels, ordering and parking', () => {
  const wall = buildSceneWallFromProjectContext({ scriptText: 'INT. A - DAY\nINT. B - DAY\nINT. C - DAY' });
  const [a, b, c] = wall.scenes;
  const reordered = moveSceneWallScene(wall, c.id, { reelId: a.reelId, parked: false, targetSceneId: a.id });
  assert.deepEqual(reordered.scenes.filter(scene => !scene.parked).sort((x, y) => x.order - y.order).map(scene => scene.id), [c.id, a.id, b.id]);
  const parked = moveSceneWallScene(reordered, a.id, { parked: true });
  assert.equal(parked.scenes.find(scene => scene.id === a.id)?.parked, true);
  assert.equal(parked.scenes.find(scene => scene.id === a.id)?.originalReelId, a.reelId);
  const restored = moveSceneWallScene(parked, a.id, { reelId: a.reelId, parked: false });
  assert.equal(restored.scenes.find(scene => scene.id === a.id)?.parked, false);
  assert.equal(restored.selectedSceneId, a.id);
});
