import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  appearanceOf,
  buildExpressionPrompt,
  buildScaleReferencePrompt,
  buildSwatchPrompt,
  buildTurnaroundPrompt,
  ALL_EXPRESSION_CHOICES,
  buildPosePrompt,
  POSE_CHOICES,
  POSE_DETAIL,
  EXPRESSION_CHOICES,
  EXPRESSION_CHOICES_MORE,
  EXPRESSION_DETAIL,
  materialsFromText,
  TURNAROUND_VIEWS,
} from './characterSheetPrompts.ts';
import { readHubSource } from '../workspaces/project-hub/hubSource.ts';

const hero = { name: 'Mira', description: 'A tall courier in a green leather coat. She meets Tomas at the dock and they fight.', style: 'soft watercolour' };

test('appearance keeps only the first sentence, so story events and co-stars stay out', () => {
  assert.equal(appearanceOf(hero.description), 'A tall courier in a green leather coat');
  assert.equal(appearanceOf(undefined), '');
  const prompt = buildTurnaroundPrompt({ ...hero, view: 'front' });
  assert.ok(!/Tomas|dock|fight/.test(prompt));
});

test('each turnaround view names its own direction and keeps identity from the base picture', () => {
  assert.deepEqual(TURNAROUND_VIEWS.map((view) => view.key), ['front', 'frontLeft', 'side', 'back', 'frontRight', 'sideRight']);
  const prompts = TURNAROUND_VIEWS.map((view) => buildTurnaroundPrompt({ ...hero, view: view.key }));
  assert.equal(new Set(prompts).size, 6);
  const byKey = (key: string) => prompts[TURNAROUND_VIEWS.findIndex((view) => view.key === key)];
  assert.match(byKey('front'), /facing the camera/);
  assert.match(byKey('side'), /profile, facing left/);
  assert.match(byKey('sideRight'), /profile, facing right/);
  assert.match(byKey('frontLeft'), /three-quarter.*left side of the picture/);
  assert.match(byKey('frontRight'), /three-quarter.*right side of the picture/);
  // The first live run (3.2.273) drew both 3/4 views as profiles: the model copied the pose of the base picture. Say what a 3/4 view shows and what it is not.
  for (const key of ['frontLeft', 'frontRight']) {
    assert.match(byKey(key), /both eyes visible/);
    assert.match(byKey(key), /not a profile and not a straight front view/);
  }
  for (const key of ['side', 'sideRight']) assert.match(byKey(key), /only one eye visible/);
  for (const prompt of prompts) assert.match(prompt, /not its camera angle/, 'every view says the angle of the input picture is not to be copied');
  assert.match(byKey('back'), /from directly behind/);
  for (const prompt of prompts) {
    assert.ok(prompt.startsWith('soft watercolour'));
    assert.match(prompt, /strict identity anchor/);
    assert.match(prompt, /Mira/);
    assert.match(prompt, /no text/);
  }
});

test('turnaround and expression prompts ask for one figure, not a model sheet of several views', () => {
  // Found with a cartoon fox: "turnaround sheet" made the model draw front, side and back together in the Front slot.
  for (const view of TURNAROUND_VIEWS) {
    const prompt = buildTurnaroundPrompt({ ...hero, view: view.key });
    assert.match(prompt, /exactly one figure/);
    assert.match(prompt, /no other views/);
    assert.ok(!/turnaround sheet|model sheet picture|sheet picture/i.test(prompt));
  }
  const expression = buildExpressionPrompt({ ...hero, expression: 'Happy' });
  assert.match(expression, /exactly one face/);
  assert.ok(!/expression sheet/i.test(expression));
});

test('an expression prompt is a face close-up with the chosen expression', () => {
  assert.equal(EXPRESSION_CHOICES.length, 18);
  const prompt = buildExpressionPrompt({ ...hero, expression: 'Surprised' });
  assert.match(prompt, /clearly surprised expression/);
  assert.match(prompt, /the head fills the frame from forehead to chin, with only a sliver of the shoulders/);
  // Neutral came out framed small (head and shoulders in a small area, APP-100): every expression now asks for the same tight crop.
  assert.ok(!/head and shoulders only/.test(prompt));
  assert.match(buildExpressionPrompt({ ...hero, expression: ' ' }), /clearly neutral expression/);
});

test('a swatch is a flat close-up of a material with no person and no character text', () => {
  const prompt = buildSwatchPrompt({ material: 'green leather', style: 'soft watercolour' });
  assert.match(prompt, /extreme close-up of green leather/);
  assert.match(prompt, /no person, no hands, no text/);
  assert.ok(!/Mira|identity/.test(prompt));
  assert.match(buildSwatchPrompt({ material: '' }), /the material/);
});

test('the scale reference uses the height note when there is one', () => {
  assert.match(buildScaleReferencePrompt({ ...hero, note: '1.85 m, broad shoulders' }), /1\.85 m, broad shoulders/);
  assert.match(buildScaleReferencePrompt({ ...hero }), /standard door/);
});

