import test from 'node:test';
import assert from 'node:assert/strict';
import { approveBrief, briefToText, createRun, type RunLibrary } from './brief.ts';
import {
  approveBible, bibleIssues, bibleJsonSchema, bibleOf, bibleToText, buildBiblePrompt, codeFor, defaultBible, draftBibleSection, emptyBible, extrasOf, mergeAiSection, narratorCharacter,
  reopenBible, sourcesForBible, withBible,
} from './bible.ts';
import { CHARACTER_KEYS } from './bibleFields.ts';
import { checkProject, type CheckContext } from './checker/index.ts';
import { approveResearch, researchOf, researchToText, withResearch } from './research.ts';
import { DEFAULT_FRAME_RULES, type Bible, type Niche, type Run, type Structure } from './types.ts';

const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };
const niche: Niche = { ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Story_Arc', sections: { useWhen: [], must: ['Treat every deity with reverence.'], never: ['No mockery.'], research: [], bible: ['Deities use DV- codes.'], scriptAndShots: [], disclaimers: [], stopAndAsk: [], checklist: [] } };
const structure: Structure = { ...stamp, id: 'Story_Arc', name: 'Story arc', description: '', alsoSuggestedFor: [], beats: [
  { name: 'Hook', shareMin: 4, shareMax: 5, chapters: '1', card: 'none', mustDo: '' }, { name: 'Close', shareMin: 5, shareMax: 6, chapters: '1', card: 'end', mustDo: '' }] };
const lib: RunLibrary = { niches: [niche], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };
const ctx: CheckContext = { nicheIds: ['Sanatan'], structures: [{ id: 'Story_Arc', beats: structure.beats }], frameMinSeconds: 90 };

const character = (id: string, name: string, extra: Record<string, string> = {}) => {
  const fields = Object.fromEntries(CHARACTER_KEYS.map((k) => [k, ''])) as Record<string, string>;
  Object.assign(fields, { id, name, description: `${name} is a girl of about eight years old.`, prompt: `one girl alone on a plain background, ${name}`, backstory: 'Invented for this film.', characterGoals: 'goal', characterArc: 'arc',
    personalityNotes: 'kind', voiceNotes: 'Girl, bright and warm', speechStyle: 'bright, quick, friendly', gestureNotes: 'g', doDontRules: 'd', designNotes: 'n', consistencyLocks: 'brown braids; red ribbons', baseAge: '8', tags: 'hero, child' }, extra);
  return { id, fields };
};

/** A run whose brief, research and bible are complete, so that the generator's checker finds nothing wrong in the bible. */
const completeRun = (): Run => {
  let run = createRun('Why kites fly on Makar Sankranti', 'Sanatan', 'step-by-step', lib);
  Object.assign(run.brief, { promise: 'The viewer knows why', audience: 'Families', visualStyle: 'warm painted look', tone: 'warm, curious', lengthSeconds: '64', productionFormat: 'short', aspectRatio: '9:16', narratorVoice: 'woman' });
  run = approveBrief(run, lib);
  run = withResearch(run, {
    question: 'Why kites?', sources: [{ id: 'S1', url: 'https://www.theweek.in/webworld/features/society/makar-sankranti.html', title: 'Makar Sankranti article', type: 'journalism', why: 'magazine', tags: 'festival', checked: true },
      { id: 'S2', url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite reference page', type: 'reference', why: 'ref', tags: 'kite', checked: false }],
    facts: [{ id: 'F1', fact: 'The Sun enters Makara.', sources: ['S1'], confidence: 'medium', notes: '' }], disputed: [], doNotClaim: ['x'], terms: [],
    show: [{ what: 'Meera', kind: 'character', why: 'the child', facts: ['F1'] }, { what: 'Old City Rooftop', kind: 'environment', why: 'where it opens', facts: [] }, { what: 'The Kite', kind: 'prop', why: 'the heart', facts: [] }], openItems: [],
  });
  run = approveResearch(run);
  const bible: Bible = defaultBible(run);
  Object.assign(bible.basics, { title: 'Why kites fly on Makar Sankranti', logline: 'A child asks why the sky fills with kites and learns the festival.', selectedStyle: 'warm painted look, 9:16, saffron and indigo, soft light' });
  Object.assign(bible.universe, { universeName: 'The festival day', genre: 'Gentle documentary', tone: 'warm, curious', era: 'Present day, an old Indian city', coreConflict: 'A child wants to know why.', magicSystem: 'No magic.', technologyLevel: 'Everyday', rules: 'The festival falls in mid-January.', history: 'Kite flying is a long custom.', lookNotes: 'Saffron and indigo with soft golden light.' });
  Object.assign(bible.dna, { directorMode: 'documentary', emotionalVector: 'tender', pacingMode: 'measured', characterEnergy: 'playful', cameraBehavior: 'gliding', editRhythm: 'motivated', lightingIntent: 'golden', notes: 'Keep it gentle.' });
  bible.glossary = [{ term: 'Makara', meaning: 'Capricorn' }];
  bible.places = [{ id: 'ENV-ROOFTOP-DAWN', name: 'Old City Rooftop', description: 'Flat rooftops at first light.', prompt: 'flat old-city rooftops at dawn, pale saffron sky, empty', timeOfDay: 'sunrise' }];
  bible.characters.push(character('CH-MEERA', 'Meera'));
  bible.props = [{ id: 'PROP-KITE', type: 'prop', name: 'The Kite', description: 'A diamond kite.', prompt: 'a diamond-shaped paper kite, red top half, saffron bottom half, thin string', propStatePrompt: '', brandingColorNotes: '', brandingApplicationPrompt: '' }];
  return withBible(run, bible);
};

test('the bible text has the generator\'s sections, fenced character blocks, tables, the registry and the chapter plan', () => {
  const run = completeRun();
  const text = bibleToText(bibleOf(run), extrasOf(run));
  for (const heading of ['## 3. Project basics', '## 4. Universe', '## 5. Map & Factions', '## 6. Places / Environments', '## 7. Characters', '## 8. Props & Products', '## 9. Project-wide look', '## 10. Director / Creative DNA', '## 13. Chapters / Batches', '## 14. Research sources', '## 15. Marketing / extra deliverables', '## Reference ID registry']) assert.ok(text.includes(heading), heading);
  assert.match(text, /^# Production Bible — Why kites fly on Makar Sankranti\n/);
  assert.match(text, /```\nid: CH-NARRATOR\nname: Narrator\n/);
  assert.match(text, /\nvoiceNotes: Woman, warm adult voice, unhurried\.\n/);
  assert.match(text, /\| ENV-ROOFTOP-DAWN \| Old City Rooftop \| Flat rooftops at first light\. \| flat old-city rooftops at dawn, pale saffron sky, empty \| sunrise \|/);
  assert.match(text, /\| PROP-KITE \| prop \| The Kite \|/);
  assert.match(text, /\| Chapter 1: Hook \| \| WHY_001_0010 \|/);
  assert.match(text, /\| ENV-ROOFTOP-DAWN \| environment \| Old City Rooftop \| \|/);
  assert.match(text, /- \[ \] Every `environment`/);
  assert.equal(sourcesForBible(run.research!).length, 1, 'only a source you opened goes into section 14');
  assert.match(text, /\| https:\/\/www\.theweek\.in\/webworld\/features\/society\/makar-sankranti\.html \| Makar Sankranti article \| festival \|/);
  assert.doesNotMatch(text, /en\.wikipedia\.org\/wiki\/Kite/);
});

test('the generator\'s checker finds no error in a complete bible; the screen shows no error either', () => {
  const run = completeRun();
  const issues = bibleIssues(run, ctx);
  assert.deepEqual(issues.filter((i) => i.level === 'error'), []);
  const direct = checkProject({ bible: bibleToText(bibleOf(run), extrasOf(run)), brief: briefToText(run.brief, run.defaulted), research: researchToText(researchOf(run), run.name) }, ctx);
  assert.deepEqual(direct.errors.filter((e) => e.startsWith('3_Production_Bible.md')), []);
  const noResearch = checkProject({ bible: bibleToText(bibleOf(run), extrasOf(run)), brief: '' }, ctx);
  assert.ok(noResearch.errors.some((e) => /is not a source in 2_Research\.md/.test(e)), 'a bible source that is not in the research is an error');
});

test('the screen reports what the checker reports: an empty DNA value, a duplicate name, a bad prop prompt', () => {
  const run = completeRun();
  const bible = JSON.parse(JSON.stringify(bibleOf(run))) as Bible;
  bible.dna.directorMode = '';
  bible.dna.pacingMode = 'sloooow';
  bible.props[0].name = 'Meera';
  bible.props[0].prompt = 'a kite held by people in a village, no tail';
  const issues = bibleIssues(withBible(run, bible), ctx).map((i) => `${i.level}: ${i.text}`);
  assert.ok(issues.includes("error: 3_Production_Bible.md §10: 'directorMode' is empty"));
  assert.ok(issues.includes("error: 3_Production_Bible.md §10: pacingMode 'sloooow' is not an allowed value"));
  assert.ok(issues.some((i) => /the name 'Meera' is used by 2 references/.test(i)));
  assert.ok(issues.some((i) => /warning: .*the prompt of PROP-KITE has a word about people, a place, a 'no ...' rule/.test(i)));
});

test('the narrator must be there, say the brief\'s voice word first, and say it in the description too', () => {
  const run = completeRun();
  const without = JSON.parse(JSON.stringify(bibleOf(run))) as Bible;
  without.characters = without.characters.filter((c) => c.id !== 'CH-NARRATOR');
  assert.ok(bibleIssues(withBible(run, without), ctx).some((i) => i.level === 'error' && /needs the character CH-NARRATOR/.test(i.text)));
  const wrong = JSON.parse(JSON.stringify(bibleOf(run))) as Bible;
  const narrator = wrong.characters.find((c) => c.id === 'CH-NARRATOR')!;
  narrator.fields.voiceNotes = 'Man, deep';
  narrator.fields.description = 'An unseen narrator.';
  const issues = bibleIssues(withBible(run, wrong), ctx).filter((i) => i.level === 'error').map((i) => i.text);
  assert.ok(issues.some((t) => /must start with "Woman"/.test(t)));
  assert.ok(issues.some((t) => /description must say "woman" too/.test(t)));
  const narrationFree = createRun('x', 'Sanatan', 'step-by-step', lib);
  narrationFree.brief.narratorSetup = 'characters only';
  assert.equal(defaultBible(narrationFree).characters.length, 0, 'no narrator when only characters speak');
  assert.equal(narratorCharacter({ narratorVoice: 'boy', narrationLanguage: 'Hindi in Devanagari' }).fields.voiceNotes, 'Boy, warm adult voice, unhurried.');
});

test('everything the research says to show is checked for, by name', () => {
  const run = completeRun();
  const bible = JSON.parse(JSON.stringify(bibleOf(run))) as Bible;
  bible.characters = bible.characters.filter((c) => c.id === 'CH-NARRATOR');
  bible.props = [];
  const warnings = bibleIssues(withBible(run, bible), ctx).filter((i) => i.level === 'warning').map((i) => i.text);
  assert.ok(warnings.includes('The research says to show "Meera" (character), but the bible has no character with that name.'));
  assert.ok(warnings.includes('The research says to show "The Kite" (prop), but the bible has no prop with that name.'));
  assert.ok(!warnings.some((t) => t.includes('Old City Rooftop')));
});

test('reference codes come from names, are upper case, and stay unique', () => {
  assert.equal(codeFor('CH', 'Juno', []), 'CH-JUNO');
  assert.equal(codeFor('ENV', 'Clock Tower Bell Room — Day', []), 'ENV-CLOCK-TOWER-BELL-ROOM-DAY');
  assert.equal(codeFor('CH', 'Juno', ['CH-JUNO']), 'CH-JUNO-2');
  assert.equal(codeFor('PROP', "Juno's Handbell", []), 'PROP-JUNO-S-HANDBELL');
  assert.equal(codeFor('DV', 'बेल', []), 'DV-ITEM');
  assert.equal(codeFor('PROP', "Kites from Bhanu Shah's collection", []), 'PROP-KITES-FROM-BHANU-SHAH-S');
  assert.ok(codeFor('PROP', 'x'.repeat(80), []).length <= 35);
});

test('the prompts carry the brief, the niche bible rules, the research and the allowed values', () => {
  const run = completeRun();
  const context = { niche, structure };
  const world = buildBiblePrompt('world', run, context);
  assert.match(world, /Deities use DV- codes/);
  assert.match(world, /Why kites fly on Makar Sankranti/);
  assert.match(world, /F1: The Sun enters Makara/);
  assert.match(world, /directorMode: intimate \| prestige \| kinetic/);
  assert.match(world, /never "family" or "kids"/);
  assert.match(buildBiblePrompt('places', run, context), /EMPTY place/);
  const characters = buildBiblePrompt('characters', run, context);
  assert.match(characters, /CH-NARRATOR is added by the app \(a woman voice\)/);
  assert.match(characters, /exactly one of Man, Woman, Boy or Girl/);
  assert.match(buildBiblePrompt('props', run, context), /OBJECT ONLY/);
  assert.deepEqual((bibleJsonSchema('places') as any).required, ['places']);
  assert.ok((bibleJsonSchema('characters') as any).properties.characters.items.properties.speaks);
});

test('the world answer is read strictly: DNA values must be allowed, the rest fills in', () => {
  const run = completeRun();
  const answer = { title: 'Kites and the Sun', logline: 'A line.', moodboard: { 'Color Palette': 'saffron, indigo', Nonsense: 'x' }, universe: { universeName: 'Festival day', genre: 'Gentle', bogus: 'x' },
    glossary: [{ term: 'Makara', meaning: 'Capricorn' }, { term: '', meaning: 'x' }], mapNote: 'N/A — one town.', dna: { directorMode: 'Comic', pacingMode: 'sloooow', notes: 'Keep it gentle.' } };
  const { bible, ignored } = mergeAiSection(bibleOf(run), 'world', answer, run.brief);
  assert.equal(bible.basics.title, 'Kites and the Sun');
  assert.equal(bible.moodboard['Color Palette'], 'saffron, indigo');
  assert.equal(bible.universe.universeName, 'Festival day');
  assert.equal('bogus' in bible.universe, false);
  assert.deepEqual(bible.glossary, [{ term: 'Makara', meaning: 'Capricorn' }]);
  assert.equal(bible.dna.directorMode, 'comic');
  assert.equal(bible.dna.pacingMode, 'measured', 'an invalid value leaves what was there');
  assert.ok(ignored.some((line) => /pacingMode: "sloooow" is not allowed/.test(line)));
  assert.equal(bible.characters.length, 2, 'the world answer never touches the characters');
});

test('places, characters and props get their codes from the app; duplicates, the narrator and bad kinds are handled', () => {
  const run = completeRun();
  const places = mergeAiSection(bibleOf(run), 'places', { places: [
    { name: 'Town Square', description: 'A square.', prompt: 'an empty square', timeOfDay: 'DAY' }, { name: 'Town Square', description: 'again', prompt: 'again', timeOfDay: 'day' },
    { name: 'Hill', description: 'A hill.', prompt: 'a hill', timeOfDay: 'teatime' }, { name: 'No prompt', description: 'x' }] }, run.brief);
  assert.deepEqual(places.bible.places.map((p) => [p.id, p.timeOfDay]), [['ENV-TOWN-SQUARE', 'day'], ['ENV-HILL', 'auto']]);
  assert.ok(places.ignored.some((l) => /another reference already has this name/.test(l)));
  assert.ok(places.ignored.some((l) => /needs a description and a prompt/.test(l)));

  const chars = mergeAiSection(bibleOf(run), 'characters', { characters: [
    { name: 'Narrator', kind: 'person', description: 'x', prompt: 'y' },
    { name: 'Surya', kind: 'Deity', description: 'The Sun god.', prompt: 'one deity alone', voiceNotes: 'Man, deep', baseAge: 'about 40 years', tags: 'Sun God, Deity', speechStyle: 'slow, formal' },
    { name: 'Meera', kind: 'person', description: 'A child.', prompt: 'one child alone' }] }, run.brief);
  assert.deepEqual(chars.bible.characters.map((c) => c.id), ['CH-NARRATOR', 'DV-SURYA', 'CH-MEERA']);
  const surya = chars.bible.characters[1].fields;
  assert.equal(surya.baseAge, '40');
  assert.equal(surya.tags, 'sun-god, deity');
  assert.equal(surya.elevenLabsVoiceId, '');
  assert.equal(chars.bible.characters[0].fields.voiceNotes, 'Woman, warm adult voice, unhurried.', 'the narrator block is kept as it was');
  assert.ok(chars.ignored.includes('the narrator is added by the app'));

  const props = mergeAiSection(bibleOf(run), 'props', { props: [{ name: 'Great Bell', type: 'Product', description: 'd', prompt: 'p', propStatePrompt: 'silent: still' }, { name: 'Meera', description: 'd', prompt: 'p' }] }, run.brief);
  assert.deepEqual(props.bible.props.map((p) => [p.id, p.type]), [['PROP-GREAT-BELL', 'product']]);
  assert.ok(props.ignored.some((l) => /another reference already has this name/.test(l)), 'a name used by a character cannot be a prop');
});

test('one round trip drafts a section; an answer with nothing usable never wipes what is there', async () => {
  const run = completeRun();
  const ask = async () => JSON.stringify({ places: [{ name: 'Town Square', description: 'A square.', prompt: 'an empty square', timeOfDay: 'day' }] });
  const result = await draftBibleSection(ask, 'places', run, { niche, structure });
  assert.deepEqual(result.bible.places.map((p) => p.id), ['ENV-TOWN-SQUARE']);
  await assert.rejects(() => draftBibleSection(async () => 'nope', 'places', run, { niche, structure }), /did not return JSON/);
  await assert.rejects(() => draftBibleSection(async () => JSON.stringify({ places: [{ name: 'x' }] }), 'places', run, { niche, structure }), /nothing usable/);
  await assert.rejects(() => draftBibleSection(async () => JSON.stringify({ title: '', dna: {} }), 'world', run, { niche, structure }), /changed nothing/);
  assert.equal(bibleOf(run).places.length, 1, 'the run is untouched');
});

test('the bible is approved only after the brief and the research, and reopening keeps the text', () => {
  const run = completeRun();
  const fresh = createRun('x', 'Sanatan', 'step-by-step', lib);
  assert.throws(() => approveBible(fresh), /Approve the brief and the research first/);
  const approved = approveBible(run);
  assert.deepEqual(approved.approved, [1, 2, 3]);
  assert.equal(approved.step, 3);
  assert.deepEqual(reopenBible(approved).approved, [1, 2]);
  assert.equal(bibleOf(reopenBible(approved)).places.length, 1);
  assert.equal(emptyBible().characters.length, 0);
  assert.equal(defaultBible(fresh).characters[0].id, 'CH-NARRATOR', 'a run with no bible reads as the default one, with its narrator');
});

test('a film long enough for a frame can still approve its bible before the script exists; the chapter table is filled from the script once it has scenes', () => {
  let run = completeRun();
  run = { ...run, brief: { ...run.brief, lengthSeconds: '128' } };
  assert.ok(run.snapshots.structure && run.snapshots.structure.beats.length === 2);
  const issues = bibleIssues(run, ctx);
  assert.deepEqual(issues.filter((i) => i.level === 'error'), [], 'no chapter-range error while the script has no scenes');
  const planned = bibleToText(bibleOf(run), extrasOf(run));
  assert.match(planned, /\| Chapter 1: Hook \| \| WHY_001_0010 \|/);
  assert.match(planned, /\| Chapter 2: Close \| \| WHY_001_0020 \|/);

  const script = { chapters: [{ title: 'A Quiet Question', beat: 'Hook', summary: '', preview: '' }, { title: 'Good Morning', beat: 'Close', summary: '', preview: '' }], titlePreview: '', growingChapters: 0, approved: false,
    scenes: [0, 0, 1].map((chapter) => ({ chapter, slugline: 'EXT. A - DAY', action: '', environment: 'ENV-ROOFTOP-DAWN', characters: [], facts: [], shots: 1, lines: [] })) };
  const withScript = { ...run, script };
  const filled = bibleToText(bibleOf(withScript), extrasOf(withScript));
  assert.match(filled, /\| Chapter 1: A Quiet Question \| 1–2 \| WHY_001_0010 \|/);
  assert.match(filled, /\| Chapter 2: Good Morning \| 3–3 \| WHY_001_0020 \|/);
  assert.deepEqual(bibleIssues(withScript, ctx).filter((i) => i.level === 'error'), [], 'with ranges the generator\'s own chapter check passes');
  const bad = { ...withScript, script: { ...script, scenes: script.scenes.map((s) => ({ ...s, chapter: 0 })) } };
  assert.ok(bibleIssues(bad, ctx).some((i) => /§13: structure 'Story_Arc' has 2 beats, so it needs 2 chapters; found 1/.test(i.text)), 'a chapter with no scene is reported once there is a script');
});
