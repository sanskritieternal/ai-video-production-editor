import test from 'node:test';
import assert from 'node:assert/strict';
import { approveBrief, briefToText, createRun, defaultBrief, reopenBrief, type RunLibrary } from './brief.ts';
import { checkProject } from './checker/index.ts';
import {
  approveResearch, buildResearchPrompt, draftResearchWithAi, emptyResearch, isRealLookingUrl, mergeAiResearch, nextId, reopenResearch, researchIssues, researchJsonSchema, researchOf,
  researchToText, targetFactCount, withResearch,
} from './research.ts';
import { DEFAULT_FRAME_RULES, type Niche, type Research } from './types.ts';

const niche: Niche = {
  id: 'Sanatan', name: 'Sanatan', origin: 'import', edited: false, createdAt: '', updatedAt: '', defaultStructureId: 'Story_Arc',
  sections: { useWhen: [], must: ['Treat every deity with reverence.'], never: ['No mockery.'], research: ['Source order: the primary text first.'], bible: [], scriptAndShots: [], disclaimers: [], stopAndAsk: [], checklist: [] },
};
const library = (): RunLibrary => ({ niches: [niche], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES });

const good = (): Research => ({
  question: 'Why is Makar Sankranti celebrated, and why do kites fill the sky?',
  sources: [
    { id: 'S1', url: 'https://www.theweek.in/webworld/features/society/makar-sankranti.html', title: 'Makar Sankranti', type: 'journalism', why: 'reputable magazine', tags: 'festival', checked: true },
    { id: 'S2', url: 'https://anantamias.com/?p=17722', title: 'Makar Sankranti 2026', type: 'reference', why: 'dates and customs', tags: 'date', checked: true },
  ],
  facts: [
    { id: 'F1', fact: 'The festival marks the Sun entering Makara.', sources: ['S1', 'S2'], confidence: 'high', notes: '' },
    { id: 'F2', fact: 'It falls around the 14th of January.', sources: ['S2'], confidence: 'medium', notes: 'Say around.' },
  ],
  disputed: [], doNotClaim: ['When kite flying began.'], terms: [{ term: 'Makara', meaning: 'Capricorn', note: 'mah-KAR-ah', source: 'S1' }],
  show: [{ what: 'Meera', kind: 'character', why: 'the child with the kite', facts: ['F2'] }], openItems: [],
});

