// APP-247 part 2 (mockup 10e, the builder): an extra made of sections. The kinds and their limits, the checks from the menu, the form's values in a run, the
// file, the model's question and answer, the brief that picks extras from the Library, the list in step 6 and the agent route.
import assert from 'node:assert/strict';
import test from 'node:test';
import { approveBrief, briefIssues, createRun } from './brief.ts';
import { contextForRun } from './checker/index.ts';
import {
  EXTRA_CHECKS, EXTRA_KINDS, approveAllExtras, buildCustomPrompt, checksFor, choicesOf, customErrors, customFiles, customHasText, customIssues, customJsonSchema, customOf, customToText, customWanted,
  definitionProblems, draftCustomWithAi, emptyCustom, formSections, hasForm, limitText, mergeAiCustom, newSection, optionCount, sectionKey, withCustom, withKind,
} from './extraBuilder.ts';
import { extraFileName, extrasValue, isYoutubeId, wantedExtraIds } from './extraIds.ts';
import { chapterLines, youtubeWanted } from './extras.ts';
import { APPROVE_TARGETS, approveStep, nextAction, parseStepId, promptForStep, stepId, submitStep, type AgentLibrary } from './agentRoute.ts';
import { packageFiles } from './package.ts';
import { extrasList } from './publishing.ts';
import { ctx, lib, niche, scriptedRun, stamp, structure } from './testRun.ts';
import { EMPTY_SETTINGS, type CustomExtra, type ExtraDefinition, type ExtraSection, type Run } from './types.ts';

const definition = (sections: ExtraSection[], over: Partial<ExtraDefinition> = {}): ExtraDefinition => ({
  ...stamp, origin: 'user', id: 'insta-caption', name: 'Instagram caption', purpose: 'A caption for Instagram.', checkedOn: '', limits: [], sections, form: '', checkNotes: '', ...over,
});
const caption: ExtraSection = { name: 'Caption', rules: 'One short caption.\nNo hashtags here.', kind: 'text', max: 40, checks: ['length', 'leftover'] };
const tags: ExtraSection = { name: 'Hashtags', rules: 'Three to five.', kind: 'list', max: 12, count: 3, checks: ['length', 'leftover'] };
const hooks: ExtraSection = { name: 'Hook', rules: 'Pick the strongest.', kind: 'options', max: 30, count: 3, checks: ['length', 'leftover'] };
const audience: ExtraSection = { name: 'Audience', rules: '', kind: 'choice', choices: ['kids', 'family', 'adults'], checks: ['leftover'] };
const chaptersSection: ExtraSection = { name: 'Chapters', rules: '', kind: 'chapters' };
const rulesOnly: ExtraSection = { name: 'Tone', rules: 'Warm, never loud.' };

const run5 = (extras = 'insta-caption'): Run => { const run = scriptedRun(); return { ...run, approved: [1, 2, 3, 4, 5], brief: { ...run.brief, extras } }; };
const written = (run: Run, def: ExtraDefinition, values: Record<string, string[]>, picks: Record<string, number> = {}): Run => withCustom(run, def.id, { values, picks });
const today = new Date(2026, 11, 3);

// ---- which extras, and the file's name --------------------------------------------------------------------------------------

test('the brief\'s extras value is a list of ids; none and nothing are empty', () => {
  assert.deepEqual(wantedExtraIds('none'), []);
  assert.deepEqual(wantedExtraIds(''), []);
  assert.deepEqual(wantedExtraIds(undefined), []);
  assert.deepEqual(wantedExtraIds('youtube'), ['youtube']);
  assert.deepEqual(wantedExtraIds('YouTube, Insta-Caption'), ['youtube', 'insta-caption']);
  assert.deepEqual(wantedExtraIds('youtube; insta-caption + youtube  reel'), ['youtube', 'insta-caption', 'reel'], 'any of the separators, each id once');
  assert.equal(extrasValue([]), 'none');
  assert.equal(extrasValue(['youtube', 'insta-caption']), 'youtube, insta-caption');
});

test('YouTube is the built-in extra, found by its id only', () => {
  assert.equal(isYoutubeId('youtube'), true);
  assert.equal(isYoutubeId(' YouTube '), true);
  assert.equal(isYoutubeId('youtube-shorts'), false);
  assert.equal(isYoutubeId('insta-caption'), false);
});

test('an extra with an id like youtube-shorts is not mistaken for the YouTube extra', () => {
  const run = scriptedRun();
  assert.equal(youtubeWanted({ ...run, brief: { ...run.brief, extras: 'youtube-shorts' } }), false);
  assert.equal(youtubeWanted({ ...run, brief: { ...run.brief, extras: 'none' } }), false);
  assert.equal(youtubeWanted({ ...run, brief: { ...run.brief, extras: 'YouTube' } }), true);
  assert.equal(youtubeWanted({ ...run, brief: { ...run.brief, extras: 'youtube, insta-caption' } }), true);
  assert.equal(youtubeWanted({ ...run, brief: { ...run.brief, extras: 'none' }, extras: { youtube: { titles: [] } as never } }), true, 'something written for it counts');
});

