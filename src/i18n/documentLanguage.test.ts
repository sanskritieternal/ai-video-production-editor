import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { applyDocumentLanguage } from './documentLanguage.ts';

// APP-170: landing.html kept <html lang="en"> when it opened in German or French.
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const fakeDocument = (lang: string) => ({ documentElement: { lang } });

test('the page language follows the language shown', () => {
  const doc = fakeDocument('en');
  applyDocumentLanguage('de', doc);
  assert.equal(doc.documentElement.lang, 'de');
  applyDocumentLanguage('fr', doc);
  assert.equal(doc.documentElement.lang, 'fr');
  applyDocumentLanguage('en', doc);
  assert.equal(doc.documentElement.lang, 'en');
});

test('an empty language and a missing document change nothing and do not throw', () => {
  const doc = fakeDocument('fr');
  applyDocumentLanguage('', doc);
  assert.equal(doc.documentElement.lang, 'fr');
  assert.doesNotThrow(() => applyDocumentLanguage('de'));
});

test('only the page with the language switch sets the page language; useTranslation does not', () => {
  const landing = read('../landing/LandingPage.tsx');
  assert.ok(/useEffect\(\(\) => \{ if \(!lang\) applyDocumentLanguage\(saved\.lang\); \}, \[lang, saved\.lang\]\);/.test(landing), 'the landing page sets it on load and on every switch, and only when it follows the switch');
  // The footer of the pages written in one language (landing-en, landing-fr, agb, ...) calls useTranslation.
  // If the hook set the language of the page, agb.html (lang="de") would turn into lang="en".
  const index = read('./index.ts');
  const hook = index.slice(index.indexOf('export const useTranslation'));
  assert.ok(!hook.includes('applyDocumentLanguage'), 'useTranslation leaves the page language alone');
  assert.ok(/setLanguage = [\s\S]*?applyDocumentLanguage\(lang\)/.test(index), 'setLanguage still sets it');
  for (const page of ['../landing-en.tsx', '../landing-fr.tsx', '../agb.tsx', '../datenschutz.tsx', '../widerruf.tsx']) {
    assert.ok(!read(page).includes('applyDocumentLanguage'), `${page} keeps the language of its own HTML`);
  }
});
