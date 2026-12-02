// APP-239 in the app's own generator (the wizard): the brief's optional film look line, the optional block "9a. Film look (optional)" of the
// bible text, the AI answer that fills it, and the optional filmLookOverride of a shot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { briefToText, createRun, parseBriefText, type RunLibrary } from './brief.ts';
import { buildBiblePrompt, bibleJsonSchema, bibleToText, defaultBible, extrasOf, mergeAiSection } from './bible.ts';
import { checkProject, type CheckContext } from './checker/index.ts';
import { emptyDraft, shotsToText } from './shots.ts';
import { parseProjectPackage } from '../services/projectPackage.ts';
import { DEFAULT_FRAME_RULES, type Run } from './types.ts';

const lib: RunLibrary = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
const ctx: CheckContext = { nicheIds: [], structures: [], frameMinSeconds: 90 };
const runWith = (filmLook: string): Run => {
  const run = createRun('Why kites fly on Makar Sankranti', 'General', 'step-by-step', lib);
  run.brief.filmLook = filmLook;
  return run;
};
const filmWarnings = (text: string) => checkProject({ bible: text }, ctx).warnings.filter((warning) => /§9a|film/i.test(warning));

test('the brief has an optional film look line after the look, empty by default, and it survives the file text', () => {
  const run = createRun('Why kites fly', 'General', 'step-by-step', lib);
  assert.equal(run.brief.filmLook, '');
  const lines = briefToText(run.brief).split('\n');
  assert.ok(lines.indexOf('filmLook:') > lines.findIndex((line) => line.startsWith('visualStyle:')) && lines.indexOf('filmLook:') < lines.findIndex((line) => line.startsWith('tone:')));
  run.brief.filmLook = 'warm Amber, a little mist';
  assert.equal(parseBriefText(briefToText(run.brief)).brief.filmLook, 'warm Amber, a little mist');
});

test('a new bible starts the film look from a brief that names one complete look, and from nothing else', () => {
  assert.equal(defaultBible(runWith('amber')).look.filmLook, 'Amber');
  assert.equal(defaultBible(runWith('Neutral clean')).look.filmLook, 'Neutral Clean');
  for (const wish of ['', 'none', 'warm Amber with a little mist', 'Mist', 'Sunset Dream']) assert.equal(defaultBible(runWith(wish)).look.filmLook, '', wish || '(empty)');
});

