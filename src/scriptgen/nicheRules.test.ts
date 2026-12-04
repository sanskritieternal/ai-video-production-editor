import test from 'node:test';
import assert from 'node:assert/strict';

import { BIBLE_RULE_SECTIONS, bibleRulesForPart, joinBibleRules, makeRule, ruleSections, ruleText, splitBibleRules, withGeneralRules, withSectionRules } from './nicheRules.ts';
import { buildBiblePrompt } from './bible.ts';
import type { Niche, Run } from './types.ts';

// Lines written the way the generator's own niche files write them (Niches/Sanatan.md, section Bible).
const SANATAN = [
  '§4 Universe: `rules` state how the divine is shown in this project.',
  '§7 Characters and §8 Props: sacred objects are described in their correct form.',
  '§7 Characters: deities use DV- codes.',
  '§10 Creative DNA: reverent defaults are tender or restrained.',
];

test('a rule names its sections in its prefix; none known means every part (APP-252)', () => {
  assert.deepEqual(ruleSections(SANATAN[0]), [4]);
  assert.deepEqual(ruleSections(SANATAN[1]), [7, 8]);
  assert.deepEqual(ruleSections('§10 Creative DNA: x'), [10]);
  assert.deepEqual(ruleSections('Deities use DV- codes.'), [], 'no prefix: every part');
  assert.deepEqual(ruleSections('§12 Something the bible step does not have: x'), [], 'a number outside 3 to 10: every part');
  assert.deepEqual(ruleSections('§4 and a sentence that never gets to a colon'), [], 'a colon far away is not a prefix');
  assert.deepEqual(ruleSections('Deities: see §4 for the form'), [], 'a section mark inside the text is not a prefix');
});

test('the rules split into one group per section by their lowest section, and join back in section order', () => {
  const groups = splitBibleRules([...SANATAN, 'Deities use DV- codes.']);
  assert.deepEqual(groups.general, ['Deities use DV- codes.']);
  assert.deepEqual(groups.bySection[4], [SANATAN[0]]);
  assert.deepEqual(groups.bySection[7], [SANATAN[1], SANATAN[2]], 'a rule for sections 7 and 8 sits under 7');
  assert.deepEqual(groups.bySection[8], []);
  assert.deepEqual(groups.bySection[10], [SANATAN[3]]);
  assert.deepEqual(joinBibleRules(groups), ['Deities use DV- codes.', SANATAN[0], SANATAN[1], SANATAN[2], SANATAN[3]]);
  assert.deepEqual(BIBLE_RULE_SECTIONS.map((section) => section.number), [3, 4, 5, 6, 7, 8, 9, 10]);
});

test('a box shows its rules without the section prefix, and a rule typed in it gets the prefix back', () => {
  assert.equal(ruleText(SANATAN[2], 7), 'deities use DV- codes.');
  assert.equal(ruleText(SANATAN[1], 7), SANATAN[1], 'a rule for two sections is shown as written');
  assert.equal(makeRule(8, 'a yantra is geometrically right'), '§8 Props: a yantra is geometrically right');
  assert.equal(makeRule(8, '§7 Characters: typed with its own prefix'), '§7 Characters: typed with its own prefix');
  assert.equal(makeRule(8, '   '), '');
  const edited = withSectionRules(SANATAN, 8, ['a yantra is geometrically right']);
  assert.ok(edited.includes('§8 Props: a yantra is geometrically right'));
  assert.deepEqual(edited.filter((line) => !line.startsWith('§8')), SANATAN, 'the other sections are left as they were');
  assert.deepEqual(withSectionRules(SANATAN, 4, []), SANATAN.slice(1), 'emptying a box removes its rules');
  assert.deepEqual(withGeneralRules(SANATAN, ['Keep it calm.', ' ']), ['Keep it calm.', ...SANATAN]);
});

test('each part of the bible is told only the rules about its sections and the rules for every part', () => {
  const rules = [...SANATAN, 'Deities use DV- codes.'];
  assert.deepEqual(bibleRulesForPart(rules, 'world'), [SANATAN[0], SANATAN[3], 'Deities use DV- codes.']);
  assert.deepEqual(bibleRulesForPart(rules, 'characters'), [SANATAN[1], SANATAN[2], 'Deities use DV- codes.']);
  assert.deepEqual(bibleRulesForPart(rules, 'props'), [SANATAN[1], 'Deities use DV- codes.'], 'the two-section rule reaches props as well');
  assert.deepEqual(bibleRulesForPart(rules, 'places'), ['Deities use DV- codes.'], 'nothing is about places but the general rule');
});

const stamp = { origin: 'import' as const, edited: false, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const niche = (bible: string[]): Niche => ({
  ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Story_Arc',
  sections: { useWhen: [], must: ['Be reverent.'], never: ['No mockery.'], research: [], bible, scriptAndShots: [], disclaimers: [], stopAndAsk: [], checklist: [] },
});
const run = {
  id: 'r', name: 'Kites', brief: { topic: 'Kites', visualStyle: 'Folk art', productionFormat: 'film', aspectRatio: '16:9', tone: 'warm', narrationLanguage: 'English' },
  research: { question: '', facts: [], terms: [], show: [], doNotClaim: [] },
} as unknown as Run;

test('the bible prompt of a part carries the niche rules of that part only (APP-252)', () => {
  const context = { niche: niche([...SANATAN, 'Deities use DV- codes.']), structure: null };
  const characters = buildBiblePrompt('characters', run, context);
  assert.match(characters, /deities use DV- codes\./);
  assert.match(characters, /sacred objects are described/);
  assert.doesNotMatch(characters, /how the divine is shown/, 'the Universe rule is for the world part');
  const world = buildBiblePrompt('world', run, context);
  assert.match(world, /how the divine is shown/);
  assert.match(world, /reverent defaults/);
  assert.doesNotMatch(world, /sacred objects are described/, 'the Characters and Props rule is not for the world part');
  assert.match(world, /Deities use DV- codes\./, 'a rule for every part reaches every part');
  assert.doesNotMatch(buildBiblePrompt('places', run, context), /how the divine is shown|reverent defaults|sacred objects/);
  const props = buildBiblePrompt('props', run, context);
  assert.match(props, /sacred objects are described/);
  assert.match(props, /rules for the bible/);
});

test('a niche with no bible rules adds no rules block to the prompt', () => {
  assert.doesNotMatch(buildBiblePrompt('props', run, { niche: niche([]), structure: null }), /rules for the bible/);
  assert.doesNotMatch(buildBiblePrompt('props', run, { niche: niche(['§4 Universe: only the world']), structure: null }), /rules for the bible/);
});
