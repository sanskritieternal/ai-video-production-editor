import assert from 'node:assert/strict';
import test from 'node:test';

import { translations } from './translate.ts';

// APP-175: landing.html showed English text when it was switched to German (22 entries were the English text word for
// word) or to French (5 texts were missing, so the English ones showed).
const en = translations.en as Record<string, string>;
const de = translations.de as Record<string, string>;
const fr = translations.fr as Record<string, string>;

// Entries that may read the same as English because they are names, or words that German or French use as they are.
// A new entry that is the English text word for word has to be translated, or added here with the reason.
const SAME_IN_GERMAN: Record<string, string> = {
  footer_studio: 'the product name',
  footer_copyright: 'a name',
  footer_social_title: 'the word Social is German too',
  pricing_2_bullet_1: 'provider names',
  nav_home: 'Start is German too',
  nav_demo: 'Demo is German too',
  table_head_byok: 'BYOK is an acronym',
  nav_workflow: 'Workflow is German too',
  nav_open_source: 'Open Source is used as it is',
  pricing_3_meta: 'Optional is German too',
  table_head_trial: 'Desktop is German too',
  table_head_hosted: 'Hosted: a product word used throughout the German text (Hosted Services)',
  table_row_1_feat: 'Setup: used throughout the German text',
  table_row_1_hosted: 'Managed: a product word used throughout the German text',
};
const SAME_IN_FRENCH: Record<string, string> = {
  footer_copyright: 'a name',
  footer_social_title: 'the word Social is French too',
  docs_title: 'Documentation is French too',
  nav_workflow: 'Workflow is used as it is',
  nav_open_source: 'Open Source is used as it is',
  hero_keyword_1: 'Open source is used as it is',
  portfolio_badge: 'Production is French too',
  pricing_2_bullet_1: 'provider names',
  table_head_byok: 'BYOK is an acronym',
  table_row_3_trial: 'Local is French too',
};

const sameAsEnglish = (table: Record<string, string>) => Object.keys(en).filter((key) => table[key] === en[key] && /[A-Za-z]{4,}/.test(en[key]));

test('German and French have every text that English has, so nothing falls back to English', () => {
  assert.deepEqual(Object.keys(en).filter((key) => !(key in de)), [], 'missing in German');
  assert.deepEqual(Object.keys(en).filter((key) => !(key in fr)), [], 'missing in French');
});

test('no German text is the English text word for word, except names and shared words', () => {
  assert.deepEqual(sameAsEnglish(de).filter((key) => !(key in SAME_IN_GERMAN)), []);
});

test('no French text is the English text word for word, except names and shared words', () => {
  assert.deepEqual(sameAsEnglish(fr).filter((key) => !(key in SAME_IN_FRENCH)), []);
});

test('the allow-lists hold only entries that really are the same, so they do not hide a translation', () => {
  assert.deepEqual(Object.keys(SAME_IN_GERMAN).filter((key) => de[key] !== en[key]), []);
  assert.deepEqual(Object.keys(SAME_IN_FRENCH).filter((key) => fr[key] !== en[key]), []);
});

test('the download buttons of the German page are German, and the French hero texts are French', () => {
  for (const key of ['nav_download', 'hero_cta_primary', 'studio_cta', 'pricing_cta', 'docs_card_app_cta']) {
    assert.equal(de[key], 'Neueste Version herunterladen', key);
  }
  assert.equal(de.pricing_1_cta, 'Herunterladen');
  assert.equal(de.docs_card_quick_title, 'Schnellstart');
  assert.equal(de.pricing_2_title, 'Eigene Keys mitbringen');
  assert.equal(fr.hero_chip, 'Éditeur vidéo IA open source pour macOS');
  assert.deepEqual(['hero_keyword_1', 'hero_keyword_2', 'hero_keyword_3', 'hero_keyword_4'].map((key) => fr[key]), ['Open source', 'Projets locaux', 'Fournisseurs BYOK', 'DMG Mac notarisé']);
  assert.deepEqual(Object.keys(fr).filter((key) => /\bAbo\b/.test(fr[key])), [], 'no German abbreviation "Abo" in the French text');
});