test('the file of an extra is Extras/ and its name with letters, digits and underscores', () => {
  assert.equal(extraFileName({ id: 'insta-caption', name: 'Instagram caption' }), 'Extras/Instagram_caption.md');
  assert.equal(extraFileName({ id: 'x', name: '  Reel: hook & cover!  ' }), 'Extras/Reel_hook_cover.md');
  assert.equal(extraFileName({ id: 'blog-post', name: '!!!' }), 'Extras/blog_post.md', 'a name with no letters falls back to the id');
});

// ---- the menu and the kinds -------------------------------------------------------------------------------------------------

test('the menu has the five kinds and the four checks of the mockup', () => {
  assert.deepEqual(EXTRA_KINDS.map((entry) => entry.kind), ['text', 'list', 'options', 'choice', 'chapters']);
  assert.deepEqual(EXTRA_CHECKS.map((entry) => entry.check), ['length', 'leftover', 'times', 'links']);
  assert.deepEqual(checksFor('text'), ['length', 'leftover', 'times', 'links']);
  assert.deepEqual(checksFor('choice'), ['leftover']);
  assert.deepEqual(checksFor('chapters'), []);
});

test('a new section is text of up to 300 characters with the length and leftover checks', () => {
  assert.deepEqual(newSection('Caption'), { name: 'Caption', rules: '', kind: 'text', max: 300, checks: ['length', 'leftover'] });
});

test('changing a kind keeps what still makes sense and drops what does not', () => {
  const toChoice = withKind({ ...caption, checks: ['length', 'leftover', 'times'] }, 'choice');
  assert.equal(toChoice.kind, 'choice');
  assert.equal(toChoice.max, undefined, 'a choice has no character limit');
  assert.deepEqual(toChoice.checks, ['leftover'], 'only the checks a choice can have');
  const toOptions = withKind(caption, 'options');
  assert.equal(toOptions.count, 3, 'options start at three');
  assert.equal(toOptions.max, 40, 'the limit of a character stays');
  const toList = withKind(hooks, 'list');
  assert.equal(toList.count, 3, 'a list keeps its number of lines');
  const toText = withKind(hooks, 'text');
  assert.equal(toText.count, undefined, 'text has no number of lines');
  const plain = withKind({ ...caption, optional: true }, undefined);
  assert.deepEqual(plain, { name: 'Caption', rules: caption.rules }, 'rules only again');
  assert.deepEqual(withKind({ ...audience }, 'chapters').checks, []);
  assert.equal(withKind({ ...caption, optional: true }, 'chapters').optional, undefined);
});

test('only sections with a kind are places in the form', () => {
  const def = definition([rulesOnly, caption, chaptersSection]);
  assert.deepEqual(formSections(def).map((section) => section.name), ['Caption', 'Chapters']);
  assert.equal(hasForm(def), true);
  assert.equal(hasForm(definition([rulesOnly])), false);
  assert.equal(hasForm(definition([])), false);
});

test('a choice with no answers is yes or no, and options start at three', () => {
  assert.deepEqual(choicesOf({}), ['yes', 'no']);
  assert.deepEqual(choicesOf({ choices: [' ', ''] }), ['yes', 'no']);
  assert.deepEqual(choicesOf({ choices: ['kids', ' kids ', 'family'] }), ['kids', 'family']);
  assert.equal(optionCount({}), 3);
  assert.equal(optionCount({ count: 1 }), 3);
  assert.equal(optionCount({ count: 5 }), 5);
});

test('a section name becomes a key of the model\'s JSON', () => {
  assert.equal(sectionKey('Pinned comment'), 'pinned_comment');
  assert.equal(sectionKey('  Hook #1 '), 'hook_1');
  assert.equal(sectionKey('Café'), 'cafe');
  assert.equal(sectionKey('!!!'), 'section');
});

test('the limit of a section is said in words for each kind', () => {
  assert.equal(limitText(caption), 'up to 40 characters');
  assert.equal(limitText({ ...caption, checks: ['leftover'] }), 'up to 40 characters (not checked)');
  assert.equal(limitText({ ...caption, max: undefined }), 'no limit');
  assert.equal(limitText(tags), 'up to 3 lines, each up to 12 characters');
  assert.equal(limitText({ ...tags, count: undefined, max: undefined }), 'any number of lines');
  assert.equal(limitText(hooks), '3 options, each up to 30 characters, one picked');
  assert.equal(limitText(audience), 'kids / family / adults');
  assert.equal(limitText(chaptersSection), 'worked out from the shots');
  assert.equal(limitText(rulesOnly), 'rules only');
});

