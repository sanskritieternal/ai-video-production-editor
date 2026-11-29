import test from 'node:test';
import assert from 'node:assert/strict';
import { TRUTHFULNESS_RULE } from './scriptPrompt.ts';
import type { ReelScriptLine } from './reelTypes.ts';
import { alternativesNeeded, buildVariantsPrompt, combineVariants, parseVariantsReply, plannedCost, shortfallNote, splitScriptParts, variantClaims, variantCost, variantFileName } from './variants.ts';

const line = (text: string, role: ReelScriptLine['role']): ReelScriptLine => ({ text, role, keyWords: [] });
const SCRIPT = [line('Tired of slow mornings?', 'hook'), line('Plan the night before.', 'body'), line('Lay out your clothes.', 'body'), line('Try it tonight.', 'cta')];

test('the script is cut into hook, body and call to action; too short a script has no parts', () => {
  const parts = splitScriptParts(SCRIPT)!;
  assert.equal(parts.hook.text, 'Tired of slow mornings?');
  assert.deepEqual(parts.body.map((l) => l.text), ['Plan the night before.', 'Lay out your clothes.']);
  assert.equal(parts.cta?.text, 'Try it tonight.');
  const noCta = splitScriptParts([line('A', 'hook'), line('B', 'body'), line('C', 'body')])!;
  assert.equal(noCta.cta, null);
  assert.equal(noCta.body.length, 2);
  assert.equal(splitScriptParts([line('Only', 'hook')]), null);
});

test('the prompt keeps the body fixed, asks for one fewer than the count, and carries the truthfulness rule and the facts', () => {
  const prompt = buildVariantsPrompt({ lines: SCRIPT, count: 5, language: 'en', facts: ['Folds flat'], offer: 'Price: 12' });
  assert.ok(prompt.includes(TRUTHFULNESS_RULE));
  assert.ok(prompt.includes('Write 4 different hooks and 4 different calls to action'));
  assert.ok(prompt.includes('- Plan the night before.') && prompt.includes('do not change it'));
  assert.ok(prompt.includes('- Folds flat') && prompt.includes('OFFER: Price: 12'));
  assert.equal(alternativesNeeded(3), 2);
  assert.throws(() => buildVariantsPrompt({ lines: [line('x', 'hook')], count: 3, language: 'en' }), /two lines/);
});

test('the reply is read tolerantly; repeats, the original, empty and over-long lines are dropped', () => {
  const reply = '```json\n{"hooks":["Mornings feel rushed?","mornings feel rushed?","Tired of slow mornings?","",' + JSON.stringify('w '.repeat(15).trim()) + ',"What if mornings were calm?"],"ctas":["Start tonight.",{"text":"Give it a go."}]}\n```';
  const alt = parseVariantsReply(reply, { hook: 'Tired of slow mornings?', cta: 'Try it tonight.' });
  assert.deepEqual(alt.hooks, ['Mornings feel rushed?', 'What if mornings were calm?']);
  assert.deepEqual(alt.ctas, ['Start tonight.', 'Give it a go.']);
  assert.deepEqual(parseVariantsReply('nothing here', { hook: 'x' }), { hooks: [], ctas: [] });
  assert.deepEqual(parseVariantsReply('{bad json}', { hook: 'x' }), { hooks: [], ctas: [] });
});

test('version 1 is the script as it is; the others change only the first and last line, and no two share a hook', () => {
  const variants = combineVariants(SCRIPT, { hooks: ['H2', 'H3', 'H4', 'H5'], ctas: ['C2', 'C3', 'C4', 'C5'] }, 3);
  assert.equal(variants.length, 3);
  assert.equal(variants[0].lines, SCRIPT);
  assert.deepEqual(variants[1].lines.map((l) => l.text), ['H2', 'Plan the night before.', 'Lay out your clothes.', 'C2']);
  assert.deepEqual(variants[2].lines.map((l) => [l.role, l.text]), [['hook', 'H3'], ['body', 'Plan the night before.'], ['body', 'Lay out your clothes.'], ['cta', 'C3']]);
  assert.equal(new Set(variants.map((v) => v.hook)).size, 3);
  assert.deepEqual(variants.map((v) => v.label), ['V1', 'V2', 'V3']);
});

test('fewer new hooks than asked gives fewer versions and says so; missing call-to-action lines keep the original one', () => {
  const variants = combineVariants(SCRIPT, { hooks: ['H2', 'H3'], ctas: ['C2'] }, 10);
  assert.equal(variants.length, 3);
  assert.equal(variants[2].cta, 'Try it tonight.');
  assert.match(shortfallNote(variants, 10), /Only 3 of 10/);
  assert.equal(shortfallNote(combineVariants(SCRIPT, { hooks: ['H2', 'H3'], ctas: [] }, 3), 3), '');
  assert.equal(combineVariants([line('x', 'hook')], { hooks: ['a'], ctas: [] }, 3).length, 0);
});

test('a script without a call to action gets new hooks only', () => {
  const lines = [line('Hook one', 'hook'), line('Body a', 'body'), line('Body b', 'body')];
  const variants = combineVariants(lines, { hooks: ['Hook two'], ctas: ['ignored'] }, 3);
  assert.equal(variants.length, 2);
  assert.deepEqual(variants[1].lines.map((l) => l.text), ['Hook two', 'Body a', 'Body b']);
  assert.equal(variants[1].cta, '');
});

test('a new hook or call to action with a number or loaded word the script does not contain is flagged; the body is not rechecked', () => {
  const variants = combineVariants(SCRIPT, { hooks: ['Save 30 minutes daily', 'Calm mornings, always'], ctas: ['Only today, free', 'Start tonight'] }, 3);
  const allowed = SCRIPT.map((l) => l.text);
  assert.deepEqual(variantClaims(variants[0], allowed), []);
  const second = variantClaims(variants[1], allowed);
  assert.deepEqual(second.map((c) => [c.line, c.token]).sort(), [[0, '30'], [3, 'free'], [3, 'only']].sort());
  const third = variantClaims(variants[2], allowed);
  assert.deepEqual(third.map((c) => c.token), ['always']);
  // A number the user's offer contains is allowed.
  assert.deepEqual(variantClaims(variants[1], [...allowed, 'Save 30 minutes. Free trial. Only today.']), []);
});

test('the cost is counted first: the body is spoken once however many versions there are', () => {
  const three = combineVariants(SCRIPT, { hooks: ['H2', 'H3'], ctas: ['C2', 'C3'] }, 3);
  const cost = variantCost(three);
  assert.equal(cost.renders, 3);
  assert.equal(cost.modelCalls, 1);
  assert.equal(cost.spokenLines, 2 + 3 + 3, '2 body lines, 3 hooks, 3 call-to-action lines');
  const planned = plannedCost(SCRIPT, 3);
  assert.equal(planned.renders, 3);
  assert.equal(planned.spokenLines, cost.spokenLines);
  assert.equal(plannedCost([line('x', 'hook')], 3).renders, 0);
  assert.ok(plannedCost(SCRIPT, 10).spokenCharacters > plannedCost(SCRIPT, 3).spokenCharacters);
});

test('file names carry the version label and the start of the hook', () => {
  const [, second] = combineVariants(SCRIPT, { hooks: ['What if mornings were calm, really?'], ctas: [] }, 3);
  assert.equal(variantFileName('Calm mornings', second), 'Calm mornings - V2 - What if mornings were');
});
