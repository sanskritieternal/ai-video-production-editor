import test from 'node:test';
import assert from 'node:assert/strict';

import { addSourceFromHit, emptyResearch, sameLinkKey, sourceTypeOfUrl } from './research.ts';
import type { Research } from './types.ts';

const base = (): Research => ({ ...emptyResearch(), sources: [{ id: 'S0', url: '', title: 'Invented', type: 'original', why: '-', tags: 'canon', checked: true }, { id: 'S1', url: 'https://en.wikipedia.org/wiki/Moon', title: 'Moon', type: 'reference', why: 'w', tags: '', checked: false }] });

test('a search result becomes the next source: its link, a clean title, the snippet as the reason, never ticked (APP-250)', () => {
  const result = addSourceFromHit(base(), { url: 'https://science.nasa.gov/moon/phases/', title: 'Moon <strong>Phases</strong> | NASA', snippet: 'The <b>Moon</b> shows phases   because of its orbit.', source: 'nasa.gov' });
  assert.equal(result.added, true);
  const added = result.research.sources[2];
  assert.equal(added.id, 'S2');
  assert.equal(added.url, 'https://science.nasa.gov/moon/phases/');
  assert.equal(added.title, 'Moon Phases | NASA');
  assert.equal(added.why, 'The Moon shows phases because of its orbit.');
  assert.equal(added.checked, false, 'only a person ticks "I opened it"');
  assert.equal(added.type, 'official');
  assert.equal(base().sources.length, 2, 'the research given is not changed');
});

test('the same page is not added twice, however its link is written, and a link that is not usable is refused', () => {
  const research = base();
  for (const url of ['https://en.wikipedia.org/wiki/Moon', 'https://en.wikipedia.org/wiki/Moon/', 'https://EN.wikipedia.org/wiki/Moon', 'http://www.en.wikipedia.org/wiki/Moon']) {
    const again = addSourceFromHit(research, { url, title: 'Moon' });
    assert.equal(again.added, false, `${url} is the page that is already a source`);
  }
  assert.equal(addSourceFromHit(research, { url: 'not a link', title: 'x' }).added, false);
  assert.equal(addSourceFromHit(research, { url: '', title: 'x' }).added, false);
});

test('the link key and the type of a link', () => {
  assert.equal(sameLinkKey('https://www.Example.com/a/b/'), 'example.com/a/b');
  assert.equal(sameLinkKey('https://example.com/a?x=1#top'), 'example.com/a?x=1');
  assert.equal(sourceTypeOfUrl('https://www.nih.gov/x'), 'official');
  assert.equal(sourceTypeOfUrl('https://web.mit.edu/x'), 'official');
  assert.equal(sourceTypeOfUrl('https://example.com/x'), 'reference');
  assert.equal(sourceTypeOfUrl('https://www.bbc.co.uk/x'), 'reference');
});

test('without a snippet the reason says where the result came from, and a title falls back to the site', () => {
  const none = addSourceFromHit(base(), { url: 'https://moonfacts.org/p', title: '', source: 'moonfacts.org' });
  assert.equal(none.research.sources[2].title, 'moonfacts.org');
  assert.match(none.research.sources[2].why, /Found by a web search \(moonfacts\.org\)/);
});

import { researchIssues } from './research.ts';
import { createRun } from './brief.ts';
import { lib } from './testRun.ts';

test('a disputed point must name its source, and the source must exist (APP-250)', () => {
  const brief = createRun('Why the moon changes shape', 'Sanatan', 'step-by-step', lib).brief;
  const research: Research = { ...base(), question: 'q', facts: [{ id: 'F1', fact: 'f', sources: ['S1'], confidence: 'medium', notes: '' }], doNotClaim: ['x'] };
  research.sources[1].checked = true;
  const warn = (disputed: string[]) => researchIssues({ ...research, disputed }, brief).filter((i) => /Disputed point/.test(i.text)).map((i) => i.text);
  assert.deepEqual(warn(['Some say the Moon is older (S1); others say it formed later (https://example.com/x).']), []);
  assert.deepEqual(warn(['A view with a link https://example.com/y only.']), [], 'a link is a source too');
  assert.match(warn(['Scholars differ on the date.'])[0], /Disputed point 1 \("Scholars differ on the date\."\) does not name a source/);
  assert.match(warn(['Experts differ (S9).'])[0], /names S9, which is not in the sources/);
  assert.deepEqual(warn(['', '   ']), [], 'empty lines are not points');
  assert.equal(researchIssues({ ...research, disputed: ['Scholars differ.'] }, brief).filter((i) => /Disputed point/.test(i.text))[0].level, 'warning', 'it warns and does not stop the approval');
});
