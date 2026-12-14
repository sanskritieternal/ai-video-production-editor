import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSceneWallFromProjectContext, moveSceneWallScene, normalizeSceneWallState, parseSluglinesFromScript } from './sceneWallTypes.ts';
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

test('chapters written as reels before the wall has scenes keep their names and ranges', () => {
  // What a package import or project_upsert_reels leaves behind: reels, no scenes.
  const imported = { scenes: [], reels: [
    { id: 'reel-import-1', name: 'Batch 01 — Scenes 1-3', index: 0, sceneRange: { start: 1, end: 3 }, color: '#a78bfa' },
    { id: 'reel-import-2', name: 'Batch 02 — Scenes 4-5', index: 1, sceneRange: { start: 4, end: 5 }, color: '#f59e0b' },
  ] } as any;

  // Loading the project (or switching the wall on with no script) normalizes it.
  const normalized = normalizeSceneWallState(imported);
  assert.deepEqual(normalized.reels.map((reel) => reel.name), ['Batch 01 — Scenes 1-3', 'Batch 02 — Scenes 4-5']);
  assert.deepEqual(normalized.reels.map((reel) => reel.sceneRange), [{ start: 1, end: 3 }, { start: 4, end: 5 }]);
  assert.equal(normalized.scenes.length, 5);
  assert.deepEqual(normalized.scenes.map((scene) => scene.reelId), ['reel-import-1', 'reel-import-1', 'reel-import-1', 'reel-import-2', 'reel-import-2']);

  // Switching the wall on with a script builds scenes from it and still keeps the reels.
  const scriptText = ['INT. A - DAY', 'x', 'INT. B - DAY', 'x', 'INT. C - DAY', 'x', 'INT. D - DAY', 'x', 'INT. E - DAY', 'x'].join(String.fromCharCode(10));
  const built = buildSceneWallFromProjectContext({ scriptText, existing: imported });
  assert.deepEqual(built.reels.map((reel) => reel.name), ['Batch 01 — Scenes 1-3', 'Batch 02 — Scenes 4-5']);
  assert.equal(built.scenes.length, 5);
  assert.equal(built.scenes[3].reelId, 'reel-import-2');

  // With neither reels nor scenes the defaults are unchanged.
  assert.equal(normalizeSceneWallState({ scenes: [], reels: [] } as any).reels[0].name, 'Reel 1');
});

test('Auto Sync keeps the order the user gave cards inside a reel', () => {
  const scriptText = ['INT. A - DAY', 'INT. B - DAY', 'INT. C - DAY', 'INT. D - DAY'].join(String.fromCharCode(10));
  const first = buildSceneWallFromProjectContext({ scriptText });
  const reelId = first.reels[0].id;
  const byHeading = (wall: typeof first, heading: string) => wall.scenes.find((scene) => scene.sourceSlugline === heading)!;
  // the user drags D in front of A
  const moved = moveSceneWallScene(first, byHeading(first, 'INT. D - DAY').id, { reelId, parked: false, targetSceneId: byHeading(first, 'INT. A - DAY').id });
  const synced = buildSceneWallFromProjectContext({ scriptText, existing: moved });
  const inReel = (wall: typeof first) => wall.scenes.filter((scene) => !scene.parked && scene.reelId === reelId).sort((a, b) => a.order - b.order).map((scene) => scene.sourceSlugline);
  assert.deepEqual(inReel(synced), inReel(moved));
  assert.equal(inReel(synced)[0], 'INT. D - DAY');
});

test('Auto Sync does not make a second card for a scene the user parked', () => {
  const scriptText = ['INT. A - DAY', 'INT. B - DAY', 'INT. C - DAY'].join(String.fromCharCode(10));
  const first = buildSceneWallFromProjectContext({ scriptText });
  const parked = moveSceneWallScene(first, first.scenes.find((scene) => scene.sourceSlugline === 'INT. C - DAY')!.id, { parked: true });
  const synced = buildSceneWallFromProjectContext({ scriptText, existing: parked });
  const cards = synced.scenes.filter((scene) => scene.sourceSlugline === 'INT. C - DAY');
  assert.equal(cards.length, 1, 'one card for the parked scene');
  assert.equal(cards[0].parked, true);
  assert.equal(synced.scenes.filter((scene) => !scene.parked).length, 2);
});

test('a parked scene does not make its shots count as loose shots, and the banner grammar is right', () => {
  const scriptText = ['INT. A - DAY', 'INT. B - DAY'].join(String.fromCharCode(10));
  const shotPrompts = [{ shot: 1, sceneNumber: 1 }, { shot: 2, sceneNumber: 2 }] as unknown as ShotPrompt[];
  const first = buildSceneWallFromProjectContext({ scriptText, shotPrompts });
  const parked = moveSceneWallScene(first, first.scenes.find((scene) => scene.sourceSlugline === 'INT. B - DAY')!.id, { parked: true });
  const synced = buildSceneWallFromProjectContext({ scriptText, shotPrompts, existing: parked });
  assert.deepEqual(synced.syncReport?.unmatchedShotNumbers, []);
  const loose = buildSceneWallFromProjectContext({ scriptText: 'INT. A - DAY', shotPrompts: [{ shot: 5, sceneNumber: 9 }] as unknown as ShotPrompt[] });
  assert.match(loose.syncReport?.message || '', /1 storyboard shot needs a valid scene association/);
});

test('a reel a card leaves is numbered 1..n again (APP-865)', () => {
  const scriptText = ['INT. A - DAY', 'INT. B - DAY', 'INT. C - DAY', 'INT. D - DAY'].join(String.fromCharCode(10));
  const first = buildSceneWallFromProjectContext({ scriptText, scenesPerReel: 2 });
  assert.ok(first.reels.length >= 2, 'two reels');
  const [reel1, reel2] = first.reels;
  const a = first.scenes.find((scene) => scene.sourceSlugline === 'INT. A - DAY')!;
  const moved = moveSceneWallScene(first, a.id, { reelId: reel2.id, parked: false });
  const orders = (wall: typeof first, reelId: string) => wall.scenes.filter((scene) => !scene.parked && scene.reelId === reelId).sort((x, y) => x.order - y.order).map((scene) => scene.order);
  assert.deepEqual(orders(moved, reel1.id), [1]);
  assert.deepEqual(orders(moved, reel2.id), [1, 2, 3]);
});