test('the bible text has no 9a block unless a film look key is filled, and then the block follows section 9 before section 10', () => {
  const plain = bibleToText(defaultBible(runWith('')), extrasOf(runWith('')));
  assert.ok(!plain.includes('9a.'));
  assert.ok(!plain.includes('filmLook'));
  const run = runWith('amber');
  const bible = defaultBible(run);
  Object.assign(bible.look, { filmLookLayers: 'Mist; Light Leak', filmLookIntensity: '60', filmLookLocked: 'no' });
  const text = bibleToText(bible, extrasOf(run));
  const at = (needle: string) => text.indexOf(needle);
  assert.ok(at('## 9. Project-wide look') < at('### 9a. Film look (optional)') && at('### 9a. Film look (optional)') < at('## 10. Director'));
  assert.match(text, /### 9a\. Film look \(optional\)\n\n```\nfilmLook: Amber\nfilmLookSecondary:\nfilmLookSecondaryShare:\nfilmLookLayers: Mist; Light Leak\nfilmLookIntensity: 60\nfilmLookLocked: no\nfilmLookSceneAdapt:\n```/);
  assert.deepEqual(filmWarnings(text), [], 'the checker finds nothing wrong with what the wizard wrote');
  const pkg = parseProjectPackage([{ name: '3_Production_Bible.md', text }]);
  const look = pkg.story.filmLook as Record<string, unknown>;
  assert.equal(look.primaryId, 'amber');
  assert.equal(look.intensity, 60);
  assert.equal((look.layerIds as string[]).length, 2);
  assert.deepEqual(pkg.warnings.filter((warning) => /film/i.test(warning)), []);
});

test('a film look the user typed wrongly is written as typed and the checker and the importer say the same thing about it', () => {
  const run = runWith('');
  const bible = defaultBible(run);
  bible.look.filmLook = 'Sunset Dream';
  const text = bibleToText(bible, extrasOf(run));
  assert.match(text, /filmLook: Sunset Dream/);
  assert.deepEqual(filmWarnings(text), ['3_Production_Bible.md §9a: filmLook "Sunset Dream" is not a complete film look, so it was left out.']);
  assert.ok(parseProjectPackage([{ name: '3_Production_Bible.md', text }]).warnings.includes('Project look: filmLook "Sunset Dream" is not a complete film look, so it was left out.'));
});

test('the world and direction prompt asks for the film look only when the brief names one, and lists only the app\'s names', () => {
  const context = { niche: null, structure: null };
  const without = buildBiblePrompt('world', runWith(''), context);
  assert.ok(!/filmLook/.test(without));
  const none = buildBiblePrompt('world', runWith('none'), context);
  assert.ok(!/filmLook/.test(none));
  const asked = buildBiblePrompt('world', runWith('warm Amber with a little mist'), context);
  assert.match(asked, /warm Amber with a little mist/);
  assert.match(asked, /complete looks: .*Amber.*Noir/);
  assert.match(asked, /layers: .*Mist.*Light Leak/);
  assert.ok(!/Sunset Dream/.test(asked));
  assert.ok(JSON.stringify(bibleJsonSchema('world')).includes('filmLookSecondaryShare'));
});

const answer = (film: Record<string, string>) => ({ title: 'Kites', logline: 'A child learns why.', universe: { universeName: 'The festival day' }, dna: {}, filmLook: film });

test('a valid film look answer fills the keys; a name the app does not know leaves the whole answer out and says why', () => {
  const run = runWith('warm Amber with mist');
  const good = mergeAiSection(defaultBible(run), 'world', answer({ filmLook: 'Amber', filmLookLayers: 'Mist', filmLookIntensity: '60', filmLookSecondary: '', filmLookSecondaryShare: '', filmLookLocked: 'no', filmLookSceneAdapt: 'no' }), run.brief);
  assert.equal(good.bible.look.filmLook, 'Amber');
  assert.equal(good.bible.look.filmLookLayers, 'Mist');
  assert.equal(good.bible.look.filmLookIntensity, '60');
  assert.deepEqual(good.ignored.filter((note) => /film/i.test(note)), []);
  const bad = mergeAiSection(defaultBible(run), 'world', answer({ filmLook: 'Amber', filmLookLayers: 'Mist; Moody Blues' }), run.brief);
  assert.equal(bad.bible.look.filmLookLayers, '', 'nothing of a partly wrong answer is written');
  assert.ok(bad.ignored.some((note) => /^film look: .*filmLookLayers "Moody Blues"/.test(note)), bad.ignored.join(' | '));
  const silent = mergeAiSection(defaultBible(runWith('')), 'world', answer({}), runWith('').brief);
  assert.equal(silent.bible.look.filmLook, '');
});

test('a shot writes filmLookOverride only when it has one, never on a card, and the checker accepts the forms it knows', () => {
  const plain = shotsToText(writtenRun());
  assert.ok(!plain.includes('filmLookOverride'));
  const run = writtenRun();
  run.shots!.drafts['0.1'] = { ...emptyDraft(), ...(run.shots!.drafts['0.1'] ?? {}), filmLookOverride: 'off | flashback' };
  const text = shotsToText(run);
  assert.equal(text.split('filmLookOverride: off | flashback').length - 1, 1);
  assert.ok(text.indexOf('cameraMovementPreset') < text.indexOf('filmLookOverride') && text.indexOf('filmLookOverride') < text.indexOf('voiceoverText'));
  const checked = checkProject({ shots: text }, ctx);
  assert.ok(!checked.warnings.some((warning) => /unknown field 'filmLookOverride'|filmLookOverride "/.test(warning)));
  run.shots!.drafts['0.1'].filmLookOverride = 'maybe';
  assert.ok(checkProject({ shots: shotsToText(run) }, ctx).warnings.some((warning) => /filmLookOverride "maybe" was not understood/.test(warning)));
});

// A run with a script of one scene and one written shot (the key of the first narrated shot is 0.1).
function writtenRun(): Run {
  const run = createRun('Why kites fly', 'General', 'step-by-step', lib);
  run.script = {
    chapters: [{ title: 'The wind', beat: '', summary: 'The wind lifts a kite.', preview: '' }], titlePreview: '', growingChapters: 0, approved: true,
    scenes: [{ chapter: 0, slugline: 'EXT. ROOFTOP - DAWN', action: 'A child lifts a kite.', environment: 'ENV-ROOFTOP', characters: [], facts: [], shots: 1, lines: [{ speaker: 'CH-NARRATOR', text: 'The wind comes first.' }] }],
  };
  run.shots = { drafts: { '0.1': { ...emptyDraft(), prompt: 'wide rooftop at dawn, a child lifts a kite', action: 'A child lifts a kite.' } }, cardDrawn: 'video', thumbnailShot: 0 };
  return run;
}