test('the research text has the tables the checker reads, and the checker finds nothing wrong in it', () => {
  const text = researchToText(good(), 'Makar Sankranti');
  assert.match(text, /^# Research — Makar Sankranti\n\n## Question\n/);
  assert.match(text, /\| S1 \| https:\/\/www\.theweek\.in\/webworld\/features\/society\/makar-sankranti\.html \| Makar Sankranti \| journalism \|/);
  assert.match(text, /\| F1 \| The festival marks the Sun entering Makara\. \| S1, S2 \| high \|/);
  assert.match(text, /## Do not claim\n- When kite flying began\./);
  const { brief } = defaultBrief('Why kites fly', niche);
  const result = checkProject({ brief: briefToText(brief, []), research: text }, { nicheIds: ['Sanatan'], structures: [], frameMinSeconds: 90 });
  assert.deepEqual(result.errors.filter((line) => line.startsWith('2_Research.md')), []);
  assert.deepEqual(result.warnings.filter((line) => line.startsWith('2_Research.md')), []);
  const broken = good();
  broken.facts[0].sources = [];
  const checked = checkProject({ brief: briefToText(brief, []), research: researchToText(broken, 'x') }, { nicheIds: [], structures: [], frameMinSeconds: 90 });
  assert.ok(checked.errors.includes('2_Research.md: fact F1 cites no source'));
});

test("a story's own canon gets the S0 row and C ids, and the checker accepts it", () => {
  const research = good();
  research.facts.push({ id: 'C1', fact: 'Pennywhistle\'s bell rings at seven.', sources: ['S0'], confidence: 'canon', notes: 'Invented.' });
  const text = researchToText(research, 'Juno');
  assert.match(text, /\| S0 \| \| Invented for this story \| original \| — \| canon \|/);
  assert.match(text, /\| C1 \| Pennywhistle's bell rings at seven\. \| S0 \| canon \| Invented\. \|/);
  const result = checkProject({ brief: briefToText(defaultBrief('x', null).brief, []), research: text }, { nicheIds: [], structures: [], frameMinSeconds: 90 });
  assert.deepEqual(result.errors.filter((line) => line.startsWith('2_Research.md')), []);
});

test('pipes and line breaks in a cell cannot break a table row', () => {
  const research = good();
  research.facts[0].fact = 'A | B\nC';
  assert.match(researchToText(research, 't'), /\| F1 \| A \/ B C \| S1, S2/);
});

test('the screen blocks an unopened source that a fact rests on, and says which fact', () => {
  const { brief } = defaultBrief('x', niche);
  const research = good();
  research.sources[1].checked = false;
  const issues = researchIssues(research, brief);
  const blocking = issues.filter((issue) => issue.level === 'error').map((issue) => issue.text);
  assert.deepEqual(blocking, ['Open S2 and tick "I opened it": F1, F2 rest on it.']);
  assert.equal(researchIssues(good(), brief).filter((issue) => issue.level === 'error').length, 0);
  research.facts = research.facts.map((f) => ({ ...f, sources: ['S1'] }));
  assert.ok(researchIssues(research, brief).some((issue) => issue.level === 'warning' && /S2 is not used by any fact and is not checked/.test(issue.text)));
});

test('the research checks: question, sources, facts, ids, links and confidence', () => {
  const { brief } = defaultBrief('x', niche);
  const text = (r: Research) => researchIssues(r, brief).map((issue) => `${issue.level}: ${issue.text}`);
  assert.ok(text(emptyResearch()).includes('error: Write the research question.'));
  assert.ok(text(emptyResearch()).some((line) => line.includes('no verified fact')));
  const r = good();
  r.sources[0].url = 'ftp://nowhere';
  r.facts[1].sources = ['S9'];
  r.facts[0].sources = ['S1'];
  r.sources.push({ id: 'S3', url: '', title: 'A book', type: 'primary', why: '', tags: '', checked: false });
  const lines = text(r);
  assert.ok(lines.some((line) => /S1: "ftp:\/\/nowhere" is not a real web address/.test(line)));
  assert.ok(lines.includes('error: F2 cites S9, which is not in the sources.'));
  assert.ok(lines.some((line) => /rated high but rests on one source that is not primary/.test(line)));
  assert.ok(lines.includes('warning: S3 has no link. Find one, or remove the source (the bible only accepts sources with a link).'));
  const canonOnly = emptyResearch();
  canonOnly.question = 'q';
  canonOnly.facts.push({ id: 'C1', fact: 'x', sources: ['S0'], confidence: 'canon', notes: '' });
  assert.ok(text(canonOnly).some((line) => line.includes('no verified fact')), 'canon alone is not research');
  const few = good();
  assert.ok(researchIssues(few, defaultBrief('x', niche).brief).some((i) => /facts for about 75 shots/.test(i.text)));
});

test('a link must look real', () => {
  assert.equal(isRealLookingUrl('https://en.wikipedia.org/wiki/Bell'), true);
  for (const bad of ['', 'wikipedia', 'https://localhost/x', 'https://example.com/a', 'http://a b.com', 'javascript:alert(1)']) assert.equal(isRealLookingUrl(bad), false, bad);
});

test('the prompt asks for real links only, carries the niche research rules and asks for about one fact for every two shots', () => {
  const { brief } = defaultBrief('Why kites fly', niche);
  Object.assign(brief, { promise: 'The viewer knows why', lengthSeconds: '64', mustAvoid: 'health claims' });
  const prompt = buildResearchPrompt(brief, niche);
  assert.match(prompt, /Never invent or guess a web address/);
  assert.match(prompt, /Source order: the primary text first/);
  assert.match(prompt, /Treat every deity with reverence/);
  assert.match(prompt, /Must avoid: health claims/);
  assert.match(prompt, /about 4 facts/);
  assert.equal(targetFactCount({ lengthSeconds: '600', secondsPerShot: '8' }), 38);
  assert.equal(targetFactCount({ lengthSeconds: '6000', secondsPerShot: '8' }), 40);
  assert.match(buildResearchPrompt(brief, null), /Niche: General/);
  const schema = researchJsonSchema() as any;
  assert.deepEqual(schema.required, ['question', 'sources', 'facts']);
  assert.equal(schema.properties.facts.items.properties.canon.type, 'BOOLEAN');
});

test('the answer is read strictly: ids are given by the app, sources start unchecked, bad links and unsupported facts are left out', () => {
  const answer = {
    question: ' Why kites? ',
    sources: [
      { url: 'https://en.wikipedia.org/wiki/Makar_Sankranti', title: 'Makar Sankranti', type: 'REFERENCE', why: 'general reference', tags: 'Festival' },
      { url: 'https://example.com/made-up', title: 'A made-up page', type: 'blog', why: '' },
      { url: 'https://a.in/x', title: '' },
    ],
    facts: [
      { fact: 'The Sun enters Makara.', sourceNumbers: [1, 9], confidence: 'HIGH', canon: false },
      { fact: 'Nobody knows when kite flying began.', sourceNumbers: [2], confidence: 'certain', canon: false },
      { fact: 'A claim with no valid source.', sourceNumbers: [7], confidence: 'high', canon: false },
      { fact: 'The bell rings at seven.', sourceNumbers: [], confidence: 'high', canon: true, notes: '' },
      { fact: '', sourceNumbers: [1], confidence: 'high', canon: false },
    ],
    doNotClaim: ['A health claim', ''],
    terms: [{ term: 'Makara', meaning: 'Capricorn', note: 'mah-KAR-ah', sourceNumber: 1 }, { term: '', meaning: 'x' }],
    show: [{ what: 'Meera', kind: 'Character', why: 'the child', factNumbers: [1, 4, 99] }, { what: 'A thing', kind: 'idea', why: 'x', factNumbers: [] }],
    openItems: ['Check S1'],
  };
  const { research, ignored } = mergeAiResearch(answer);
  assert.equal(research.question, 'Why kites?');
  assert.deepEqual(research.sources.map((s) => [s.id, s.url, s.type, s.checked]), [['S1', 'https://en.wikipedia.org/wiki/Makar_Sankranti', 'reference', false], ['S2', '', 'reference', false]]);
  assert.equal(research.sources[0].tags, 'festival');
  assert.deepEqual(research.facts.map((f) => [f.id, f.sources.join(','), f.confidence]), [['F1', 'S1', 'high'], ['F2', 'S2', 'medium'], ['C1', 'S0', 'canon']]);
  assert.deepEqual(research.doNotClaim, ['A health claim']);
  assert.deepEqual(research.terms, [{ term: 'Makara', meaning: 'Capricorn', note: 'mah-KAR-ah', source: 'S1' }]);
  assert.deepEqual(research.show, [{ what: 'Meera', kind: 'character', why: 'the child', facts: ['F1', 'C1'] }]);
  assert.ok(ignored.some((line) => /does not look like a real link/.test(line)));
  assert.ok(ignored.some((line) => /fact 3: no valid source/.test(line)));
  assert.ok(ignored.some((line) => /kind must be character, environment or prop/.test(line)));
  assert.deepEqual(mergeAiResearch('nonsense').research, emptyResearch());
  assert.equal(nextId('S', ['S0', 'S3']), 'S4');
  assert.equal(nextId('C', ['F1']), 'C1');
});

test('one round trip drafts the research, and unusable answers change nothing and say why', async () => {
  const { brief } = defaultBrief('Why kites fly', niche);
  const answer = { question: 'q', sources: [{ url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite', type: 'reference', why: 'general' }], facts: [{ fact: 'Kites fly on wind.', sourceNumbers: [1], confidence: 'medium', canon: false }] };
  const merged = await draftResearchWithAi(async () => '```json\n' + JSON.stringify(answer) + '\n```', brief, niche);
  assert.equal(merged.research.facts.length, 1);
  await assert.rejects(() => draftResearchWithAi(async () => 'no', brief, niche), /did not return JSON/);
  await assert.rejects(() => draftResearchWithAi(async () => JSON.stringify({ question: 'q', sources: [], facts: [{ fact: 'x', sourceNumbers: [3], confidence: 'high', canon: false }] }), brief, niche), /no fact with a usable source/);
  await assert.rejects(() => draftResearchWithAi(async () => '{}', { ...brief, topic: ' ' }, niche), /no topic/);
});

test('the research is approved only after the brief, and reopening a step reopens the ones after it', () => {
  const lib = library();
  const run = createRun('Why kites fly', 'Sanatan', 'step-by-step', lib);
  assert.deepEqual(researchOf(run), emptyResearch(), 'a run with no research reads as an empty one');
  assert.throws(() => approveResearch(run), /Approve the brief first/);
  const withBriefApproved = approveBrief(run, lib);
  const saved = withResearch(withBriefApproved, good());
  const approved = approveResearch(saved);
  assert.deepEqual(approved.approved, [1, 2]);
  assert.equal(approved.step, 2);
  assert.deepEqual(reopenResearch(approved).approved, [1]);
  assert.deepEqual(reopenBrief(approved, lib).approved, [], 'reopening the brief reopens the research too');
  assert.equal(researchOf(approved).facts.length, 2, 'the research text is kept when a step is reopened');
});
