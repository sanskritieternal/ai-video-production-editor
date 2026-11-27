import test from 'node:test';
import assert from 'node:assert/strict';
import { guideFromBundle, hashGuideContent, isNewerGuide, makeGuideBundle, parseGuideBundle } from './guideBundle.ts';

const FILES = {
  'docs/A.md': '<!-- guide: writers | title: A | order: 1 -->\n# A\n\nText.',
  'docs/INTERNAL.md': '# Internal\n\nNot for the guide.',
};
const LOG = '# Changelog\n\n## [3.2.5] - 2026-01-02\n\n### Fixed\n\n- One\n';

test('a bundle carries only the documents that opted in', () => {
  const bundle = makeGuideBundle(FILES, LOG, '2026-01-02T00:00:00Z');
  assert.deepEqual(Object.keys(bundle.files), ['A.md']);
  assert.equal(bundle.version, '3.2.5');
  assert.equal(guideFromBundle(bundle).docs[0].title, 'A');
  assert.equal(guideFromBundle(bundle).changelog[0].version, '3.2.5');
});

test('the hash ignores line endings and changes with the words', () => {
  const a = hashGuideContent({ 'A.md': 'x\r\ny' }, 'log');
  assert.equal(a, hashGuideContent({ 'A.md': 'x\ny' }, 'log'));
  assert.notEqual(a, hashGuideContent({ 'A.md': 'x\nz' }, 'log'));
  assert.notEqual(a, hashGuideContent({ 'B.md': 'x\ny' }, 'log'));
});

test('anything that is not an intact bundle is refused', () => {
  const good = makeGuideBundle(FILES, LOG, 'now');
  assert.ok(parseGuideBundle(JSON.parse(JSON.stringify(good))));
  assert.equal(parseGuideBundle(null), null);
  assert.equal(parseGuideBundle({ ...good, schema: 2 }), null);
  assert.equal(parseGuideBundle({ ...good, version: 'abc' }), null);
  assert.equal(parseGuideBundle({ ...good, files: { 'A.md': 'edited' } }), null);
  assert.equal(parseGuideBundle({ ...good, files: { '../evil.txt': 'x' }, hash: hashGuideContent({ '../evil.txt': 'x' }, good.changelog) }), null);
});

test('a published guide is offered only when it differs and is not older', () => {
  const published = makeGuideBundle(FILES, LOG, 'now');
  assert.equal(isNewerGuide(published, { version: '3.2.5', hash: published.hash }), false);
  assert.equal(isNewerGuide(published, { version: '3.2.5', hash: 'other' }), true);
  assert.equal(isNewerGuide(published, { version: '3.2.4', hash: 'other' }), true);
  assert.equal(isNewerGuide(published, { version: '3.2.6', hash: 'other' }), false);
});
