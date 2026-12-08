// C-036 (APP-537): the narration's capitalised and Devanagari terms that the bible's glossary does not define, and the glossary look offered as a shot hint.
import test from 'node:test';
import assert from 'node:assert/strict';

import { bibleOf, withBible } from './bible.ts';
import { candidateTerms, loreGlossaryWarning, loreHintLine, loreHintsFor, termsMissingFromGlossary } from './loreCheck.ts';
import { scriptIssues, scriptOf, withScript } from './script.ts';
import { scriptedRun } from './testRun.ts';
import type { Run } from './types.ts';

const withNarration = (run: Run, lines: string[], glossary: Array<{ term: string; meaning: string; visualCue?: string }> = []): Run => {
  const script = scriptOf(run);
  const scenes = script.scenes.map((scene, index) => (index === 0 ? { ...scene, lines: lines.map((text) => ({ speaker: 'NARRATOR (V.O.)', text })) } : { ...scene, lines: [] }));
  const bible = { ...bibleOf(run), glossary };
  return withScript(withBible(run, bible), { ...script, scenes });
};

test('capitalised and Devanagari words are candidate terms; a sentence start, a day or a month is not', () => {
  assert.deepEqual(candidateTerms('The festival of Makar Sankranti falls in January. Agni burns. उत्तरायण begins on Monday.'), ['Makar Sankranti', 'उत्तरायण']);
  assert.deepEqual(candidateTerms('People call it Dharmaśāstra and the Salt Stair.'), ['Dharmaśāstra', 'Salt Stair']);
  assert.deepEqual(candidateTerms('It is a plain sentence with nothing special.'), []);
  assert.deepEqual(candidateTerms('The Quiet Hour starts at dusk.'), ['Quiet Hour'], 'a phrase that starts a sentence keeps its later capitalised words');
});

test('a term the narration uses that is not in the glossary is listed with its scene; a defined term, a character, a place and a research term are not', () => {
  const base = scriptedRun();
  const run = withNarration(base, ['Kites fly in Makar Sankranti when Meera climbs the Rooftop with the Ghat below.', 'The उत्तरायण turn is told in the Surya Namaskar.'], [{ term: 'Makar Sankranti', meaning: 'The festival.' }]);
  const gaps = termsMissingFromGlossary(run);
  assert.deepEqual(gaps.map((gap) => gap.term), ['उत्तरायण', 'Surya Namaskar']);
  assert.deepEqual(gaps[0].scenes, [1]);
  const warning = loreGlossaryWarning(run)!;
  assert.match(warning, /The narration uses 2 capitalised or Devanagari terms that the bible's glossary does not define: उत्तरायण \(scene 1\); Surya Namaskar \(scene 1\)/);
});

test('the glossary matches a term whatever its case, and a longer phrase that holds a defined term', () => {
  const run = withNarration(scriptedRun(), ['We study Agni in the Ayurveda clinic.'], [{ term: 'agni', meaning: 'The fire.' }, { term: 'Ayurveda', meaning: 'The science of life.' }]);
  assert.deepEqual(termsMissingFromGlossary(run), []);
  assert.equal(loreGlossaryWarning(run), null);
});

test('the warning is listed with the script issues as a warning, not an error, and is absent when nothing is missing', () => {
  const run = withNarration(scriptedRun(), ['The Salt Stair is long.']);
  const issues = scriptIssues(run).filter((issue) => /glossary does not define/.test(issue.text));
  assert.equal(issues.length, 1);
  assert.equal(issues[0].level, 'warning');
  const clean = withNarration(scriptedRun(), ['The Salt Stair is long.'], [{ term: 'The Salt Stair', meaning: 'A road.' }]);
  assert.equal(scriptIssues(clean).filter((issue) => /glossary does not define/.test(issue.text)).length, 0);
});

test('a shot that mentions a glossary term with an on-screen look is offered that look as a hint; a term with no look is not', () => {
  const run = withNarration(scriptedRun(), ['x'], [
    { term: 'Ghostline', meaning: 'A network.', visualCue: 'A thin violet thread of light across black glass.' },
    { term: 'Agni', meaning: 'The fire.' },
    { term: 'उत्तरायण', meaning: 'The northward turn.', visualCue: 'The sun at the top of a long arc.' },
  ]);
  assert.deepEqual(loreHintsFor(run, 'The Ghostline drops again.', 'wide shot of a roof'), [{ term: 'Ghostline', visualCue: 'A thin violet thread of light across black glass.' }]);
  assert.deepEqual(loreHintsFor(run, 'Agni burns.'), [], 'Agni has no visualCue');
  assert.equal(loreHintsFor(run, 'The ghostlines are many.').length, 0, 'a word that only contains the term is not the term');
  assert.deepEqual(loreHintsFor(run, 'आज उत्तरायण है').map((hint) => hint.term), ['उत्तरायण']);
  assert.equal(loreHintLine({ term: 'Ghostline', visualCue: 'A thin violet thread of light across black glass.' }), 'Ghostline: A thin violet thread of light across black glass.');
  assert.deepEqual(loreHintsFor(run, ''), []);
});
