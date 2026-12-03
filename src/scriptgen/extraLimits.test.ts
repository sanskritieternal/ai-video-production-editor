// APP-247, first part (mockup 10e): the YouTube limits are numbers, the Library edits them, and the check reads them at once. With the
// default numbers the TypeScript checker still gives the Python checker's answer (the frozen tests in checker/ cover that); here a number
// is changed and the check follows it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRun, type RunLibrary } from './brief.ts';
import { checkProject, contextForRun, contextFromLibrary, type CheckContext, type ProjectFiles } from './checker/index.ts';
import { buildYoutubePrompt, chapterRuleLevel, emptyYoutube, extrasIssues, mergeAiYoutube } from './extras.ts';
import {
  LIMITS_STALE_DAYS, YOUTUBE_LIMIT_FIELDS, commas, dateText, limitProblems, limitsAreCustom, limitsFrom, numberWord, staleLimitsText, withDefaultLimits, withLimit, youtubeDefinitionOf, youtubeLimitsOf,
} from './extraLimits.ts';
import { DEFAULT_FRAME_RULES, DEFAULT_YOUTUBE_LIMITS, type ExtraDefinition, type YoutubeLimits } from './types.ts';

const here = (path: string) => new URL(path, import.meta.url);
const library = JSON.parse(readFileSync(here('./checker/fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
const baseCtx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
const read = (rel: string) => readFileSync(here(`./checker/fixtures/juno/${rel}`), 'utf8').replace(/\r\n?/g, '\n');
const juno = (): ProjectFiles => ({ brief: read('1_Brief.md'), research: read('2_Research.md'), bible: read('3_Production_Bible.md'), script: read('4_Script.txt'), shots: read('5_Shots.md'), youtube: read('Extras/YouTube_Metadata.md') });
const mine = (lines: string[]) => lines.filter((line) => line.startsWith('Extras/YouTube_Metadata.md'));
const withLimits = (limits: Partial<YoutubeLimits>) => checkProject(juno(), { ...baseCtx, youtubeLimits: { ...DEFAULT_YOUTUBE_LIMITS, ...limits } });
const day = (text: string) => { const [y, m, d] = text.split('-').map(Number); return new Date(y, m - 1, d); };

// ---- the numbers ------------------------------------------------------------------------------------------------------------

test('the default numbers are the ones check_project.py hard-codes', () => {
  assert.deepEqual(DEFAULT_YOUTUBE_LIMITS, { titleMax: 100, titleWarn: 70, descriptionMax: 5000, tagsMax: 500, tagsAimMin: 10, tagsAimMax: 15, hashtagsWarnOver: 5, hashtagsIgnoredOver: 60, chaptersMin: 3, chapterMinSeconds: 10 });
  assert.deepEqual(YOUTUBE_LIMIT_FIELDS.map((field) => field.key).sort(), Object.keys(DEFAULT_YOUTUBE_LIMITS).sort(), 'every number has a field on the Extras tab');
  for (const field of YOUTUBE_LIMIT_FIELDS) assert.ok(DEFAULT_YOUTUBE_LIMITS[field.key] >= field.min && DEFAULT_YOUTUBE_LIMITS[field.key] <= field.max, `${field.key}: the default is inside its range`);
});

test('a missing, unreadable or out-of-range number is the default, a good one is kept', () => {
  assert.deepEqual(limitsFrom(undefined), DEFAULT_YOUTUBE_LIMITS);
  assert.deepEqual(limitsFrom(null), DEFAULT_YOUTUBE_LIMITS);
  assert.deepEqual(limitsFrom({}), DEFAULT_YOUTUBE_LIMITS);
  const got = limitsFrom({ titleMax: 80, titleWarn: 'abc', descriptionMax: -5, tagsMax: 250.9, tagsAimMin: '12', tagsAimMax: Number.NaN, hashtagsWarnOver: 0, hashtagsIgnoredOver: 0, chaptersMin: 1e9, chapterMinSeconds: null });
  assert.equal(got.titleMax, 80, 'a good number is kept');
  assert.equal(got.titleWarn, 70, 'text is the default');
  assert.equal(got.descriptionMax, 5000, 'below the range is the default');
  assert.equal(got.tagsMax, 250, 'a fraction is cut to a whole number');
  assert.equal(got.tagsAimMin, 12, 'a number typed as text is read');
  assert.equal(got.tagsAimMax, 15, 'NaN is the default');
  assert.equal(got.hashtagsWarnOver, 0, 'zero is allowed where the range starts at zero (no hashtag warning room)');
  assert.equal(got.hashtagsIgnoredOver, 60, 'zero is below the range of that one');
  assert.equal(got.chaptersMin, 3, 'above the range is the default');
  assert.equal(got.chapterMinSeconds, 10, 'null is the default');
});

test('the YouTube extra of a Library is found by its id, then by its name', () => {
  assert.equal(youtubeDefinitionOf([{ id: 'insta', name: 'Instagram' }, { id: 'youtube', name: 'YouTube metadata' }])?.id, 'youtube');
  assert.equal(youtubeDefinitionOf([{ id: 'insta', name: 'Instagram' }, { id: 'yt', name: 'My YouTube form' }])?.id, 'yt');
  assert.equal(youtubeDefinitionOf([{ id: 'YouTube', name: 'x' }, { id: 'youtube-shorts', name: 'Shorts' }])?.id, 'YouTube', 'the id youtube wins over a later match');
  assert.equal(youtubeDefinitionOf([{ id: 'insta', name: 'Instagram' }]), null);
  assert.equal(youtubeDefinitionOf([]), null);
  assert.equal(youtubeDefinitionOf(undefined), null);
});

test('the limits of a Library come from its YouTube extra and are the defaults without one', () => {
  assert.deepEqual(youtubeLimitsOf([{ id: 'youtube', limitNumbers: { titleMax: 90 } }]), { ...DEFAULT_YOUTUBE_LIMITS, titleMax: 90 });
  assert.deepEqual(youtubeLimitsOf([{ id: 'insta', limitNumbers: { titleMax: 90 } }]), DEFAULT_YOUTUBE_LIMITS);
  assert.deepEqual(youtubeLimitsOf([{ id: 'youtube' }]), DEFAULT_YOUTUBE_LIMITS, 'an older save with no numbers');
  assert.deepEqual(youtubeLimitsOf(undefined), DEFAULT_YOUTUBE_LIMITS);
});

test('numbers that do not fit together are named, and the defaults fit', () => {
  assert.deepEqual(limitProblems(DEFAULT_YOUTUBE_LIMITS), []);
  assert.equal(limitProblems({ ...DEFAULT_YOUTUBE_LIMITS, titleWarn: 120 }).length, 1);
  assert.equal(limitProblems({ ...DEFAULT_YOUTUBE_LIMITS, tagsAimMin: 20 }).length, 1);
  assert.equal(limitProblems({ ...DEFAULT_YOUTUBE_LIMITS, hashtagsWarnOver: 70 }).length, 1);
  assert.equal(limitProblems({ ...DEFAULT_YOUTUBE_LIMITS, titleWarn: 120, tagsAimMin: 20, hashtagsWarnOver: 70 }).length, 3);
});

// ---- changing a limit -------------------------------------------------------------------------------------------------------

const definition = (over: Partial<ExtraDefinition> = {}): ExtraDefinition => ({
  id: 'youtube', name: 'YouTube metadata', origin: 'import', edited: false, createdAt: '', updatedAt: '', purpose: '', checkedOn: '2026-11-18', limits: [], sections: [], form: '', checkNotes: '', ...over,
});

test('changing one number keeps the others and sets the checked-on date to today', () => {
  const before = definition({ limitNumbers: { titleMax: 90 } });
  const after = withLimit(before, 'descriptionMax', 4000, day('2026-12-03'));
  assert.deepEqual(after.limitNumbers, { ...DEFAULT_YOUTUBE_LIMITS, titleMax: 90, descriptionMax: 4000 });
  assert.equal(after.checkedOn, '2026-12-03');
  assert.deepEqual(before.limitNumbers, { titleMax: 90 }, 'the definition that was passed in is not changed');
  assert.equal(before.checkedOn, '2026-11-18');
});

test('the date is written as YYYY-MM-DD with two digits for the month and the day', () => {
  assert.equal(dateText(day('2026-01-05')), '2026-01-05');
  assert.equal(dateText(day('2026-12-31')), '2026-12-31');
  assert.equal(withLimit(definition(), 'titleMax', 80, day('2027-03-09')).checkedOn, '2027-03-09');
});

test('a value that is not a limit is not written: the number falls back to its default', () => {
  assert.equal(limitsFrom(withLimit(definition(), 'titleMax', 'abc').limitNumbers).titleMax, 100);
  assert.equal(limitsFrom(withLimit(definition(), 'titleMax', 5000).limitNumbers).titleMax, 100);
});

test('putting the generator\'s numbers back sets all of them and the date', () => {
  const custom = withLimit(definition(), 'titleMax', 60, day('2026-12-01'));
  assert.equal(limitsAreCustom(limitsFrom(custom.limitNumbers)), true);
  const back = withDefaultLimits(custom, day('2026-12-03'));
  assert.deepEqual(back.limitNumbers, DEFAULT_YOUTUBE_LIMITS);
  assert.equal(back.checkedOn, '2026-12-03');
  assert.equal(limitsAreCustom(limitsFrom(back.limitNumbers)), false);
  assert.equal(limitsAreCustom(DEFAULT_YOUTUBE_LIMITS), false);
});

// ---- the reminder -----------------------------------------------------------------------------------------------------------

test('the reminder comes after 90 days, not before, and not for a date it cannot read', () => {
  assert.equal(LIMITS_STALE_DAYS, 90);
  assert.equal(staleLimitsText('2026-09-04', day('2026-12-03')), null, 'exactly 90 days is still fine');
  const text = staleLimitsText('2026-09-03', day('2026-12-03'));
  assert.match(text ?? '', /91 days ago/);
  assert.match(text ?? '', /^The YouTube limits were last checked/);
  assert.equal(staleLimitsText('', day('2026-12-03')), null);
  assert.equal(staleLimitsText('last spring', day('2026-12-03')), null);
  assert.match(staleLimitsText('2025-01-01', day('2026-12-03'), 'The limits of Instagram caption') ?? '', /^The limits of Instagram caption were last checked/);
});

test('step 6 shows the reminder as a warning of the extras check, and nothing when the limits are recent', () => {
  const lib: RunLibrary = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
  const run = { ...createRun('t', 'General', 'step-by-step', lib), extras: { youtube: emptyYoutube() } };
  const old = extrasIssues(run, { ...baseCtx, youtubeLimitsCheckedOn: '2026-01-01' }, day('2026-12-03'));
  assert.ok(old.some((issue) => issue.level === 'warning' && /last checked 336 days ago/.test(issue.text)), 'an old date warns');
  const fresh = extrasIssues(run, { ...baseCtx, youtubeLimitsCheckedOn: '2026-11-18' }, day('2026-12-03'));
  assert.ok(!fresh.some((issue) => /last checked/.test(issue.text)), 'a recent date does not');
  const none = extrasIssues(run, baseCtx, day('2026-12-03'));
  assert.ok(!none.some((issue) => /last checked/.test(issue.text)), 'no date, no reminder');
  assert.ok(old.filter((issue) => issue.level === 'error').length === fresh.filter((issue) => issue.level === 'error').length, 'the reminder is only a warning');
});

// ---- the check reads the numbers --------------------------------------------------------------------------------------------

test('with the default numbers, or none, the check gives the same answer', () => {
  const plain = checkProject(juno(), baseCtx);
  assert.deepEqual(checkProject(juno(), { ...baseCtx, youtubeLimits: DEFAULT_YOUTUBE_LIMITS }), plain);
  assert.deepEqual(checkProject(juno(), { ...baseCtx, youtubeLimits: limitsFrom({}) }), plain);
});

test('a lower title maximum makes the long titles errors, and a lower warning makes the next one a warning', () => {
  const got = withLimits({ titleMax: 50, titleWarn: 40 });
  assert.ok(mine(got.errors).some((line) => /title 1 is \d+ characters; YouTube allows 50$/.test(line)));
  assert.ok(mine(got.errors).some((line) => /title 2 is \d+ characters; YouTube allows 50$/.test(line)));
  assert.ok(mine(got.warnings).some((line) => /title 3 is \d+ characters; over 40 is usually cut off$/.test(line)));
  assert.ok(!mine(checkProject(juno(), baseCtx).errors).some((line) => /title \d is/.test(line)), 'with the defaults none of the three is over');
});

test('a lower description maximum is an error, in characters', () => {
  const got = withLimits({ descriptionMax: 300 });
  assert.ok(mine(got.errors).some((line) => /description is \d+ characters; YouTube allows 300$/.test(line)));
});

test('the description maximum is printed with its comma, as the generator prints 5,000', () => {
  const files = juno();
  files.youtube = files.youtube!.replace('Visuals in this video were made with AI.', `Visuals in this video were made with AI. ${'More words. '.repeat(30)}`);
  const got = checkProject(files, { ...baseCtx, youtubeLimits: { ...DEFAULT_YOUTUBE_LIMITS, descriptionMax: 1000 } });
  assert.ok(mine(got.errors).some((line) => /description is \d+ characters; YouTube allows 1,000$/.test(line)), mine(got.errors).join('\n'));
  assert.equal(commas(5000), '5,000');
  assert.equal(commas(100), '100');
});

test('more chapter lines than the film has, and a longer minimum chapter, are errors', () => {
  const more = withLimits({ chaptersMin: 8 });
  assert.ok(mine(more.errors).some((line) => /needs at least eight chapter lines \(MM:SS Title\); found 7$/.test(line)), mine(more.errors).join('\n'));
  const longer = withLimits({ chapterMinSeconds: 20 });
  assert.ok(mine(longer.errors).some((line) => /the chapter at 00:00 is shorter than 20 seconds$/.test(line)), mine(longer.errors).join('\n'));
  assert.ok(!mine(checkProject(juno(), baseCtx).errors).some((line) => /shorter than/.test(line)));
});

test('the tags maximum and the number of tags aimed for follow the numbers', () => {
  const got = withLimits({ tagsMax: 100, tagsAimMin: 12, tagsAimMax: 14 });
  assert.ok(mine(got.errors).some((line) => /tags use \d+ characters; YouTube allows 100$/.test(line)));
  assert.ok(mine(got.warnings).some((line) => /10 tags; twelve to fourteen is the aim$/.test(line)), mine(got.warnings).join('\n'));
});

test('the hashtag warning and the number YouTube ignores them at follow the numbers', () => {
  const warn = withLimits({ hashtagsWarnOver: 3 });
  assert.ok(mine(warn.warnings).some((line) => /4 hashtags; 3 at most is enough$/.test(line)), mine(warn.warnings).join('\n'));
  const ignored = withLimits({ hashtagsWarnOver: 2, hashtagsIgnoredOver: 3 });
  assert.ok(mine(ignored.errors).some((line) => /4 hashtags; over 3 and YouTube ignores all of them$/.test(line)));
});

test('the words of every message that has no changed number stay the generator\'s own', () => {
  const sentences = [...mine(checkProject(juno(), baseCtx).warnings), ...mine(withLimits({ titleMax: 50 }).errors)];
  assert.ok(sentences.every((line) => line.startsWith('Extras/YouTube_Metadata.md: ')));
  assert.ok(mine(withLimits({ hashtagsWarnOver: 3 }).warnings).length >= mine(checkProject(juno(), baseCtx).warnings).length);
});

// ---- from the Library into the context --------------------------------------------------------------------------------------

test('the context takes the numbers and the date from the Library\'s YouTube extra, and the run\'s context keeps them', () => {
  const lib = { niches: [{ id: 'General' }], structures: [], settings: { frameRules: DEFAULT_FRAME_RULES }, extras: [definition({ limitNumbers: { titleMax: 90 }, checkedOn: '2026-12-01' })] };
  const ctx = contextFromLibrary(lib);
  assert.equal(ctx.youtubeLimits?.titleMax, 90);
  assert.equal(ctx.youtubeLimits?.descriptionMax, 5000);
  assert.equal(ctx.youtubeLimitsCheckedOn, '2026-12-01');
  const forRun = contextForRun({ snapshots: null }, lib);
  assert.equal(forRun.youtubeLimits?.titleMax, 90, 'a run with no copy uses the Library');
  const withCopy = contextForRun({ snapshots: { niche: null, structure: null, frameRules: DEFAULT_FRAME_RULES } }, lib);
  assert.equal(withCopy.youtubeLimits?.titleMax, 90, 'a platform limit is used at once, it is not frozen with the run');
});

test('a Library with no extras gives the generator\'s numbers and an empty date', () => {
  const ctx = contextFromLibrary({ niches: [], structures: [], settings: { frameRules: DEFAULT_FRAME_RULES } });
  assert.deepEqual(ctx.youtubeLimits, DEFAULT_YOUTUBE_LIMITS);
  assert.equal(ctx.youtubeLimitsCheckedOn, '');
});

// ---- the words and the other places that name a number ----------------------------------------------------------------------

test('small numbers are words, as in the generator\'s messages, and big ones are digits', () => {
  assert.equal(numberWord(3), 'three');
  assert.equal(numberWord(10), 'ten');
  assert.equal(numberWord(15), 'fifteen');
  assert.equal(numberWord(20), 'twenty');
  assert.equal(numberWord(21), '21');
  assert.equal(numberWord(-1), '-1');
  assert.equal(numberWord(2.5), '2.5');
});

test('the chapter rule is a warning for a film with too few chapters, whatever number the Library asks for', () => {
  const lib: RunLibrary = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
  const run = createRun('t', 'General', 'step-by-step', lib);
  assert.equal(chapterRuleLevel(run, 'Extras/YouTube_Metadata.md: description needs at least five chapter lines (MM:SS Title); found 1', 5), 'warning');
  assert.equal(chapterRuleLevel(run, 'Extras/YouTube_Metadata.md: description needs at least 12 chapter lines (MM:SS Title); found 1', 12), 'warning');
  assert.equal(chapterRuleLevel(run, 'Extras/YouTube_Metadata.md: thumbnailText is empty', 5), 'error');
});

test('the model is told the Library\'s numbers, and may use the hashtags and tags they allow', () => {
  const lib: RunLibrary = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
  const run = createRun('t', 'General', 'step-by-step', lib);
  const limits = { ...DEFAULT_YOUTUBE_LIMITS, titleMax: 80, titleWarn: 60, hashtagsWarnOver: 7, tagsAimMin: 8, tagsAimMax: 12 };
  const prompt = buildYoutubePrompt(run, { niche: null, limits });
  assert.match(prompt, /60 characters or fewer, never over 80/);
  assert.match(prompt, /hashtags: three to seven/);
  assert.match(prompt, /tags: eight to twelve/);
  const plain = buildYoutubePrompt(run, { niche: null });
  assert.match(plain, /70 characters or fewer, never over 100/);
  assert.match(plain, /hashtags: three to five/);
  assert.match(plain, /tags: ten to fifteen/);
  const answer = { titles: ['a', 'b', 'c'], hashtags: ['#a', '#b', '#c', '#d', '#e', '#f', '#g'], tags: ['x'] };
  assert.equal(mergeAiYoutube(run, answer).youtube.hashtags.length, 5, 'the generator\'s five by default');
  assert.equal(mergeAiYoutube(run, answer, limits).youtube.hashtags.length, 7, 'seven when the Library allows seven');
});