test('what is wrong with the way an extra is built is named', () => {
  assert.deepEqual(definitionProblems(definition([caption, tags, hooks, audience, chaptersSection, rulesOnly])), []);
  assert.deepEqual(definitionProblems(definition([])), []);
  assert.match(definitionProblems(definition([{ ...caption, name: ' ' }])).join('|'), /Section 1 has no name/);
  assert.match(definitionProblems(definition([caption, { ...hooks, name: 'caption' }])).join('|'), /Two sections are called "caption"/);
  assert.match(definitionProblems(definition([{ ...caption, max: 0 }])).join('|'), /"Caption": the limit must be a whole number from 1 to 5000/);
  assert.match(definitionProblems(definition([{ ...caption, max: 9000 }])).join('|'), /from 1 to 5000/);
  assert.match(definitionProblems(definition([{ ...tags, count: 80 }])).join('|'), /number of lines must be from 1 to 50/);
  assert.match(definitionProblems(definition([{ ...hooks, count: 9 }])).join('|'), /number of options must be from 2 to 6/);
  assert.match(definitionProblems(definition([{ ...audience, choices: ['only one'] }])).join('|'), /a choice needs at least two answers/);
  assert.deepEqual(definitionProblems(definition([{ ...rulesOnly, name: '' }])), [], 'a rules-only section is not a place in the form');
});

// ---- the values in a run ----------------------------------------------------------------------------------------------------

test('what is written is kept by the name of the section, and an empty form does not count as text', () => {
  const run = scriptedRun();
  assert.deepEqual(customOf(run, 'insta-caption'), emptyCustom());
  assert.equal(customHasText(emptyCustom()), false);
  assert.equal(customHasText(null), false);
  assert.equal(customHasText({ values: { Caption: ['  '] }, picks: {} }), false);
  const next = withCustom(run, 'insta-caption', { values: { Caption: ['Why kites fly'] }, picks: {} }, '2026-12-03T00:00:00.000Z');
  assert.equal(customHasText(customOf(next, 'insta-caption')), true);
  assert.equal(next.updatedAt, '2026-12-03T00:00:00.000Z');
  assert.equal(next.extras?.youtube, null, 'the YouTube extra is not touched');
  assert.equal(run.extras?.custom, undefined, 'the run that was passed in is not changed');
});

test('the extras the brief asks for, and the ones already started, are wanted; the YouTube extra and one with no form are not', () => {
  const def = definition([caption]);
  const other = definition([hooks], { id: 'reel-hooks', name: 'Reel hooks' });
  const bare = definition([rulesOnly], { id: 'notes', name: 'Notes' });
  const yt = definition([caption], { id: 'youtube', name: 'YouTube metadata' });
  const run = scriptedRun();
  const all = [def, other, bare, yt];
  assert.deepEqual(customWanted({ ...run, brief: { ...run.brief, extras: 'none' } }, all), []);
  assert.deepEqual(customWanted({ ...run, brief: { ...run.brief, extras: 'youtube, INSTA-caption, notes' } }, all).map((entry) => entry.id), ['insta-caption'], 'YouTube is built in and notes has no form');
  assert.deepEqual(customWanted({ ...run, brief: { ...run.brief, extras: 'none' }, extras: { youtube: null, custom: { 'reel-hooks': emptyCustom() } } }, all).map((entry) => entry.id), ['reel-hooks'], 'a form that was started is wanted');
});

// ---- the checks -------------------------------------------------------------------------------------------------------------

const errorsOf = (run: Run, def: ExtraDefinition) => customIssues(run, def, today).filter((issue) => issue.level === 'error').map((issue) => issue.text);

test('every required section must be written, an optional one may stay empty', () => {
  const def = definition([caption, { ...tags, optional: true }, audience]);
  const run = run5();
  assert.deepEqual(errorsOf(run, def), ['Extras/Instagram_caption.md: Caption is empty.', 'Extras/Instagram_caption.md: Audience is empty.']);
  const filled = written(run, def, { Caption: ['Why kites fly'], Audience: ['family'] });
  assert.deepEqual(errorsOf(filled, def), []);
});

test('text: the limit is an error, only when the length check is on', () => {
  const def = definition([caption]);
  const long = written(run5(), def, { Caption: ['x'.repeat(41)] });
  assert.deepEqual(errorsOf(long, def), ['Extras/Instagram_caption.md: Caption is 41 characters; the limit is 40.']);
  assert.deepEqual(errorsOf(long, definition([{ ...caption, checks: ['leftover'] }])), [], 'the length check is off');
  assert.deepEqual(errorsOf(written(run5(), def, { Caption: ['x'.repeat(40)] }), def), [], 'exactly the limit is fine');
  assert.deepEqual(errorsOf(written(run5(), def, { Caption: ['का'.repeat(21)] }), def), ['Extras/Instagram_caption.md: Caption is 42 characters; the limit is 40.'], 'characters, not bytes');
});

