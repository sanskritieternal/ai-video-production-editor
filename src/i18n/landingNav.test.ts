import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { translate, translations } from './translate.ts';

// APP-173: the navigation bar was English on every page, also on the French page and the German legal pages.
// It follows the page the way the footer does (APP-171): a page written in one language passes its own lang.
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

const NAV_KEYS = ['nav_home', 'nav_demo', 'nav_features', 'nav_workflow', 'nav_open_source', 'nav_docs', 'nav_launch_studio', 'nav_portal', 'nav_toggle', 'nav_download'] as const;

test('every navigation text exists in German, English and French', () => {
  for (const lang of ['de', 'en', 'fr'] as const) {
    const table = translations[lang] as Record<string, string>;
    for (const key of NAV_KEYS) assert.ok(typeof table[key] === 'string' && table[key].trim().length > 0, `${lang} has ${key}`);
  }
});

test('the English navigation reads as it did before', () => {
  assert.deepEqual(
    ['nav_home', 'nav_demo', 'nav_features', 'nav_workflow', 'nav_open_source', 'nav_docs', 'nav_launch_studio', 'nav_portal', 'nav_toggle'].map((key) => translate('en', key)),
    ['Start', 'Demo', 'Features', 'Workflow', 'Open Source', 'Docs', 'Launch Studio', 'Client Portal', 'Toggle navigation'],
  );
});

test('the German and French navigation use their own words', () => {
  for (const key of ['nav_features', 'nav_docs', 'nav_launch_studio', 'nav_portal', 'nav_toggle', 'nav_download']) {
    assert.notEqual(translate('de', key), translate('en', key), `${key}: German is not English`);
    assert.notEqual(translate('fr', key), translate('en', key), `${key}: French is not English`);
    assert.notEqual(translate('fr', key), translate('de', key), `${key}: French is not German`);
  }
  assert.equal(translate('fr', 'nav_home'), 'Accueil');
  // The download button of landing.html: it was the English text in German and missing in French (so English there too).
  assert.equal(translate('de', 'nav_download'), 'Neueste Version herunterladen');
  assert.ok('nav_download' in translations.fr, 'French has its own text for the download button');
});

test('each page written in one language gives its navigation that language; landing.html follows the switch', () => {
  const pages: Array<[string, string]> = [
    ['agb', 'de'], ['datenschutz', 'de'], ['widerruf', 'de'],
    ['contact', 'en'], ['docs', 'en'], ['faq', 'en'], ['portfolio', 'en'], ['pricing', 'en'], ['services', 'en'], ['software', 'en'],
  ];
  for (const [page, lang] of pages) {
    assert.ok(new RegExp(`<LandingNav[^>]*\\blang="${lang}"`).test(read(`../${page}.tsx`)), `${page}.tsx passes lang="${lang}" to the navigation`);
  }
  assert.ok(read('../landing/LandingPage.tsx').includes('<LandingNav lang={lang}'), 'the shared landing page gives the navigation its language');
  assert.ok(/<LandingPage\s*\/>/.test(read('../landing.tsx')), 'landing.tsx gives the page no language: its navigation follows the switch');
  assert.ok(read('../landing-en.tsx').includes('<LandingPage lang="en" />') && read('../landing-fr.tsx').includes('<LandingPage lang="fr" />'));
});

test('the navigation bar no longer holds fixed English words', () => {
  const nav = read('../landing/LandingNav.tsx');
  assert.ok(nav.includes('usePageTranslation(lang)'), 'a page language wins over the saved language');
  for (const fixed of ["label: 'Start'", "label: 'Features'", "label: 'Docs'", "label: 'Open Source'", "'Launch Studio'", "'Client Portal'", '"Toggle navigation"']) {
    assert.ok(!nav.includes(fixed), `no fixed ${fixed}`);
  }
});