test('materials are found as whole words, once each, at most six', () => {
  assert.deepEqual(materialsFromText('A green leather coat with brass buttons', 'linen shirt, leather boots'), ['leather', 'linen', 'brass']);
  assert.deepEqual(materialsFromText('a woodland guide'), []);
  assert.equal(materialsFromText('leather linen cotton silk wool denim velvet lace').length, 6);
});

test('there are 32 expressions in two rows, with no duplicates, and the new ones describe the face', () => {
  assert.equal(EXPRESSION_CHOICES_MORE.length, 14);
  assert.equal(ALL_EXPRESSION_CHOICES.length, 32);
  assert.equal(new Set(ALL_EXPRESSION_CHOICES.map((label) => label.toLowerCase())).size, 32);
  for (const label of ['Neutral', 'Happy', 'Sad', 'Angry', 'Surprised', 'Afraid', 'Thinking', 'Laughing']) {
    assert.ok(EXPRESSION_CHOICES.includes(label), label);
  }
  const awe = buildExpressionPrompt({ ...hero, expression: 'Awe' });
  assert.match(awe, /clearly awe expression: /);
  assert.ok(EXPRESSION_DETAIL['awe']);
  // The original labels keep their old wording (no detail added).
  assert.match(buildExpressionPrompt({ ...hero, expression: 'Happy' }), /clearly happy expression/);
});

test('the pose library has the framework\'s 12 poses, each with a body description, and a pose prompt asks for one full-body figure', () => {
  assert.equal(POSE_CHOICES.length, 12);
  assert.equal(new Set(POSE_CHOICES.map((label) => label.toLowerCase())).size, 12);
  for (const label of POSE_CHOICES) {
    const detail = POSE_DETAIL[label.toLowerCase()];
    assert.ok(detail && detail.length > 30, `${label} has a body description`);
  }
  const prompt = buildPosePrompt({ ...hero, pose: 'Running' });
  assert.match(prompt, /exactly one figure/);
  assert.match(prompt, /no pose chart or model sheet/);
  assert.match(prompt, /strict identity anchor/);
  assert.match(prompt, /full body, the whole figure visible from head to feet: running at speed/);
  assert.match(prompt, /keep face, hair, outfit, colours, proportions and materials exactly as in the input image/);
  assert.ok(!/expression chart|turnaround/i.test(prompt));
  // Case and spacing of the label do not matter; an unknown label still gives a usable prompt; an empty one is neutral standing.
  assert.match(buildPosePrompt({ ...hero, pose: ' sitting ' }), /sitting on a plain stool/);
  assert.match(buildPosePrompt({ ...hero, pose: 'Juggling' }), /in a juggling pose/);
  assert.match(buildPosePrompt({ ...hero, pose: ' ' }), /in a neutral standing pose/);
});

test('poses are saved with the project and loaded back, like expressions', async () => {
  const { readFileSync } = await import('node:fs');
  const service = readFileSync(new URL('./projectService.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(service, /persistSheetPicture\(item\.url, `pose_\$\{item\.id\}`\)/);
  assert.match(service, /\.\.\.\(sheetPoses \? \{ poseSet: sheetPoses \} : \{\}\)/);
  assert.match(service, /\.\.\.\(ref\.poseSet \? \{ poseSet: ref\.poseSet\.map\(/);
  const hub = readHubSource();
  assert.match(hub, /spec\.kind === 'pose' \? buildPosePrompt\(\{ \.\.\.base, pose: spec\.label \}\)/);
});

test('every sheet picture says no name, lettering, caption or border, because a pose picture came back with the character name printed on it (APP-103)', () => {
  const prompts = [
    buildTurnaroundPrompt({ name: 'Mira', view: 'front' }),
    buildExpressionPrompt({ name: 'Mira', expression: 'happy' }),
    buildPosePrompt({ name: 'Mira', pose: 'sitting' }),
  ];
  for (const prompt of prompts) {
    assert.match(prompt, /no text, no lettering, no caption, no title, no name label, no border or frame/);
    assert.match(prompt, /Subject: Mira/);
  }
  assert.match(buildScaleReferencePrompt({ name: 'Mira' }), /no text, caption, title or name label except the marker lines, no border or frame/);
});

test('a failed sheet button shows its message beside that button, not only at the top of the tab (APP-103)', () => {
  const source = readFileSync(new URL('../workspaces/project-hub/CharacterSheetModal.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(source, /setSheetError\(error instanceof Error \? error\.message : String\(error\)\); setSheetErrorKey\(busyKey\)/);
  for (const key of ['turnaround', 'expression', 'pose', 'swatch', 'scale']) {
    assert.ok(source.includes(`sheetError && sheetErrorKey === '${key}'`), `a message line for ${key}`);
  }
  // The old line that showed any message under the Turnarounds heading is gone.
  const hub = readHubSource();
  for (const file of [source, hub]) assert.ok(!file.includes('{sheetError && <div role="alert" className="text-xs text-red-400">{sheetError}</div>}'));
});