test('list: too many lines and a long line are errors, blank lines are not lines', () => {
  const def = definition([tags]);
  const run = run5();
  assert.deepEqual(errorsOf(written(run, def, { Hashtags: ['#a', '#b', '#c'] }), def), []);
  assert.deepEqual(errorsOf(written(run, def, { Hashtags: ['#a', '', '#b', '  ', '#c'] }), def), []);
  assert.deepEqual(errorsOf(written(run, def, { Hashtags: ['#a', '#b', '#c', '#d'] }), def), ['Extras/Instagram_caption.md: Hashtags has 4 lines; the limit is 3.']);
  assert.deepEqual(errorsOf(written(run, def, { Hashtags: ['#a', '#a-very-long-hashtag', '#c'] }), def), ['Extras/Instagram_caption.md: Hashtags, line 2 is 20 characters; the limit is 12.']);
});

test('options: the right number, each within the limit, and one picked', () => {
  const def = definition([hooks]);
  const run = run5();
  assert.deepEqual(errorsOf(written(run, def, { Hook: ['One', 'Two', 'Three'] }, { Hook: 2 }), def), []);
  assert.deepEqual(errorsOf(written(run, def, { Hook: ['One', 'Two'] }, { Hook: 1 }), def), ['Extras/Instagram_caption.md: Hook needs exactly 3 options, found 2.']);
  assert.deepEqual(errorsOf(written(run, def, { Hook: ['One', 'Two', 'x'.repeat(31)] }, { Hook: 1 }), def), ['Extras/Instagram_caption.md: Hook, option 3 is 31 characters; the limit is 30.']);
  assert.deepEqual(errorsOf(written(run, def, { Hook: ['One', 'Two', 'Three'] }), def), ['Extras/Instagram_caption.md: Choose which of the Hook options you pick.']);
  assert.deepEqual(errorsOf(written(run, def, { Hook: ['One', 'Two', 'Three'] }, { Hook: 4 }), def), ['Extras/Instagram_caption.md: Choose which of the Hook options you pick.']);
});

test('a choice must be one of its answers, in any case', () => {
  const def = definition([audience]);
  const run = run5();
  assert.deepEqual(errorsOf(written(run, def, { Audience: ['Family'] }), def), []);
  assert.deepEqual(errorsOf(written(run, def, { Audience: ['teens'] }), def), ['Extras/Instagram_caption.md: Audience must be one of: kids, family, adults.']);
  const yesNo = definition([{ name: 'Kids', rules: '', kind: 'choice' }]);
  assert.deepEqual(errorsOf(written(run, yesNo, { Kids: ['maybe'] }), yesNo), ['Extras/Instagram_caption.md: Kids must be one of: yes, no.']);
});

test('the leftover check finds a <...> placeholder in any kind that has it on', () => {
  const def = definition([caption, tags]);
  const run = written(run5(), def, { Caption: ['Why <the hook> flies'], Hashtags: ['#a', '<tag>', '#c'] });
  assert.deepEqual(errorsOf(run, def), ['Extras/Instagram_caption.md: Caption: a <...> placeholder from the form is left in.', 'Extras/Instagram_caption.md: Hashtags: a <...> placeholder from the form is left in.']);
  const off = definition([{ ...caption, checks: ['length'] }]);
  assert.deepEqual(errorsOf(written(run5(), off, { Caption: ['Why <the hook> flies'] }), off), []);
  assert.equal(errorsOf(written(run5(), def, { Caption: ['1 < 2 and 3 > 2'], Hashtags: ['#a', '#b', '#c'] }), def).length, 1, 'the generator\'s own rule: anything between < and > on one line counts');
});

test('the times check holds chapter lines to the times worked out from the shots', () => {
  const def = definition([{ name: 'Timestamps', rules: '', kind: 'text', max: 400, checks: ['times'] }]);
  const run = run5();
  assert.deepEqual(chapterLines(run).map((entry) => entry.time), ['00:00', '00:08', '00:32', '00:48']);
  const right = '00:00 Part A\n00:08 Part B\n00:32 Part C\n00:48 Part D';
  assert.deepEqual(errorsOf(written(run, def, { Timestamps: [right] }), def), []);
  assert.deepEqual(errorsOf(written(run, def, { Timestamps: ['00:00 Part A\n00:20 Part B\n00:32 Part C\n00:48 Part D'] }), def), ['Extras/Instagram_caption.md: Timestamps: the chapter times do not match the shots; expected 00:00, 00:08, 00:32, 00:48.']);
  assert.deepEqual(errorsOf(written(run, def, { Timestamps: ['00:00 Part A\n00:08 Part B'] }), def).length, 1, 'too few chapter lines');
  assert.deepEqual(errorsOf(written(run, def, { Timestamps: ['A story about the wind, no times at all.'] }), def), [], 'no time lines, nothing to match');
  const off = definition([{ name: 'Timestamps', rules: '', kind: 'text', max: 400, checks: [] }]);
  assert.deepEqual(errorsOf(written(run, off, { Timestamps: ['00:00 Part A\n00:20 Part B'] }), off), [], 'the check is off');
});

