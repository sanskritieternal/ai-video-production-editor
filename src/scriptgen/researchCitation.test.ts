// C-016 (APP-535): a book or manuscript cited by edition and page is accepted without a link, Run all does not wait on it, and search results are
// attached and ticked in one view.
import test from 'node:test';
import assert from 'node:assert/strict';

import { runAll, type RunAllDeps } from './runAll.ts';
import type { NextAction } from './agentRoute.ts';
import { acceptedCitationCount, addSourcesFromHits, buildResearchPrompt, citationText, emptyResearch, hasAcceptedCitation, mergeAiResearch, researchIssues, researchToText, sourceState } from './research.ts';
import { checkProject } from './checker/core.ts';
import type { Research, ResearchSource, Run } from './types.ts';
import type { Brief } from './brief.ts';

const source = (over: Partial<ResearchSource>): ResearchSource => ({ id: 'S1', url: '', title: 'Charaka Samhita', type: 'primary', why: 'The classic text.', tags: 'ayurveda', checked: false, ...over });
const research = (sources: ResearchSource[]): Research => ({ ...emptyResearch(), question: 'q', sources, facts: [{ id: 'F1', fact: 'A fact.', sources: sources.map((s) => s.id), confidence: 'medium', notes: '' }], doNotClaim: ['x'] });
const brief = { topic: 't', lengthSeconds: '60' } as unknown as Brief;

test('a source with no link is accepted when the edition and the page are both written', () => {
  assert.equal(hasAcceptedCitation(source({ citation: { edition: 'Sharma ed., Chowkhamba 2009', page: '41' } })), true);
  assert.equal(hasAcceptedCitation(source({ citation: { edition: 'Sharma ed.', page: '' } })), false, 'the page is missing');
  assert.equal(hasAcceptedCitation(source({ citation: { edition: '', page: '41' } })), false, 'the edition is missing');
  assert.equal(hasAcceptedCitation(source({})), false);
  assert.equal(hasAcceptedCitation(source({ url: 'https://example.org/x', citation: { edition: 'a', page: '1' } })), false, 'a source with a link is ticked, not cited');
  assert.equal(citationText(source({ citation: { edition: 'Sharma ed., 2009', page: '41' } })), 'Sharma ed., 2009, p. 41');
  assert.equal(citationText(source({ citation: { edition: 'Sharma ed., 2009', page: 'pp. 41-43' } })), 'Sharma ed., 2009, pp. 41-43');
});

test('the screen says what each source is, and a cited book gives no "no link" warning but a half-cited one does', () => {
  assert.equal(sourceState(source({ citation: { edition: 'e', page: '1' } })), 'cited');
  assert.equal(sourceState(source({})), 'no-link');
  assert.equal(sourceState(source({ url: 'https://en.wikipedia.org/wiki/Kite' })), 'unchecked');
  assert.equal(sourceState(source({ url: 'https://en.wikipedia.org/wiki/Kite', checked: true })), 'checked');
  const cited = researchIssues(research([source({ citation: { edition: 'Sharma ed.', page: '41' } })]), brief);
  assert.ok(!cited.some((issue) => /has no link/.test(issue.text)), cited.map((i) => i.text).join(' | '));
  assert.ok(!cited.some((issue) => issue.level === 'error' && /S1/.test(issue.text)), 'a cited source is never an error');
  const half = researchIssues(research([source({ citation: { edition: 'Sharma ed.', page: '' } })]), brief);
  assert.ok(half.some((issue) => /write both the edition and the page/.test(issue.text)));
  const none = researchIssues(research([source({})]), brief);
  assert.ok(none.some((issue) => /S1 has no link\. Find one, or remove the source/.test(issue.text)));
  assert.equal(acceptedCitationCount(research([source({ citation: { edition: 'e', page: '1' } }), source({ id: 'S2' })])), 1);
});

