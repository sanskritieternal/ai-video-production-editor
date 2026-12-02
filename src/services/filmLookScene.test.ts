import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildFilmLookPrompt, normalizeFilmLook, setFilmLookLocked } from './filmLook.ts';
import { adaptFilmLookToScene, detectSceneKind, sceneAdaptationText } from './filmLookScene.ts';
import { buildShotFilmLookPrompt } from './shotFilmLook.ts';

test('the scene heading says inside or outside and the time of day (APP-150, part 2)', () => {
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'INT. KITCHEN - NIGHT' }), { place: 'interior', time: 'night' });
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'EXT. BEACH – DAY' }), { place: 'exterior', time: 'day' });
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'EXT. HILLTOP - DAWN' }), { place: 'exterior', time: 'dusk' });
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'int. house - evening' }), { place: 'interior', time: 'dusk' });
  // A hyphen inside a place name is not the time part.
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'INT. DAY-CARE CENTRE - NIGHT' }), { place: 'interior', time: 'night' });
  // Both inside and outside: no single answer for the place.
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'INT./EXT. CAR - DAY' }), { time: 'day' });
});

test('without a heading the lighting preset and then plain words in the prompt decide, and nothing else is guessed', () => {
  assert.deepEqual(detectSceneKind({ lightingPresetId: 'moonlight' }), { time: 'night' });
  assert.deepEqual(detectSceneKind({ lightingPresetId: 'even_daylight' }), { time: 'day' });
  assert.deepEqual(detectSceneKind({ lightingPresetId: 'rembrandt' }), {}, 'a lighting style that says nothing about time');
  assert.deepEqual(detectSceneKind({ prompt: 'A man walks at night under neon' }), { time: 'night' });
  assert.deepEqual(detectSceneKind({ description: 'a sunny market in the afternoon' }), { time: 'day' });
  assert.deepEqual(detectSceneKind({ prompt: 'A man walks under neon signs' }), {});
  assert.deepEqual(detectSceneKind({ prompt: 'Midnight Express poster on the wall, bright studio' }), { time: 'night' }, 'plain words are matched, so a prompt that names night counts');
  assert.deepEqual(detectSceneKind(undefined), {});
  // The heading wins over the lighting preset and the words.
  assert.deepEqual(detectSceneKind({ sceneSlugline: 'EXT. STREET - DAY', lightingPresetId: 'moonlight', prompt: 'at night' }), { place: 'exterior', time: 'day' });
});

test('the extra sentence names the time and the place, and is empty for an unknown scene', () => {
  assert.match(sceneAdaptationText({ time: 'night', place: 'interior' }), /night scene: keep the shadows deep/);
  assert.match(sceneAdaptationText({ time: 'night', place: 'interior' }), /interior: keep the room/);
  assert.match(sceneAdaptationText({ place: 'exterior' }), /exterior: keep the sky/);
  assert.equal(sceneAdaptationText({}), '');
  assert.equal(sceneAdaptationText(undefined), '');
});

test('adding the sentence leaves an empty look empty and an unknown scene unchanged', () => {
  assert.equal(adaptFilmLookToScene('', { sceneSlugline: 'INT. A - NIGHT' }), '');
  assert.equal(adaptFilmLookToScene('film look, x', { prompt: 'a calm lake' }), 'film look, x');
  assert.equal(adaptFilmLookToScene('film look, x', { sceneSlugline: 'INT. A - NIGHT' }), `film look, x, ${sceneAdaptationText({ time: 'night', place: 'interior' })}`);
});

test('the project switch is off by default, kept when on, and a shot gets the sentence only when it is on', () => {
  const project = { primaryId: 'amber', intensity: 60 };
  const shot = { sceneSlugline: 'EXT. STREET - NIGHT' };
  assert.equal(normalizeFilmLook(project).sceneAdapt, undefined);
  assert.equal(normalizeFilmLook({ ...project, sceneAdapt: true }).sceneAdapt, true);
  assert.equal(normalizeFilmLook({ ...project, sceneAdapt: 'yes' as unknown as boolean }).sceneAdapt, undefined);
  assert.equal(buildShotFilmLookPrompt(project, undefined, shot), buildFilmLookPrompt(project), 'off: unchanged');
  const adapted = buildShotFilmLookPrompt({ ...project, sceneAdapt: true }, undefined, shot);
  assert.ok(adapted.startsWith(buildFilmLookPrompt(project)));
  assert.match(adapted, /night scene: keep the shadows deep/);
  assert.match(adapted, /exterior: keep the sky/);
  // A shot with no film look gets no sentence, and a shot override of strength keeps the sentence.
  assert.equal(buildShotFilmLookPrompt({ ...project, sceneAdapt: true }, { mode: 'off' }, shot), '');
  assert.match(buildShotFilmLookPrompt({ ...project, sceneAdapt: true }, { mode: 'strength', intensity: 90 }, shot), /night scene/);
  // A project with no film look stays empty.
  assert.equal(buildShotFilmLookPrompt({ sceneAdapt: true }, undefined, shot), '');
});

test('the lock freezes the look text, not the scene switch: a locked look still gets the sentence', () => {
  const locked = setFilmLookLocked(normalizeFilmLook({ primaryId: 'amber', intensity: 60, sceneAdapt: true }), true);
  assert.ok(locked.locked && locked.lockedPrompt && locked.sceneAdapt);
  assert.ok(!locked.lockedPrompt.includes('night scene'), 'the frozen text holds no scene sentence');
  assert.match(buildShotFilmLookPrompt(locked, undefined, { sceneSlugline: 'INT. HALL - NIGHT' }), /night scene/);
  assert.ok(buildShotFilmLookPrompt(locked, undefined, { sceneSlugline: 'INT. HALL - NIGHT' }).startsWith(locked.lockedPrompt));
});

test('the workspace builds a shot style with its scene when the switch is on, and the panel and the tool carry the switch', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const hub = read('../workspaces/ProjectHubWorkspace.tsx');
  assert.match(hub, /const shotFilmLookDiffers = \(shot: ShotPrompt\) => Boolean\(shot\.filmLookOverride\) \|\| Boolean\(storyBible\.filmLook\?\.sceneAdapt\)/);
  assert.match(hub, /buildShotFilmLookPrompt\(storyBible\.filmLook, shot\.filmLookOverride, shot\)/);
  assert.match(read('../components/FilmLookPanel.tsx'), /sceneAdapt: event\.target\.checked \? true : undefined/);
  assert.match(read('./projectAgentTools.ts'), /sceneAdapt: \{ type: 'boolean'/);
});
