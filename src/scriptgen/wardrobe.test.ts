// Plan 48, slice 2 (APP-271): outfits and age variants of a character, and the outfit a shot puts on each character in frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProjectPackage, parseProjectPackage, type ProjectPackageState } from '../services/projectPackage.ts';
import { formatAgeVariants, formatOutfitPicks, formatOutfits, parseAgeVariants, parseOutfitPicks, parseOutfits } from '../services/characterWardrobe.ts';
import { bibleOf, bibleJsonSchema, mergeAiSection, withBible } from './bible.ts';
import { checkOutfitPicks, chapterShots, emptyDraft, buildShotsPrompt, mergeAiShots, packageOf, shotPlan, shotsIssues, shotsOf, withShots } from './shots.ts';
import { ctx, niche, scriptedRun } from './testRun.ts';
import type { Run } from './types.ts';

const OUTFITS = 'Festival wrap = saffron cotton wrap, brass bracelets | when: the kite scene; Rooftop jacket = a blue quilted jacket';

const withWardrobe = (): Run => {
  const run = scriptedRun();
  const bible = bibleOf(run);
  const meera = bible.characters.find((c) => c.id === 'CH-MEERA')!;
  meera.fields.outfits = OUTFITS;
  meera.fields.ageVariants = 'Child = 8; Elder = 72';
  return withBible(run, bible);
};

const fill = (run: Run, outfits: string): Run => {
  const shots = shotsOf(run);
  const drafts = { ...shots.drafts };
  for (const s of shotPlan(run).filter((x) => x.kind === 'narrated')) drafts[s.key] = { ...emptyDraft(), action: 'a', prompt: 'wide shot, Meera on a rooftop, soft light', keyMessage: 'k', cameraAngle: 'wide', movement: 'dolly-in', outfits: s.key === '1.1' ? outfits : '' };
  return withShots(run, { ...shots, drafts });
};

const importRun = (run: Run, state: ProjectPackageState) => {
  const files = packageOf(run);
  return applyProjectPackage(state, parseProjectPackage([{ name: '3_Production_Bible.md', text: files.bible }, { name: '4_Script.txt', text: files.script }, { name: '5_Shots.md', text: files.shots }]));
};

const emptyState = () => ({ storyBible: { logline: '', characters: [], plotBeats: '', script: '' } as never, references: [], shotPrompts: [], sceneWall: null }) as unknown as ProjectPackageState;

test('the readers: outfits, age variants and outfit choices read their short forms and name what does not fit', () => {
  const o = parseOutfits(`${OUTFITS}; nonsense; Rooftop jacket = again`);
  assert.deepEqual(o.outfits, [{ name: 'Festival wrap', prompt: 'saffron cotton wrap, brass bracelets', description: 'the kite scene' }, { name: 'Rooftop jacket', prompt: 'a blue quilted jacket' }]);
  assert.equal(o.skipped.length, 2);
  assert.equal(formatOutfits(o.outfits), OUTFITS);
  const a = parseAgeVariants('Child = 8; Elder = 72; Ghost = 200; Child = 9');
  assert.deepEqual(a.variants, [{ label: 'Child', age: 8 }, { label: 'Elder', age: 72 }]);
  assert.equal(a.skipped.length, 2);
  assert.equal(formatAgeVariants(a.variants), 'Child = 8; Elder = 72');
  const p = parseOutfitPicks('Meera = Festival wrap; Nora = Rooftop jacket; oops');
  assert.equal(p.picks.length, 2);
  assert.equal(p.skipped.length, 1);
  assert.equal(formatOutfitPicks(p.picks), 'Meera = Festival wrap; Nora = Rooftop jacket');
});

test('the package carries the outfits, the age variants and the shot choice, and the importer reads each one', () => {
  const run = fill(withWardrobe(), 'Meera = Festival wrap');
  const files = packageOf(run);
  assert.match(files.bible, /^outfits: Festival wrap = saffron cotton wrap/m);
  assert.match(files.bible, /^ageVariants: Child = 8; Elder = 72$/m);
  assert.match(files.bible, /Outfits: written in the outfits field of each character above\./);
  assert.match(files.shots, /^outfitSelections: Meera = Festival wrap$/m);
  const parsed = parseProjectPackage([{ name: '3_Production_Bible.md', text: files.bible }, { name: '4_Script.txt', text: files.script }, { name: '5_Shots.md', text: files.shots }]);
  const meera = parsed.references.find((r) => r.name === 'Meera') as Record<string, unknown>;
  assert.deepEqual(meera.outfitEntries, [{ name: 'Festival wrap', prompt: 'saffron cotton wrap, brass bracelets', description: 'the kite scene' }, { name: 'Rooftop jacket', prompt: 'a blue quilted jacket' }]);
  assert.deepEqual(meera.ageVariantEntries, [{ label: 'Child', age: 8 }, { label: 'Elder', age: 72 }]);
  assert.deepEqual((parsed.shots.find((s) => (s as Record<string, unknown>).outfitPickNames) as Record<string, unknown>).outfitPickNames, [{ character: 'Meera', outfit: 'Festival wrap' }]);
  assert.deepEqual(parsed.warnings.filter((w) => /outfit|age variant/i.test(w)), []);
});