test('the links check accepts the bible\'s sources and refuses any other link', () => {
  const def = definition([{ name: 'Sources', rules: '', kind: 'list', checks: ['links'] }]);
  const run = run5();
  assert.deepEqual(errorsOf(written(run, def, { Sources: ['https://en.wikipedia.org/wiki/Kite'] }), def), []);
  assert.deepEqual(errorsOf(written(run, def, { Sources: ['https://en.wikipedia.org/wiki/Kite.'] }), def), [], 'a full stop after the link is not part of it');
  assert.deepEqual(errorsOf(written(run, def, { Sources: ['https://example.com/made-up'] }), def), ['Extras/Instagram_caption.md: Sources: link not in the bible\'s sources: https://example.com/made-up']);
  const off = definition([{ name: 'Sources', rules: '', kind: 'list', checks: [] }]);
  assert.deepEqual(errorsOf(written(run, off, { Sources: ['https://example.com/made-up'] }), off), []);
});

test('the chapters section has nothing to type and nothing to check', () => {
  const def = definition([chaptersSection]);
  assert.deepEqual(customIssues(run5(), def, today), []);
});

test('an extra whose limits were checked more than 90 days ago is reminded, one with no date is not', () => {
  const old = definition([chaptersSection], { checkedOn: '2026-06-01' });
  assert.match(customIssues(run5(), old, today).map((issue) => `${issue.level}: ${issue.text}`).join('|'), /^warning: The limits of Instagram caption were last checked 185 days ago/);
  assert.deepEqual(customIssues(run5(), definition([chaptersSection], { checkedOn: '2026-11-20' }), today), []);
  assert.deepEqual(customIssues(run5(), definition([chaptersSection]), today), []);
});

