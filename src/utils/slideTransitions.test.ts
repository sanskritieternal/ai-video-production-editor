import test from 'node:test';
import assert from 'node:assert/strict';
import { isSlideTransition, slideEase, slideFrame, SLIDE_TRANSITIONS } from './slideTransitions.ts';
import { TRANSITION_NAMES } from '../services/cuePlan.ts';

test('the slide names are the values of the editor transition names', () => {
  const names = Object.values(TRANSITION_NAMES) as string[];
  for (const name of Object.keys(SLIDE_TRANSITIONS)) assert.ok(names.includes(name), name);
  assert.equal(isSlideTransition('Swipe Left'), true);
  assert.equal(isSlideTransition('Whip Pan'), true);
  assert.equal(isSlideTransition('Glitch Cut'), false);
  assert.equal(isSlideTransition('Push Up'), true);
});

test('easing starts at 0, ends at 1 and is half way in the middle', () => {
  for (const ease of ['whip', 'smooth'] as const) {
    assert.equal(slideEase(ease, 0), 0);
    assert.equal(slideEase(ease, 1), 1);
    assert.ok(Math.abs(slideEase(ease, 0.5) - 0.5) < 1e-9);
    assert.equal(slideEase(ease, -3), 0);
    assert.equal(slideEase(ease, 9), 1);
  }
  // A whip is slow at the start and fast in the middle.
  assert.ok(slideEase('whip', 0.25) < slideEase('smooth', 0.25));
});

test('whip pan left streaks the picture right; incoming arrives from the left', () => {
  const start = slideFrame('Whip Pan Left', 0)!;
  assert.deepEqual(start.outgoing, { x: 0, y: 0 });
  assert.deepEqual(start.incoming, { x: -1, y: 0 });
  const end = slideFrame('Whip Pan Left', 1)!;
  assert.deepEqual(end.outgoing, { x: 1, y: 0 });
  assert.ok(Math.abs(end.incoming.x) < 1e-12);
  assert.equal(end.blur < 1e-9, true);
  assert.ok(Math.abs(slideFrame('Whip Pan Left', 0.5)!.blur - 1) < 1e-9);
});

test('whip pan right, push up and push down move on the right axis', () => {
  assert.equal(slideFrame('Whip Pan Right', 1)!.outgoing.x, -1);
  assert.equal(slideFrame('Push Up', 1)!.outgoing.y, -1);
  assert.equal(slideFrame('Push Up', 0)!.incoming.y, 1);
  assert.equal(slideFrame('Push Down', 1)!.outgoing.y, 1);
  assert.equal(slideFrame('Push Down', 0.5)!.blur, 0);
  assert.equal(slideFrame('Cross Fade', 0.5), null);
  assert.equal(slideFrame(undefined, 0.5), null);
});

test('every transition list agrees: editor enum, picker list, cue names, script generator ids and checker', async () => {
  // The app enum cannot be imported by the test runner (TypeScript enums), so it is read from the source text.
  const { TRANSITION_IDS } = await import('../scriptgen/shots.ts');
  const { readFileSync } = await import('node:fs');
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');
  const enumBody = /export enum TransitionType \{([^}]*)\}/.exec(read('../types.ts'))![1];
  const enumPairs = [...enumBody.matchAll(/([A-Z_]+) = '([^']+)'/g)].map((m) => [m[1], m[2]]);
  const keys = enumPairs.map((p) => p[0]);
  const names = enumPairs.map((p) => p[1]);
  assert.ok(keys.includes('PUSH_UP') && keys.includes('WHIP_PAN_LEFT'));
  // The picker offers every enum value exactly once.
  const picker = [...read('../constants.tsx').matchAll(/id: TransitionType\.([A-Z_]+),\s*name: '([^']+)'/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(picker.map((p) => p[1]).sort(), [...names].sort());
  assert.deepEqual(picker.map((p) => p[0]).sort(), [...keys].sort());
  // The cue planner knows the same names under the same keys.
  assert.deepEqual(Object.entries(TRANSITION_NAMES).sort(), enumPairs.map((p) => [p[0], p[1]]).sort());
  // Script generator ids are the enum keys, and the text checker accepts exactly those ids.
  assert.deepEqual([...TRANSITION_IDS].sort(), [...keys].sort());
  const core = read('../scriptgen/checker/core.ts');
  const listed = /const TRANSITIONS = new Set\(\[([^\]]*)\]\)/.exec(core)![1].match(/'([A-Z_]+)'/g)!.map((x) => x.slice(1, -1));
  assert.deepEqual([...listed].sort(), [...keys].sort());
});
