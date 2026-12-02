import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildFilmLookPrompt, normalizeFilmLook, setFilmLookLocked } from './filmLook.ts';
import { buildShotFilmLookPrompt, describeFilmLookOverride, normalizeFilmLookOverride, resolveShotFilmLook } from './shotFilmLook.ts';

const project = { primaryId: 'amber', layerIds: ['optical-vignette'], intensity: 70 };

test('a shot without an override uses the project look unchanged (APP-150)', () => {
  assert.equal(buildShotFilmLookPrompt(project), buildFilmLookPrompt(project));
  assert.equal(buildShotFilmLookPrompt(project, undefined), buildFilmLookPrompt(project));
  assert.equal(buildShotFilmLookPrompt(project, null), buildFilmLookPrompt(project));
  assert.equal(buildShotFilmLookPrompt(undefined), '');
});

test('off gives the shot no film look text, and leaves the project look alone', () => {
  assert.equal(buildShotFilmLookPrompt(project, { mode: 'off', reason: 'flashback' }), '');
  assert.ok(buildFilmLookPrompt(project).length > 40);
});

test('another strength changes the strength words and keeps the same look', () => {
  const strong = buildShotFilmLookPrompt(project, { mode: 'strength', intensity: 95 });
  const subtle = buildShotFilmLookPrompt(project, { mode: 'strength', intensity: 10 });
  assert.notEqual(strong, buildFilmLookPrompt(project));
  assert.notEqual(strong, subtle);
  assert.match(strong, /highly stylised, extreme/);
  assert.match(subtle, /subtle hint of/);
  // Same look in both: the same primary text and the same optical layer.
  assert.match(strong, /vignette/i);
  assert.match(subtle, /vignette/i);
});

test('a locked project look is not changed, and a shot strength override is built from the library', () => {
  const locked = setFilmLookLocked(normalizeFilmLook(project), true);
  assert.ok(locked.locked && locked.lockedPrompt);
  const before = JSON.stringify(locked);
  const resolved = resolveShotFilmLook(locked, { mode: 'strength', intensity: 95 });
  assert.equal(resolved.locked, undefined);
  assert.equal(JSON.stringify(locked), before, 'the project look is untouched');
  assert.equal(buildShotFilmLookPrompt(locked), locked.lockedPrompt, 'a shot without override keeps the frozen text');
  assert.match(buildShotFilmLookPrompt(locked, { mode: 'strength', intensity: 95 }), /highly stylised, extreme/);
});

test('a strength override on a project with no film look stays empty', () => {
  assert.equal(buildShotFilmLookPrompt({}, { mode: 'strength', intensity: 80 }), '');
  assert.equal(buildShotFilmLookPrompt(undefined, { mode: 'strength', intensity: 80 }), '');
});

test('an override is cleaned: bad values are dropped, strength is limited to 1 to 100, the reason is trimmed and shortened', () => {
  assert.equal(normalizeFilmLookOverride(undefined), undefined);
  assert.equal(normalizeFilmLookOverride('off'), undefined);
  assert.equal(normalizeFilmLookOverride({ mode: 'sideways' }), undefined);
  assert.equal(normalizeFilmLookOverride({ mode: 'strength' }), undefined);
  assert.equal(normalizeFilmLookOverride({ mode: 'strength', intensity: Number.NaN }), undefined);
  assert.deepEqual(normalizeFilmLookOverride({ mode: 'strength', intensity: 500 }), { mode: 'strength', intensity: 100 });
  assert.deepEqual(normalizeFilmLookOverride({ mode: 'strength', intensity: 0 }), { mode: 'strength', intensity: 1 });
  assert.deepEqual(normalizeFilmLookOverride({ mode: 'off', reason: '  flash \n back  ' }), { mode: 'off', reason: 'flash back' });
  assert.equal(normalizeFilmLookOverride({ mode: 'off', reason: 'x'.repeat(400) })?.reason?.length, 160);
  assert.deepEqual(normalizeFilmLookOverride({ mode: 'off', reason: '   ' }), { mode: 'off' });
});

test('the shot card line says what the shot does and why', () => {
  assert.equal(describeFilmLookOverride(undefined), '');
  assert.equal(describeFilmLookOverride({ mode: 'off' }), 'Film look off for this shot');
  assert.equal(describeFilmLookOverride({ mode: 'off', reason: 'flashback' }), 'Film look off for this shot: flashback');
  assert.equal(describeFilmLookOverride({ mode: 'strength', intensity: 90, reason: 'night' }), 'Film look extreme (90) for this shot: night');
});

test('the workspace builds the storyboard, angle and motion-writer styles per shot (APP-150)', () => {
  const source = readFileSync(new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(source, /const buildStoryboardPrompt = \(promptCore: string\) => \[\n\s+stylePromptForShot\(shot\),/);
  assert.match(source, /const anglePrompt = \[\n\s+stylePromptForShot\(shot\),/);
  assert.match(source, /const buildShotStylePrompt = \(shot: ShotPrompt\) =>\n\s+\[projectStyleForShot\(shot\)/);
  assert.match(source, /buildShotFilmLookPrompt\(storyBible\.filmLook, shot\.filmLookOverride, shot\)/);
});

test('a shot whose film look differs from the shot before it does not use the previous picture as a reference, unless forced on (APP-150)', () => {
  const source = readFileSync(new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(source, /if \(previousShot && shot\.usePreviousShotContext !== true && usePreviousShotContext !== false\) \{\n\s+const filmLookOf = \(candidate: ShotPrompt\) => buildShotFilmLookPrompt\(storyBible\.filmLook, candidate\.filmLookOverride, candidate\);\n\s+if \(filmLookOf\(previousShot\) !== filmLookOf\(shot\)\) \{\n\s+usePreviousShotContext = false;/);
  // The two looks that decide it: a shot with its own setting differs from one that follows the project, and two that follow it do not.
  const project = { primaryId: 'amber', intensity: 70 };
  const plain = buildShotFilmLookPrompt(project);
  assert.notEqual(buildShotFilmLookPrompt(project, { mode: 'off' }), plain);
  assert.equal(buildShotFilmLookPrompt(project, undefined, { prompt: 'a calm lake' }), buildShotFilmLookPrompt(project, undefined, { prompt: 'a calm hill' }));
});