test('the approval of step 6 is refused while a wanted extra has an error, and passes when none has', () => {
  const def = definition([caption, hooks]);
  const run = run5();
  assert.throws(() => approveAllExtras(run, ctx, [def]), /Instagram caption still has errors: Extras\/Instagram_caption\.md: Caption is empty\./);
  const good = written(run, def, { Caption: ['Why kites fly'], Hook: ['One', 'Two', 'Three'] }, { Hook: 1 });
  assert.deepEqual(approveAllExtras(good, ctx, [def], '2026-12-03T00:00:00.000Z').approved, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(customErrors(good, [def]), []);
  assert.equal(customErrors(run, [def])[0].extra, 'Instagram caption');
  const notAsked = { ...run, brief: { ...run.brief, extras: 'none' } };
  assert.deepEqual(approveAllExtras(notAsked, ctx, [def]).approved, [1, 2, 3, 4, 5, 6], 'an extra the brief did not ask for does not hold the approval back');
  assert.throws(() => approveAllExtras({ ...run, approved: [1, 2, 3] }, ctx, [def]), /Approve steps 1 to 5 first/);
});

// ---- the file ---------------------------------------------------------------------------------------------------------------

test('the file has each section under its heading in a fenced block, the option picked under its block, and the chapters from the shots', () => {
  const def = definition([caption, tags, hooks, audience, chaptersSection, rulesOnly]);
  const run = written(run5(), def, { Caption: ['Why kites fly'], Hashtags: ['#kites', '#wind'], Hook: ['One', 'Two', 'Three'], Audience: ['family'] }, { Hook: 2 });
  assert.equal(customToText(run, def), [
    '# Instagram caption — Why Kites Fly', '',
    '## Caption', '', '```', 'Why kites fly', '```', '',
    '## Hashtags', '', '```', '- #kites', '- #wind', '```', '',
    '## Hook', '', '```', '1. One', '2. Two', '3. Three', '```', '', 'picked: 2', '',
    '## Audience', '', '```', 'family', '```', '',
    '## Chapters', '', '```', '00:00 Part A', '00:08 Part B', '00:32 Part C', '00:48 Part D', '```', '',
  ].join('\n').replace(/\n+$/, '\n'));
  assert.ok(!customToText(run, def).includes('Tone'), 'a rules-only section is not in the file');
});

test('a fence in what was written cannot break the file', () => {
  const def = definition([caption]);
  const text = customToText(written(run5(), def, { Caption: ['a ```code``` b'] }), def);
  assert.equal(text.split('```').length - 1, 2);
  assert.match(text, /a '''code''' b/);
});

test('the files of the wanted extras that have text are part of the export, after the YouTube file, and never given to the importer', () => {
  const def = definition([caption]);
  const run = written(run5(), def, { Caption: ['Why kites fly'] });
  assert.deepEqual(customFiles(run, [def]).map((file) => file.name), ['Extras/Instagram_caption.md']);
  assert.deepEqual(customFiles(run5(), [def]), [], 'nothing written, no file');
  assert.deepEqual(customFiles({ ...run, brief: { ...run.brief, extras: 'none' }, extras: { youtube: null } }, [def]), [], 'not asked for and not started');
  const names = (files: Array<{ name: string }>) => files.map((file) => file.name);
  assert.deepEqual(names(packageFiles(run)), ['1_Brief.md', '2_Research.md', '3_Production_Bible.md', '4_Script.txt', '5_Shots.md'], 'the importer\'s list has no extra files');
  assert.deepEqual(names(packageFiles(run, {}, [def])).slice(-1), ['Extras/Instagram_caption.md']);
});

// ---- the list in step 6 -----------------------------------------------------------------------------------------------------

test('step 6 lists YouTube first and every extra of the Library that has a form, each with where it stands', () => {
  const def = definition([caption]);
  const bare = definition([rulesOnly], { id: 'notes', name: 'Notes' });
  const base = run5('none');
  assert.deepEqual(extrasList(base, [def, bare]).map((item) => `${item.id}:${item.status}`), ['youtube:not asked for', 'insta-caption:not asked for']);
  const asked = run5('insta-caption');
  assert.equal(extrasList(asked, [def])[1].status, 'not started');
  const started = written(asked, def, { Caption: ['Why kites fly'] });
  assert.equal(extrasList(started, [def])[1].status, 'draft');
  assert.equal(extrasList({ ...started, approved: [1, 2, 3, 4, 5, 6] }, [def])[1].status, 'approved');
  assert.deepEqual(extrasList(base).map((item) => item.id), ['youtube'], 'with no Library given, only YouTube');
});

// ---- the brief picks extras from the Library --------------------------------------------------------------------------------

test('a brief extra that is not in the Library is a warning, none and youtube are fine, and without a Library nothing is looked up', () => {
  const run = scriptedRun();
  const library = { niches: [niche], structures: [structure], frameRules: lib.frameRules, extras: [definition([caption]), definition([caption], { id: 'youtube', name: 'YouTube metadata' })] };
  const issuesFor = (extras: string, withLibrary = true) => briefIssues({ ...run.brief, extras }, withLibrary ? library : { ...library, extras: undefined }).filter((issue) => issue.field === 'extras');
  assert.deepEqual(issuesFor('none'), []);
  assert.deepEqual(issuesFor('youtube, insta-caption'), []);
  assert.match(issuesFor('youtube, reel-hooks')[0].text, /Extra "reel-hooks" is not in the Library/);
  assert.equal(issuesFor('youtube, reel-hooks')[0].level, 'warning');
  assert.deepEqual(issuesFor('reel-hooks', false), []);
});

// ---- the model --------------------------------------------------------------------------------------------------------------

test('the model is asked for each section by its key, with its kind, limit and rules, and the film\'s facts', () => {
  const def = definition([caption, tags, hooks, audience, chaptersSection, rulesOnly]);
  const prompt = buildCustomPrompt(run5(), def, { niche });
  assert.match(prompt, /You are writing the "Instagram caption" for a finished short film/);
  assert.match(prompt, /What it is for: A caption for Instagram\./);
  assert.match(prompt, /Facts the film states: The Sun enters Makara\./);
  assert.match(prompt, /Chapters \(already timed, do not write times\): 00:00 Part A; 00:08 Part B; 00:32 Part C; 00:48 Part D/);
  assert.match(prompt, /- caption \(Caption: text; at most 40 characters\): One short caption\. No hashtags here\./);
  assert.match(prompt, /- hashtags \(Hashtags: a list, one item per line; each at most 12 characters; at most 3 lines\): Three to five\./);
  assert.match(prompt, /- hook \(Hook: 3 options, the best one first; each at most 30 characters\): Pick the strongest\./);
  assert.match(prompt, /- audience \(Audience: one of: kids, family, adults\): no further rules/);
  assert.ok(!/chapters \(/i.test(prompt.split('The sections, by the key')[1] ?? ''), 'the chapters section is not asked for');
  assert.ok(!prompt.includes('Tone'), 'a rules-only section is not asked for');
});

test('the schema has a key for each section that is asked for; an optional one is not required', () => {
  const def = definition([caption, { ...tags, optional: true }, hooks, audience, chaptersSection, rulesOnly]);
  const schema = customJsonSchema(def) as { properties: Record<string, { type: string }>; required: string[] };
  assert.deepEqual(Object.keys(schema.properties), ['caption', 'hashtags', 'hook', 'audience']);
  assert.equal(schema.properties.caption.type, 'STRING');
  assert.equal(schema.properties.hashtags.type, 'ARRAY');
  assert.equal(schema.properties.hook.type, 'ARRAY');
  assert.deepEqual(schema.required, ['caption', 'hook', 'audience']);
});

test('the answer is read section by section: what fits is taken, what does not is left as it was and said', () => {
  const def = definition([caption, tags, hooks, audience]);
  const run = written(run5(), def, { Caption: ['Old caption'], Hook: ['A', 'B', 'C'] }, { Hook: 3 });
  const got = mergeAiCustom(run, def, { caption: '  Why kites fly \n', hashtags: ['- #kites', '2) #wind', '', '#air', '#extra'], hook: ['Only one', 'Only two'], audience: 'Teens' });
  assert.deepEqual(got.custom.values.Caption, ['Why kites fly']);
  assert.deepEqual(got.custom.values.Hashtags, ['#kites', '#wind', '#air'], 'list marks are dropped and the list is cut to the number of lines');
  assert.deepEqual(got.custom.values.Hook, ['A', 'B', 'C'], 'two options instead of three: left as it was');
  assert.equal(got.custom.picks.Hook, 3, 'and so is the pick');
  assert.equal(got.custom.values.Audience, undefined, 'not one of the answers');
  assert.deepEqual(got.ignored, ['Hook: the answer had 2 options instead of 3, so it was left as it was', 'Audience: "Teens" is not one of kids, family, adults, so it was left as it was']);
  const ok = mergeAiCustom(run, def, { hook: ['One', 'Two', 'Three'], audience: 'FAMILY' });
  assert.deepEqual(ok.custom.values.Hook, ['One', 'Two', 'Three']);
  assert.equal(ok.custom.picks.Hook, 1, 'new options start with the first picked');
  assert.deepEqual(ok.custom.values.Audience, ['family'], 'the answer\'s own spelling');
  assert.deepEqual(ok.custom.values.Caption, ['Old caption'], 'a section the answer left out is kept');
  assert.deepEqual(mergeAiCustom(run, def, null).custom, run.extras!.custom!['insta-caption']);
});

test('a list given as one text with line breaks is read as lines', () => {
  const def = definition([tags]);
  const got = mergeAiCustom(run5(), def, { hashtags: '#a\n#b\n#c\n#d' });
  assert.deepEqual(got.custom.values.Hashtags, ['#a', '#b', '#c']);
});

test('drafting with the model fills the form, refuses a reply that is not JSON, and refuses an answer that changes nothing', async () => {
  const def = definition([caption]);
  const run = run5();
  const ok = await draftCustomWithAi(async () => JSON.stringify({ caption: 'Why kites fly' }), run, def, { niche });
  assert.deepEqual(ok.custom.values.Caption, ['Why kites fly']);
  const fenced = await draftCustomWithAi(async () => '```json\n{"caption":"Hello"}\n```', run, def, { niche });
  assert.deepEqual(fenced.custom.values.Caption, ['Hello']);
  await assert.rejects(draftCustomWithAi(async () => 'not json', run, def, { niche }), /did not return JSON, so Instagram caption was not changed/);
  await assert.rejects(draftCustomWithAi(async () => '{}', run, def, { niche }), /The answer changed nothing/);
});

// ---- the agent route --------------------------------------------------------------------------------------------------------

const library = (extras: ExtraDefinition[]): AgentLibrary => ({ niches: [niche], structures: [structure], styles: [], settings: EMPTY_SETTINGS(), extras });

test('an agent names the step extra:ID, and the id round-trips', () => {
  assert.deepEqual(parseStepId('extra:insta-caption'), { kind: 'extra', id: 'insta-caption' });
  assert.deepEqual(parseStepId(' EXTRA:Reel_Hooks '), { kind: 'extra', id: 'reel_hooks' });
  assert.equal(stepId({ kind: 'extra', id: 'insta-caption' }), 'extra:insta-caption');
  assert.throws(() => parseStepId('extra:'), /is not a step/);
  assert.throws(() => parseStepId('extra:bad id'), /is not a step/);
});

test('the agent gets the same question and schema the app asks its own model, and an answer goes through the same merge', async () => {
  const def = definition([caption, hooks]);
  const run = run5();
  const lib = library([def]);
  const asked = await promptForStep(run, { kind: 'extra', id: 'insta-caption' }, lib);
  assert.equal(asked.step, 'extra:insta-caption');
  assert.equal(asked.prompt, buildCustomPrompt(run, def, { niche }));
  assert.deepEqual(asked.schema, customJsonSchema(def));
  const result = await submitStep(run, { kind: 'extra', id: 'insta-caption' }, { caption: 'Why kites fly', hook: ['One', 'Two', 'Three'] }, lib);
  assert.deepEqual(customOf(result.run, 'insta-caption').values, { Caption: ['Why kites fly'], Hook: ['One', 'Two', 'Three'] });
  assert.deepEqual(customOf(result.run, 'insta-caption').picks, { Hook: 1 }, 'the first option is picked until you choose another');
  assert.deepEqual(result.issues.filter((issue) => issue.level === 'error'), [], 'the extra\'s own checks are satisfied by the answer');
});

test('an agent cannot draft an extra that is not in the Library, has no form, is YouTube, was not asked for, or is locked', async () => {
  const def = definition([caption]);
  const bare = definition([rulesOnly], { id: 'notes', name: 'Notes' });
  const run = run5('insta-caption, notes');
  const lib = library([def, bare, definition([caption], { id: 'youtube', name: 'YouTube metadata' })]);
  await assert.rejects(promptForStep(run, { kind: 'extra', id: 'nope' }, lib), /"nope" is not an extra built in the Library/);
  await assert.rejects(promptForStep(run, { kind: 'extra', id: 'notes' }, lib), /has no section with a kind yet/);
  await assert.rejects(promptForStep(run, { kind: 'extra', id: 'youtube' }, lib), /The YouTube extra is the step youtube/);
  await assert.rejects(submitStep(run5('none'), { kind: 'extra', id: 'insta-caption' }, { caption: 'x' }, lib), /The brief does not ask for the extra "insta-caption"/);
  await assert.rejects(submitStep({ ...run, approved: [1, 2, 3] }, { kind: 'extra', id: 'insta-caption' }, { caption: 'x' }, lib), /Approve steps 1 to 5 first/);
  await assert.rejects(submitStep({ ...run, approved: [1, 2, 3, 4, 5, 6] }, { kind: 'extra', id: 'insta-caption' }, { caption: 'x' }, lib), /approved and locked/);
});

test('the next action drafts an extra that has no text, then offers the approval of the extras', () => {
  const def = definition([caption]);
  const run = run5();
  const next = nextAction(run, [def]);
  assert.deepEqual(next, { action: 'draft', step: 'extra:insta-caption', why: 'The brief asks for the extra "Instagram caption" and none of it is written.' });
  const filled = written(run, def, { Caption: ['Why kites fly'] });
  assert.deepEqual(nextAction(filled, [def]), { action: 'approve', target: 'extras', why: 'The extras are written.' });
  assert.equal(nextAction(run5('none'), [def]).action, 'done');
  assert.equal(nextAction(run, []).action, 'done', 'without the Library\'s extras there is nothing to ask for');
  const both = run5('youtube, insta-caption');
  assert.equal((nextAction(both, [def]) as { step: string }).step, 'youtube', 'YouTube first');
});

test('approving the extras through the agent route applies the checks of every wanted extra and reports the warnings', () => {
  const def = definition([caption], { checkedOn: '2020-01-01' });
  const run = run5();
  assert.ok(APPROVE_TARGETS.includes('extras'));
  assert.throws(() => approveStep(run, 'extras', library([def])), /Instagram caption still has errors/);
  const good = written(run, def, { Caption: ['Why kites fly'] });
  const approved = approveStep(good, 'extras', library([def]));
  assert.deepEqual(approved.run.approved, [1, 2, 3, 4, 5, 6]);
  assert.match(approved.warnings.join('|'), /The limits of Instagram caption were last checked/);
});

test('the context of a run is unchanged by the builder (extras come in through the Library)', () => {
  const run = scriptedRun();
  const context = contextForRun(run, { niches: [niche], structures: [structure], settings: { frameRules: lib.frameRules }, extras: [definition([caption])] });
  assert.equal(context.youtubeLimits?.titleMax, 100);
});

test('approving the brief keeps working with the extras list on it', () => {
  const run = scriptedRun();
  assert.doesNotThrow(() => approveBrief({ ...createRun('t', 'Sanatan', 'step-by-step', lib), brief: { ...run.brief, extras: 'youtube, insta-caption' } }, lib));
});

test('a CustomExtra is plain data (it survives a copy through JSON, as a saved run does)', () => {
  const value: CustomExtra = { values: { Caption: ['Why kites fly'], Hook: ['A', 'B', 'C'] }, picks: { Hook: 2 } };
  assert.deepEqual(JSON.parse(JSON.stringify(value)), value);
});