test('2_Research.md carries the citation, and the checker does not ask for a link for it', () => {
  const r = research([source({ citation: { edition: 'Sharma ed., Chowkhamba 2009', page: '41' } })]);
  const text = researchToText(r, 'Ayurveda basics');
  assert.match(text, /\| S1 \| \| Charaka Samhita \| primary \| Offline source, cited: Sharma ed., Chowkhamba 2009, p\. 41\. The classic text\. \| ayurveda \|/);
  const bare = researchToText(research([source({})]), 'Ayurveda basics');
  assert.doesNotMatch(bare, /Offline source/);
  const ctx = { nicheIds: [], structures: [], frameMinSeconds: 90 };
  const report = checkProject({ research: text }, ctx);
  assert.ok(!report.warnings.some((w: string) => /source S1 has no URL/.test(w)), 'a cited source needs no URL');
  const reportBare = checkProject({ research: bare }, ctx);
  assert.ok(reportBare.warnings.some((w: string) => /source S1 has no URL/.test(w)), 'a source with neither a link nor a citation is still reported (nothing old changed)');
});

test('the model may cite a book by edition and page: with no link it becomes an accepted citation, with a link it stays unticked', () => {
  const merged = mergeAiResearch({
    question: 'q',
    sources: [
      { url: '', title: 'Charaka Samhita', type: 'primary', why: 'w', edition: 'Sharma ed., 2009', page: '41' },
      { url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite', type: 'reference', why: 'w', edition: 'ignored', page: '1' },
      { url: '', title: 'A book with no page', type: 'reference', why: 'w', edition: 'Some ed.' },
    ],
    facts: [{ fact: 'f', sourceNumbers: [1, 2, 3], confidence: 'medium', canon: false }],
  });
  const [book, web, noPage] = merged.research.sources;
  assert.deepEqual(book.citation, { edition: 'Sharma ed., 2009', page: '41' });
  assert.equal(web.citation, undefined);
  assert.equal(web.checked, false);
  assert.equal(noPage.citation, undefined);
  assert.match(buildResearchPrompt({ topic: 'Agni' } as unknown as Brief, null), /give its edition .* and the page; never invent a link/);
});

// ---- Run all ---------------------------------------------------------------------------------------------------------------

type Fake = Run & { done: string[] };
const plan: NextAction[] = [
  { action: 'draft', step: 'research', why: 'empty' },
  { action: 'approve', target: 'research', why: 'facts' },
  { action: 'done', why: 'ok' },
];
const deps = (over: Partial<RunAllDeps> = {}): RunAllDeps => ({
  next: (run: Run) => plan[Math.min((run as Fake).done.length, plan.length - 1)],
  draft: async (run: Run, step: string) => ({ ...(run as Fake), done: [...(run as Fake).done, `d:${step}`] } as unknown as Run),
  approve: (run: Run, target: string) => ({ ...(run as Fake), done: [...(run as Fake).done, `a:${target}`] } as unknown as Run),
  unticked: () => 0,
  save: () => undefined,
  ...over,
});

test('Run all does not stop for book sources cited by edition and page, and says it accepted them', async () => {
  const result = await runAll({ done: [] } as unknown as Run, deps({ unticked: () => 0, cited: () => 2 }));
  assert.equal(result.stop.kind, 'done');
  assert.ok(result.log.includes('accepted 2 book or manuscript sources by edition and page (no link to tick)'), result.log.join(' | '));
});

test('Run all still stops for a source with a link that is not ticked', async () => {
  const result = await runAll({ done: [] } as unknown as Run, deps({ unticked: () => 1, cited: () => 2 }));
  assert.equal(result.stop.kind, 'research-tick');
});

// ---- search results: attach and tick in one view --------------------------------------------------------------------------

test('several search results are attached at once, each ticked only when the person ticked it', () => {
  const start = research([source({ id: 'S1', url: 'https://en.wikipedia.org/wiki/Moon', title: 'Moon', checked: true })]);
  const out = addSourcesFromHits(start, [
    { hit: { url: 'https://science.nasa.gov/moon/', title: 'Moon | NASA', snippet: 'About the Moon.' }, opened: true },
    { hit: { url: 'https://www.britannica.com/place/Moon', title: 'Moon | Britannica' }, opened: false },
    { hit: { url: 'https://en.wikipedia.org/wiki/Moon/', title: 'Moon again' }, opened: true },
    { hit: { url: 'not a link', title: 'x' }, opened: true },
  ]);
  assert.equal(out.added, 2);
  assert.equal(out.skipped, 2, 'the page that is already a source and the bad link');
  const [, nasa, britannica] = out.research.sources;
  assert.deepEqual([nasa.id, nasa.checked, nasa.type], ['S2', true, 'official']);
  assert.deepEqual([britannica.id, britannica.checked], ['S3', false]);
  assert.equal(start.sources.length, 1, 'the research given is not changed');
});
