import test from 'node:test';
import assert from 'node:assert/strict';

import { NOTES_PROMPT_MAX, buildResearchPrompt, draftResearchWithAi, emptyResearch, keepNotes, notesPromptLines } from './research.ts';
import { HITS_PER_KIND, NOTES_MAX, NOTE_MAX_CHARS, describeImport, importFromProject, noteOfReport, offerFromProject } from './researchImport.ts';
import { createRun } from './brief.ts';
import { lib } from './testRun.ts';
import type { Research } from './types.ts';
import type { ProjectResearchReport, ResearchHit, ResearchSourceLink } from '../types.ts';

const hit = (url: string, title: string, snippet = '', kind: ResearchHit['kind'] = 'web', source = ''): ResearchHit => ({ id: `${kind}-${url}`, provider: 'brave', kind, title, url, ...(snippet ? { snippet } : {}), ...(source ? { source } : {}) });
const report = (patch: Partial<ProjectResearchReport> = {}): ProjectResearchReport => ({
  id: 'r1', query: 'Why the moon changes shape', mode: 'script_theme', createdAt: '2026-12-01T10:00:00.000Z', overview: ['The Moon is lit by the Sun.'], keyFindings: ['Phases come from the angle between Sun, Earth and Moon.', 'A cycle takes about 29.5 days.'],
  opportunities: [], moodboardQueries: [], searchQueries: {}, webHits: [], newsHits: [], imageHits: [], pitchDeckSlides: [], ...patch,
});
const saved = (url: string, title: string, notes = '', tags: string[] = []): ResearchSourceLink => ({ id: `s-${url}`, url, title, ...(notes ? { notes } : {}), tags, addedAt: '2026-12-01T09:00:00.000Z' });
const base = (): Research => ({
  ...emptyResearch(), question: 'q',
  sources: [{ id: 'S0', url: '', title: 'Invented', type: 'original', why: '-', tags: 'canon', checked: true }, { id: 'S1', url: 'https://en.wikipedia.org/wiki/Moon', title: 'Moon', type: 'reference', why: 'encyclopedia', tags: '', checked: true }],
  facts: [{ id: 'F1', fact: 'f', sources: ['S1'], confidence: 'medium', notes: '' }, { id: 'S7', fact: 'odd id kept apart', sources: ['S1'], confidence: 'medium', notes: '' }],
});

test('no project, or a Research page with nothing on it, offers nothing', () => {
  for (const data of [undefined, null, {}, { reports: [], sources: [] }]) {
    const offer = offerFromProject(base(), data);
    assert.deepEqual([offer.sources.length, offer.notes.length, offer.reports, offer.savedSources, offer.unusableLinks, offer.notShown], [0, 0, 0, 0, 0, 0]);
  }
});

test('saved sources and the web and news hits of a report become source rows; image hits and unusable links are left out and counted', () => {
  const data = {
    sources: [saved('https://science.nasa.gov/moon/phases/', 'Moon phases', 'Official NASA page', ['Moon Phases', 'Sun & Earth']), saved('not a link', 'Broken')],
    reports: [report({
      webHits: [hit('https://www.britannica.com/place/Moon', 'Moon | Britannica', 'The <b>Moon</b> is Earth\'s natural satellite.', 'web', 'britannica.com'), hit('https://example.com/spam', 'Example spam')],
      newsHits: [hit('https://www.bbc.com/news/moon-story', 'A news story', '', 'news')],
      imageHits: [hit('https://images.nasa.gov/moon.jpg', 'A picture', '', 'image')],
    })],
  };
  const offer = offerFromProject(base(), data);
  assert.deepEqual(offer.sources.map((row) => row.url), ['https://science.nasa.gov/moon/phases/', 'https://www.britannica.com/place/Moon', 'https://www.bbc.com/news/moon-story']);
  assert.equal(offer.unusableLinks, 2, 'the saved link that is no address and the example.com hit; image hits are not read at all');
  const [nasa, brit, news] = offer.sources;
  assert.equal(nasa.why, 'Official NASA page');
  assert.equal(nasa.tags, 'moon-phases, sun-&-earth');
  assert.equal(nasa.from, 'Saved on the Research page');
  assert.equal(brit.why, "The Moon is Earth's natural satellite.", 'the snippet becomes the reason, without tags');
  assert.equal(brit.from, 'Report "Why the moon changes shape", web result');
  assert.match(news.why, /say why it can be trusted/);
  assert.equal(news.from, 'Report "Why the moon changes shape", news result');
  assert.equal(offer.sources.some((row) => row.url.includes('moon.jpg')), false, 'an image hit is not a source of a fact');
});