test('the import puts the outfits and age variants on the character and the choice on the shot as ids', () => {
  const run = fill(withWardrobe(), 'Meera = Rooftop jacket');
  const result = importRun(run, emptyState());
  const meera = result.state.references.find((r) => r.name === 'Meera')!;
  assert.deepEqual(meera.outfits!.map((o) => [o.name, o.prompt, o.description]), [['Festival wrap', 'saffron cotton wrap, brass bracelets', 'the kite scene'], ['Rooftop jacket', 'a blue quilted jacket', undefined]]);
  assert.deepEqual(meera.ageVariants!.map((v) => [v.label, v.age]), [['Child', 8], ['Elder', 72]]);
  const jacket = meera.outfits!.find((o) => o.name === 'Rooftop jacket')!;
  const shot = result.state.shotPrompts.find((s) => s.outfitSelections);
  assert.deepEqual(shot!.outfitSelections, { [meera.id]: jacket.id });
  assert.equal(result.state.shotPrompts.filter((s) => s.outfitSelections).length, 1);
  // a second import changes nothing twice: the outfits merge by name, the age variants by label
  const again = importRun(run, result.state);
  const meera2 = again.state.references.find((r) => r.name === 'Meera')!;
  assert.equal(meera2.outfits!.length, 2);
  assert.equal(meera2.ageVariants!.length, 2);
});

test('an outfit choice that names no outfit is not imported and is said', () => {
  const run = fill(withWardrobe(), 'Meera = Ball gown');
  const files = packageOf(run);
  const parsed = parseProjectPackage([{ name: '3_Production_Bible.md', text: files.bible }, { name: '4_Script.txt', text: files.script }, { name: '5_Shots.md', text: files.shots }]);
  const { report, state } = applyProjectPackage(emptyState(), parsed);
  assert.ok(report.skipped.some((line) => /no outfit named "Ball gown"/.test(line)));
  assert.equal(state.shotPrompts.filter((s) => s.outfitSelections).length, 0);
});

test('step 4 checks the outfit choice against the characters in frame and their outfits', () => {
  const run = withWardrobe();
  assert.deepEqual(checkOutfitPicks(run, 0, 'Meera = festival wrap'), { text: 'Meera = Festival wrap', problems: [] });
  const bad = checkOutfitPicks(run, 0, 'Meera = Ball gown; Nora = Festival wrap; broken');
  assert.equal(bad.text, '');
  assert.equal(bad.problems.length, 3);
  assert.ok(bad.problems.some((p) => /Meera has no outfit named "Ball gown" \(Festival wrap, Rooftop jacket\)/.test(p)));
  assert.ok(bad.problems.some((p) => /Nora is not in frame/.test(p)));
  const issues = shotsIssues(fill(run, 'Meera = Ball gown'), ctx);
  assert.ok(issues.some((i) => i.level === 'error' && /S02-01: the outfit choice Meera has no outfit named "Ball gown"/.test(i.text) || /outfit choice Meera has no outfit named "Ball gown"/.test(i.text)));
  assert.ok(!shotsIssues(fill(run, 'Meera = Festival wrap'), ctx).some((i) => /outfit choice/.test(i.text)));
});

test('the checker knows outfitSelections and the package of a run with outfits has no unknown-field warning', async () => {
  const { checkProject } = await import('./checker/index.ts');
  const result = checkProject(packageOf(fill(withWardrobe(), 'Meera = Festival wrap')), ctx);
  assert.deepEqual(result.warnings.filter((w) => /unknown field/.test(w)), []);
});

test('the shot prompt lists each character\'s outfits and asks for the choice; without outfits it does not', () => {
  const run = withWardrobe();
  const prompt = buildShotsPrompt(run, 0, { niche });
  assert.match(prompt, /outfits: Festival wrap, Rooftop jacket/);
  assert.match(prompt, /- outfits: for a character shown above with outfits/);
  const plain = buildShotsPrompt(scriptedRun(), 0, { niche });
  assert.ok(!/outfits/.test(plain));
});

test('reading the model\'s answer: outfit choices are checked against the scene, bad ones are left out and said', () => {
  const run = withWardrobe();
  const key = chapterShots(run, 1)[0].key;
  const good = mergeAiShots(run, 1, { shots: [{ key, prompt: 'p', outfits: 'meera = rooftop jacket' }] });
  assert.equal(good.shots.drafts[key].outfits, 'Meera = Rooftop jacket');
  const bad = mergeAiShots(run, 1, { shots: [{ key, prompt: 'p', outfits: 'Meera = Ball gown; Ravi = Kurta' }] });
  assert.equal(bad.shots.drafts[key].outfits, '');
  assert.equal(bad.ignored.filter((line) => /outfit choice/.test(line)).length, 2);
});

test('the bible draft: outfits and age variants are asked for, kept in form, at most three outfits', () => {
  const schema = JSON.stringify(bibleJsonSchema('characters'));
  assert.ok(schema.includes('"outfits"') && schema.includes('"ageVariants"'));
  const run = scriptedRun();
  const four = 'A = a1; B = b1; C = c1; D = d1';
  const merged = mergeAiSection(bibleOf(run), 'characters', { characters: [{ name: 'Ravi', kind: 'person', description: 'A boy of 9.', prompt: 'a boy', outfits: four, ageVariants: 'Teen = 15; nope' }] }, run.brief);
  const ravi = merged.bible.characters.find((c) => c.fields.name === 'Ravi')!;
  assert.equal(ravi.fields.outfits, 'A = a1; B = b1; C = c1');
  assert.equal(ravi.fields.ageVariants, 'Teen = 15');
  assert.ok(merged.ignored.some((line) => /only the first 3 outfits/.test(line)));
  assert.ok(merged.ignored.some((line) => /age variant "nope"/.test(line)));
});
