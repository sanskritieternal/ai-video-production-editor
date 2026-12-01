import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { translate, translations } from './translate.ts';

// APP-171: the footer of a page written in one language showed the language saved in the browser.
// APP-172: it showed the key "contact_phone" where a word belonged (the key was in no language).
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

const FOOTER_KEYS = [
  'footer_studio', 'contact_response_time', 'footer_badge_remote', 'footer_platform_title', 'footer_platform_link', 'footer_portal_link',
  'docs_title', 'contact_company', 'contact_inquiry', 'footer_legal_imprint', 'faq_title', 'footer_legal_title', 'footer_legal_privacy',
  'footer_legal_terms', 'footer_legal_withdrawal', 'contact_email', 'contact_phone', 'footer_copyright',
] as const;

test('translate gives the text of the language, falls back to English, and shows the key when nothing has it', () => {
  assert.equal(translate('en', 'footer_legal_terms'), 'Terms');
  assert.equal(translate('de', 'footer_legal_terms'), 'AGB');
  assert.equal(translate('fr', 'footer_legal_terms'), 'CGV');
  assert.equal(translate('fr', 'nobody_has_this_key'), 'nobody_has_this_key');
  const onlyEnglish = Object.keys(translations.en).find((key) => !(key in translations.fr));
  if (onlyEnglish) assert.equal(translate('fr', onlyEnglish), (translations.en as Record<string, string>)[onlyEnglish]);
});

test('every footer text exists in German, English and French, so no language falls back to another', () => {
  for (const lang of ['de', 'en', 'fr'] as const) {
    const table = translations[lang] as Record<string, string>;
    for (const key of FOOTER_KEYS) assert.ok(typeof table[key] === 'string' && table[key].trim().length > 0, `${lang} has ${key}`);
  }
  assert.notEqual(translate('en', 'contact_phone'), 'contact_phone', 'the phone label is a word, not the key');
  assert.equal(translate('en', 'contact_phone'), 'Phone');
  assert.equal(translate('de', 'contact_phone'), 'Telefon');
  assert.equal(translate('fr', 'contact_phone'), 'Téléphone');
});

test('the words of the footer differ by language where the words differ', () => {
  for (const key of ['contact_response_time', 'footer_platform_title', 'footer_portal_link', 'footer_legal_title', 'contact_inquiry', 'footer_legal_privacy']) {
    assert.notEqual(translate('en', key), translate('de', key), `${key}: English is not German`);
    assert.notEqual(translate('fr', key), translate('de', key), `${key}: French is not German`);
    assert.notEqual(translate('fr', key), translate('en', key), `${key}: French is not English`);
  }
  assert.equal(translate('de', 'footer_legal_withdrawal'), 'Widerruf');
  assert.notEqual(translate('en', 'footer_legal_withdrawal'), 'Widerruf');
  assert.notEqual(translate('fr', 'footer_legal_withdrawal'), 'Widerruf');
});

test('each page written in one language gives its footer that language; landing.html follows the switch', () => {
  const pages: Array<[string, string]> = [
    ['agb', 'de'], ['datenschutz', 'de'], ['widerruf', 'de'],
    ['contact', 'en'], ['docs', 'en'], ['faq', 'en'], ['portfolio', 'en'], ['pricing', 'en'], ['services', 'en'], ['software', 'en'],
  ];
  for (const [page, lang] of pages) {
    const source = read(`../${page}.tsx`);
    assert.ok(new RegExp(`<LandingFooter[^>]*\\blang="${lang}"`).test(source), `${page}.tsx passes lang="${lang}"`);
  }
  assert.ok(read('../landing/LandingPage.tsx').includes('<LandingFooter lang={lang}'), 'the shared landing page gives the footer its language');
  assert.ok(/<LandingPage\s*\/>/.test(read('../landing.tsx')), 'landing.tsx gives the page no language: its footer follows the switch');
});

test('the footer no longer holds fixed English or German words', () => {
  const footer = read('../landing/LandingFooter.tsx');
  assert.ok(footer.includes('usePageTranslation(lang)'), 'a page language wins over the saved language');
  for (const fixed of ['>Platform<', '>Client Portal<', '>Remote-first Delivery<', '>Widerruf<']) assert.ok(!footer.includes(fixed), `no fixed ${fixed}`);
});