test('the same page is one row however its link is written, and a page the run has is marked already', () => {
  const offer = offerFromProject(base(), {
    sources: [saved('https://en.wikipedia.org/wiki/Moon/', 'Moon again'), saved('https://EXAMPLE-site.org/a/', 'A')],
    reports: [report({ webHits: [hit('http://www.example-site.org/a', 'A as a hit'), hit('https://other.org/x', 'X')] })],
  });
  assert.deepEqual(offer.sources.map((row) => [row.url, row.already]), [['https://en.wikipedia.org/wiki/Moon/', true], ['https://EXAMPLE-site.org/a/', false], ['https://other.org/x', false]]);
});

test('reports are read newest first and at most the first hits of each kind are offered', () => {
  const many = Array.from({ length: HITS_PER_KIND + 4 }, (_, i) => hit(`https://site${i}.org/p`, `Hit ${i}`));
  const offer = offerFromProject(base(), { reports: [report({ id: 'old', query: 'old query', createdAt: '2026-11-01T00:00:00Z', webHits: [hit('https://old.org/p', 'Old')] }), report({ id: 'new', query: 'new query', createdAt: '2026-12-02T00:00:00Z', webHits: many })] });
  assert.equal(offer.sources[0].from, 'Report "new query", web result');
  assert.equal(offer.sources.filter((row) => row.from.includes('new query')).length, HITS_PER_KIND);
  assert.equal(offer.sources[offer.sources.length - 1].url, 'https://old.org/p');
  assert.deepEqual(offer.notes.map((note) => note.key), ['new', 'old']);
});

test('a report becomes one note with its overview and findings; a long report is cut and says so; an empty one gives no note', () => {
  const note = noteOfReport(report())!;
  assert.equal(note.shortened, false);
  assert.equal(note.findings, 2);
  assert.equal(note.text, 'Research page report "Why the moon changes shape" (2026-12-01): Overview: The Moon is lit by the Sun. Key findings: 1. Phases come from the angle between Sun, Earth and Moon. 2. A cycle takes about 29.5 days.');
  const long = noteOfReport(report({ keyFindings: Array.from({ length: 30 }, (_, i) => `Finding number ${i} says something rather long about the Moon and its orbit around the Earth.`) }))!;
  assert.equal(long.shortened, true);
  assert.ok(long.text.length <= NOTE_MAX_CHARS, `${long.text.length} characters`);
  assert.ok(long.text.endsWith('…'));
  assert.doesNotMatch(long.text, /\s…$/, 'it is cut at a word, with no space before the ellipsis');
  assert.equal(noteOfReport(report({ overview: [], keyFindings: [] })), null);
  assert.equal(noteOfReport(report({ overview: ['<b>Bold</b>   words\nacross lines'], keyFindings: [] }))!.text.includes('Overview: Bold words across lines'), true);
});

test('importing adds the picked rows only: the next free source ids (facts count), never ticked, links not twice, notes once', () => {
  const research = base();
  const offer = offerFromProject(research, { sources: [saved('https://science.nasa.gov/moon/phases/', 'Moon phases'), saved('https://moon.esa.int/a', 'ESA')], reports: [report({ webHits: [hit('https://www.britannica.com/place/Moon', 'Britannica')] })] });
  const picked = offer.sources.slice(0, 2).map((row) => row.key);
  const result = importFromProject(research, offer, picked, ['r1']);
  assert.deepEqual(result.addedSources, ['S8', 'S9'], 'S7 is the id of a fact in this run, so the next free S number is 8');
  assert.deepEqual(result.research.sources.slice(-2).map((s) => [s.id, s.url, s.checked, s.type]), [['S8', 'https://science.nasa.gov/moon/phases/', false, 'official'], ['S9', 'https://moon.esa.int/a', false, 'reference']]);
  assert.equal(result.research.sources.some((s) => s.url.includes('britannica')), false, 'not picked, not added');
  assert.equal(result.addedNotes, 1);
  assert.equal(result.research.notes?.length, 1);
  assert.equal(research.sources.length, 2, 'the research given is not changed');
  assert.equal(research.notes, undefined);
  // Again with the same picks: nothing new.
  const again = importFromProject(result.research, offerFromProject(result.research, { sources: [saved('https://science.nasa.gov/moon/phases/', 'Moon phases')], reports: [report()] }), offer.sources.map((row) => row.key), ['r1']);
  assert.equal(again.addedSources.length, 0);
  assert.equal(again.addedNotes, 0);
  assert.ok(again.skippedSources >= 1 && again.skippedNotes === 1);
});

