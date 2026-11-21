#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildSceneWallFromProjectContext, moveSceneWallScene, normalizeSceneWallState } from '../src/data/sceneWallTypes.ts';

const fixturePath = resolve(process.env.P1_12_PROJECT || 'F:/ai-video-production-editor-qa/pipeline-audit-2026-11-06/project.json');
const project = JSON.parse(await readFile(fixturePath, 'utf8'));
const existing = normalizeSceneWallState(project.sceneWall);
const shots = project.projectHub?.shotPrompts || [];
const scriptText = project.storyBible?.script || '';

assert.equal(existing.scenes.filter((scene) => !scene.parked).length, 12, 'QA project must begin with 12 active scenes');
assert.equal(existing.scenes.filter((scene) => scene.parked).length, 4, 'QA project must preserve four parked draft cards');
assert.equal(shots.length, 190, 'QA project must contain 190 storyboard shots');

const beforeIds = new Set(existing.scenes.map((scene) => scene.id));
const synchronized = buildSceneWallFromProjectContext({ scriptText, shotPrompts: shots, existing });
assert.equal(synchronized.scenes.filter((scene) => !scene.parked).length, 12, 'sync must retain screenplay scene count');
assert.equal(synchronized.scenes.filter((scene) => scene.parked).length, 4, 'sync must retain parked draft cards');
assert.equal(new Set(synchronized.scenes.flatMap((scene) => scene.linkedShotNumbers || [])).size, 190, 'all storyboard shots must stay linked once');
assert.equal(synchronized.syncReport?.unmatchedShotNumbers.length, 0, 'QA project must have no unmatched storyboard shots');
for (const scene of existing.scenes) assert.ok(beforeIds.has(scene.id), `precondition failed for ${scene.id}`);

const active = synchronized.scenes.filter((scene) => !scene.parked).sort((a, b) => a.order - b.order);
const moved = moveSceneWallScene(synchronized, active[0].id, { parked: true });
const restored = moveSceneWallScene(moved, active[0].id, { parked: false, reelId: active[0].reelId });
const roundTrip = normalizeSceneWallState(JSON.parse(JSON.stringify(restored)));
assert.equal(roundTrip.scenes.find((scene) => scene.id === active[0].id)?.parked, false, 'park and restore must survive serialization');
assert.equal(roundTrip.scenes.find((scene) => scene.id === active[0].id)?.reelId, active[0].reelId, 'reel membership must survive serialization');
assert.equal(roundTrip.scenes.length, synchronized.scenes.length, 'serialization must not lose cards');

console.log(JSON.stringify({
  fixture: fixturePath,
  activeScenes: synchronized.syncReport?.activeSceneCount,
  parkedScenes: synchronized.syncReport?.parkedSceneCount,
  linkedShots: synchronized.syncReport?.linkedShotCount,
  unmatchedShots: synchronized.syncReport?.unmatchedShotNumbers.length,
  serialization: 'passed',
  parkRestore: 'passed',
}, null, 2));
