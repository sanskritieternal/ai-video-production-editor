import test from 'node:test';
import assert from 'node:assert/strict';

import { budgetFor } from './script.ts';
import { scriptOf } from './script.ts';
import { cardWording, shotPlan, shotsToText } from './shots.ts';
import { scriptedRun } from './testRun.ts';
import { DEFAULT_FRAME_RULES, type FrameRules, type Run } from './types.ts';

const withFrame = (run: Run, patch: (rules: FrameRules) => FrameRules): Run => ({ ...run, snapshots: { ...run.snapshots, frameRules: patch(structuredClone(run.snapshots.frameRules)) } });

test('with the generator\'s own wording and one shot a card, nothing in the files changes (APP-252)', () => {
  const run = scriptedRun();
  const same = withFrame(run, (rules) => ({ ...rules, rules: DEFAULT_FRAME_RULES.rules, shotsPerCard: 1 }));
  assert.equal(shotsToText(same), shotsToText(run));
  assert.equal(cardWording(run, 'title'), null);
  assert.equal(cardWording(run, 'chapter'), null);
  assert.equal(cardWording(run, 'end'), null);
});

test('a wording you changed becomes the ACTION line of that kind of card, and only that kind (APP-252)', () => {
  const run = withFrame(scriptedRun(), (rules) => ({ ...rules, rules: rules.rules.map((rule) => (rule.card === 'title' ? { ...rule, added: 'Title card with the title in gold chalk' } : rule.card === 'end' ? { ...rule, added: 'End card with a quiet moon' } : rule)) }));
  assert.equal(cardWording(run, 'title'), 'Title card with the title in gold chalk');
  assert.equal(cardWording(run, 'chapter'), null, 'the banner wording is still the generator\'s');
  const text = shotsToText(run);
  assert.match(text, /ACTION: Title card with the title in gold chalk/);
  assert.match(text, /ACTION: End card with a quiet moon/);
  assert.match(text, /ACTION: Chapter banner over the calm scene\. Nothing moves\./);
});

test('"Shots one card takes" sets how long a card lasts and how many shots it takes when the brief gives no card seconds (APP-252)', () => {
  const run = scriptedRun();
  const two = withFrame(run, (rules) => ({ ...rules, shotsPerCard: 2 }));
  const cards = (r: Run) => shotPlan(r).filter((s) => s.kind !== 'narrated');
  assert.ok(cards(run).every((s) => s.seconds === 8));
  assert.ok(cards(two).length > 0 && cards(two).every((s) => s.seconds === 16), 'a card takes two shots of 8 s');
  const script = scriptOf(run);
  assert.equal(budgetFor(two, script).cards, budgetFor(run, script).cards * 2);
  // The brief's own card seconds win over the Library's number.
  const own = withFrame({ ...run, brief: { ...run.brief, titleCardSeconds: '5', bannerSeconds: '5', endCardSeconds: '5' } }, (rules) => ({ ...rules, shotsPerCard: 2 }));
  assert.ok(cards(own).every((s) => s.seconds === 5));
});