test('a note is kept once, the run keeps at most NOTES_MAX notes, and a source added meanwhile is skipped', () => {
  const research: Research = { ...base(), notes: Array.from({ length: NOTES_MAX }, (_, i) => `note ${i}`) };
  const offer = offerFromProject(research, { reports: [report({ id: 'extra' })] });
  const full = importFromProject(research, offer, [], ['extra']);
  assert.equal(full.addedNotes, 0);
  assert.equal(full.skippedNotes, 1);
  const meanwhile = importFromProject(base(), offerFromProject(base(), { sources: [saved('https://moon.esa.int/a', 'ESA')] }), ['moon.esa.int/a'], []);
  assert.equal(meanwhile.addedSources.length, 1);
  const stale = offerFromProject(base(), { sources: [saved('https://moon.esa.int/a', 'ESA')] });
  const twice = importFromProject(meanwhile.research, stale, ['moon.esa.int/a'], []);
  assert.equal(twice.addedSources.length, 0);
  assert.equal(twice.skippedSources, 1);
});

test('a plain sentence says what an import did', () => {
  assert.equal(describeImport({ research: base(), addedSources: ['S2'], skippedSources: 0, addedNotes: 0, skippedNotes: 0, shortenedNotes: 0 }), 'Added 1 source (S2), none ticked as opened.');
  assert.equal(describeImport({ research: base(), addedSources: ['S2', 'S3', 'S4'], skippedSources: 1, addedNotes: 2, skippedNotes: 0, shortenedNotes: 1 }), 'Added 3 sources (S2 to S4), none ticked as opened and 2 notes for the research draft (1 cut to 1200 characters). 1 already there or not usable.');
  assert.equal(describeImport({ research: base(), addedSources: [], skippedSources: 2, addedNotes: 0, skippedNotes: 0, shortenedNotes: 0 }), 'Nothing was added. 2 already there or not usable.');
});

test('the notes steer the research draft prompt as leads; without notes the prompt is exactly what it was', () => {
  const brief = createRun('Why the moon changes shape', 'Sanatan', 'step-by-step', lib).brief;
  const plain = buildResearchPrompt(brief, null);
  assert.equal(buildResearchPrompt(brief, null, []), plain);
  assert.equal(buildResearchPrompt(brief, null, undefined), plain);
  assert.equal(buildResearchPrompt(brief, null, ['  ', '']), plain, 'blank notes add nothing');
  const withNotes = buildResearchPrompt(brief, null, ['Research page report "x": Key findings: 1. A cycle takes 29.5 days.']);
  assert.match(withNotes, /Notes the owner brought from the project's Research page\. They are leads only/);
  assert.match(withNotes, /\n- Research page report "x": Key findings: 1\. A cycle takes 29\.5 days\.\n/);
  assert.ok(withNotes.indexOf('leads only') < withNotes.indexOf('Write:'), 'the notes come before the instructions');
});

test('notes in the prompt are limited, whole notes first, and the prompt says how many were left out', () => {
  const note = 'x'.repeat(1500);
  const lines = notesPromptLines([note, note, note, note]);
  const body = lines.filter((line) => line.startsWith('- ') && !line.startsWith('- ('));
  assert.ok(body.join('').length <= NOTES_PROMPT_MAX + body.length * 2);
  assert.equal(body.length, 2);
  assert.match(lines[lines.length - 1], /\(2 more notes left out/);
  const one = notesPromptLines(['y'.repeat(NOTES_PROMPT_MAX + 500)]);
  assert.equal(one.length, 2);
  assert.ok(one[1].endsWith('…'));
  assert.deepEqual(notesPromptLines(undefined), []);
});

test('the draft asks with the notes and a new draft keeps them', async () => {
  const brief = createRun('Why the moon changes shape', 'Sanatan', 'step-by-step', lib).brief;
  let asked = '';
  const answer = JSON.stringify({ question: 'q?', sources: [{ url: 'https://science.nasa.gov/moon/', title: 'NASA', type: 'official', why: 'agency', tags: 'moon' }], facts: [{ fact: 'The Moon orbits Earth.', sourceNumbers: [1], confidence: 'medium', canon: false }] });
  const merged = await draftResearchWithAi(async (prompt) => { asked = prompt; return answer; }, brief, null, ['Research page report "x": Overview: lead.']);
  assert.match(asked, /Overview: lead\./);
  assert.equal(merged.research.notes, undefined, 'the model\'s answer carries no notes');
  const kept = keepNotes(merged.research, { ...base(), notes: ['n1'] });
  assert.deepEqual(kept.notes, ['n1']);
  assert.equal(keepNotes(merged.research, base()).notes, undefined);
});
