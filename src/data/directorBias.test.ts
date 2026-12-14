import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { DIRECTOR_PERSONA_IDS } from './directorPersonaIds.ts';
import { DIRECTOR_CAMERA_MOVES } from '../utils/directorAgent.ts';
import { MODE_BIASES, PERSONA_BIASES, directorBiasFor, directorBiasRule, sizeMixOfShots } from './directorBias.ts';

const all = [...Object.values(PERSONA_BIASES), ...Object.values(MODE_BIASES)];

test('every size mix adds up to 100 and every move is one the Director can write', () => {
  for (const b of all) {
    const sum = b.sizeMix.wide + b.sizeMix.medium + b.sizeMix.close + b.sizeMix.insert;
    assert.equal(sum, 100, b.key);
    for (const move of [...b.moves, ...b.avoid]) assert.ok((DIRECTOR_CAMERA_MOVES as readonly string[]).includes(move), `${b.key}: ${move}`);
    assert.ok(b.moves.length > 0 && !b.moves.some((move) => b.avoid.includes(move)), b.key);
  }
});

test('every built-in persona has a bias, and the table has no persona the editor does not ship', () => {
  const builtIn = DIRECTOR_PERSONA_IDS.filter((id) => id !== 'none' && id !== 'custom');
  assert.deepEqual(Object.keys(PERSONA_BIASES).sort(), builtIn.sort());
  assert.deepEqual(Object.keys(MODE_BIASES).sort(), ['comic', 'documentary', 'dreamlike', 'intimate', 'kinetic', 'prestige', 'product_hero']);
});

test('switching the persona changes the shot-size mix the planner is asked for', () => {
  const kinetic = directorBiasFor({ personaId: 'kinetic-dialogue' })!;
  const pastel = directorBiasFor({ personaId: 'symmetric-pastel' })!;
  assert.ok(kinetic.sizeMix.close > pastel.sizeMix.close + 30);
  assert.ok(pastel.sizeMix.wide > kinetic.sizeMix.wide + 20);
  const a = directorBiasRule(kinetic);
  const b = directorBiasRule(pastel);
  assert.notEqual(a, b);
  assert.match(a, /about 55% close-up/);
  assert.match(b, /about 40% wide/);
  assert.match(a, /Prefer these camera moves: handheld, tracking, dolly in\./);
});

test('a persona wins over the Creative DNA mode; without either there is no bias', () => {
  assert.equal(directorBiasFor({ personaId: 'lucas', dnaMode: 'intimate' })?.key, 'lucas');
  assert.equal(directorBiasFor({ personaId: 'none', dnaMode: 'intimate' })?.key, 'intimate');
  assert.equal(directorBiasFor({ personaId: 'custom', dnaMode: 'kinetic' })?.key, 'kinetic');
  assert.equal(directorBiasFor({ personaId: 'my-own', dnaMode: undefined }), null);
  assert.equal(directorBiasFor({}), null);
  assert.equal(directorBiasFor({ personaId: 'none', dnaMode: 'not-a-mode' }), null);
});

test('sizeMixOfShots counts coverage sizes, with over-the-shoulder as medium and open sizes left out', () => {
  const mix = sizeMixOfShots([
    { shotTypePresetId: 'wide' }, { shotTypePresetId: 'closeup' }, { shotTypePresetId: 'ots' }, { shotTypePresetId: 'medium' },
    { shotTypePresetId: 'low_angle' }, { shotTypePresetId: 'unknown-id' }, {},
  ]);
  assert.deepEqual(mix, { wide: 25, medium: 50, close: 25, insert: 0 });
  assert.deepEqual(sizeMixOfShots([]), { wide: 0, medium: 0, close: 0, insert: 0 });
});

test('the Director prompt block carries the style rule, and the Director step builds it from the persona', () => {
  const gemini = readFileSync(new URL('../services/geminiService.ts', import.meta.url), 'utf8');
  assert.ok(gemini.includes('context?.directorStyleRule ? `**Director style:** ${context.directorStyleRule}` : \'\''));
  const phase = readFileSync(new URL('../workspaces/project-hub/useDirectorPhase.ts', import.meta.url), 'utf8');
  assert.ok(phase.includes('directorBiasFor({ personaId: directorPersona, dnaMode: storyBible.creativeDNA?.directorMode })'));
  assert.ok(phase.includes('directorStyleRule:'));
});
