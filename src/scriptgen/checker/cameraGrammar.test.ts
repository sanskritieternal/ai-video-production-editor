// Audit B-038: the generator checker warns about camera grammar, but only when the context asks for it (the frozen Python answers have no such lines).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCameraGrammar } from './cameraGrammar.ts';
import { checkProject, type CheckContext, type ProjectFiles } from './core.ts';
import { parseShots } from './text.ts';

const shotText = (shots: Array<{ id: string; scene: number; move: string; type?: string }>): string =>
  shots.map((s) => `### Shot ${s.id} — Scene ${s.scene}\ncameraMovementPreset: ${s.move}\nshotTypePresetId: ${s.type ?? 'medium'}\ncharacters: CH-ANA\n`).join('\n');

test('opposite moves in two shots of one scene give a warning that names the later shot', () => {
  const warnings: string[] = [];
  checkCameraGrammar(parseShots(shotText([{ id: 'S01-01', scene: 1, move: 'pan-left' }, { id: 'S01-02', scene: 1, move: 'pan-right' }])), warnings);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^Shot S01-02: /);
});

test('the same moves in two different scenes, or a dolly in then out, give nothing', () => {
  const warnings: string[] = [];
  checkCameraGrammar(parseShots(shotText([{ id: 'S01-01', scene: 1, move: 'pan-left' }, { id: 'S02-01', scene: 2, move: 'pan-right' }])), warnings);
  checkCameraGrammar(parseShots(shotText([{ id: 'S03-01', scene: 3, move: 'dolly-in' }, { id: 'S03-02', scene: 3, move: 'dolly-out' }])), warnings);
  assert.deepEqual(warnings, []);
});

test('a crane down on a close shot is a warning', () => {
  const warnings: string[] = [];
  checkCameraGrammar(parseShots(shotText([{ id: 'S01-01', scene: 1, move: 'crane-down', type: 'closeup' }])), warnings);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /close shot/);
});

test('checkProject adds these warnings only when the context sets cameraGrammar', () => {
  const read = (rel: string) => readFileSync(new URL(`./fixtures/${rel}`, import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
  const library = JSON.parse(read('library.json')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
  const base: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
  const files: ProjectFiles = { brief: read('makar/1_Brief.md'), research: read('makar/2_Research.md'), bible: read('makar/3_Production_Bible.md'), script: read('makar/4_Script.txt'), shots: read('makar/5_Shots.md') };
  // Make scene 1 and scene 2 one scene with a pan left and a pan right.
  const shots = files.shots!.replace('cameraMovementPreset: tilt-up', 'cameraMovementPreset: pan-left').replace('cameraMovementPreset: truck-right', 'cameraMovementPreset: pan-right').replace('— Scene 2', '— Scene 1');
  const off = checkProject({ ...files, shots }, base);
  const on = checkProject({ ...files, shots }, { ...base, cameraGrammar: true });
  const added = on.warnings.filter((line) => !off.warnings.includes(line));
  assert.ok(added.some((line) => /Pan Right follows Pan Left/i.test(line)), added.join('\n'));
  assert.equal(on.errors.length >= off.errors.length, true);
});
