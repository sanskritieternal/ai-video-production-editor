import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { translate, translations } from './translate.ts';

// APP-176: English was written into the code of the landing parts and showed on landing.html in German and French
// ("Outcome:", "Project", "Result", the portfolio card, "Switch to German", "Scroll to top", the logo labels).
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

const KEYS = [
  'service_outcome_label', 'case_label_project', 'case_label_result', 'case_preview_alt', 'portfolio_badge', 'portfolio_1_role', 'portfolio_1_desc',
  'portfolio_play_label', 'trust_website_label', 'trust_logo_alt', 'hero_keywords_label', 'lang_switch_en', 'lang_switch_de', 'lang_switch_fr',
  'hero_video_title', 'scroll_top', 'nav_logo_alt',
] as const;

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');

test('translate fills the placeholders of a text and leaves an unknown one alone', () => {
  assert.equal(translate('en', 'trust_website_label', { name: 'OpenAI' }), 'OpenAI website');
  assert.equal(translate('de', 'portfolio_play_label', { title: 'Film' }), 'Film abspielen');
  assert.equal(translate('fr', 'trust_logo_alt', { name: 'Stripe' }), 'Logo de Stripe');
  assert.equal(translate('en', 'trust_website_label', { other: 'x' }), '{name} website');
  assert.equal(translate('en', 'trust_website_label'), '{name} website');
});

test('each new text exists in German, English and French, with the same placeholders', () => {
  for (const key of KEYS) {
    const en = (translations.en as Record<string, string>)[key];
    for (const lang of ['de', 'en', 'fr'] as const) {
      const text = (translations[lang] as Record<string, string>)[key];
      assert.ok(typeof text === 'string' && text.trim().length > 0, `${lang} has ${key}`);
      assert.equal(placeholders(text), placeholders(en), `${lang} ${key} has the placeholders of English`);
    }
  }
});

test('the German and French labels are not the English ones', () => {
  for (const key of KEYS.filter((key) => key !== 'portfolio_badge')) {
    assert.notEqual(translate('de', key), translate('en', key), `${key}: German is not English`);
    assert.notEqual(translate('fr', key), translate('en', key), `${key}: French is not English`);
  }
  assert.equal(translate('de', 'lang_switch_de'), 'Zu Deutsch wechseln');
  assert.equal(translate('fr', 'scroll_top'), 'Remonter en haut de la page');
});

test('the English reads as it did before', () => {
  assert.deepEqual(
    ['service_outcome_label', 'case_label_project', 'case_label_result', 'portfolio_badge', 'portfolio_1_role', 'scroll_top', 'hero_keywords_label', 'lang_switch_de'].map((key) => translate('en', key)),
    ['Outcome:', 'Project', 'Result', 'Production', 'Open Core Preview', 'Scroll to top', 'Product highlights', 'Switch to German'],
  );
  assert.equal(translate('en', 'case_preview_alt', { title: 'Film' }), 'Film preview');
  assert.equal(translate('en', 'portfolio_play_label', { title: 'Film' }), 'Play Film');
});

test('the landing parts hold no fixed English labels any more', () => {
  const sections = read('../landing/landingSections.tsx');
  for (const fixed of ['<strong>Outcome:</strong>', '>Project<', '>Result<', '>Production<', "'Open Core Preview'", 'Desktop-first workflow overview', ' website`', ' logo`', '`Play ', ' preview`']) {
    assert.ok(!sections.includes(fixed), `landingSections.tsx has no fixed ${fixed}`);
  }
  const landing = read('../landing.tsx');
  for (const fixed of ['aria-label="Switch to', 'aria-label="Product highlights"', 'title="AI Video Production Editor desktop workflow preview"']) {
    assert.ok(!landing.includes(fixed), `landing.tsx has no fixed ${fixed}`);
  }
  assert.ok(!read('../landing/LandingLayout.tsx').includes('aria-label="Scroll to top"'));
  assert.ok(!read('../landing/LandingNav.tsx').includes('logo`}'), 'the logo alt of the navigation comes from the dictionary');
});

test('each page written in one language gives its layout and its parts that language; landing.html follows the switch', () => {
  const pages: Array<[string, string]> = [
    ['agb', 'de'], ['datenschutz', 'de'], ['widerruf', 'de'],
    ['contact', 'en'], ['docs', 'en'], ['faq', 'en'], ['portfolio', 'en'], ['pricing', 'en'], ['services', 'en'], ['software', 'en'], ['landing-en', 'en'],
    ['landing-fr', 'fr'],
  ];
  for (const [page, lang] of pages) {
    assert.ok(new RegExp(`<LandingLayout\\s+lang="${lang}"`).test(read(`../${page}.tsx`)), `${page}.tsx passes lang="${lang}" to the layout`);
  }
  assert.ok(/<LandingLayout>/.test(read('../landing.tsx')), 'landing.tsx passes no language to the layout');

  const partCalls: Array<[string, string, string]> = [
    ['landing-en', 'TrustStrip', 'en'], ['landing-fr', 'TrustStrip', 'fr'],
    ['landing-en', 'PortfolioGrid', 'en'], ['landing-fr', 'PortfolioGrid', 'fr'], ['portfolio', 'PortfolioGrid', 'en'],
    ['services', 'ServicesGrid', 'en'],
  ];
  for (const [page, part, lang] of partCalls) {
    assert.ok(new RegExp(`<${part}\\s+lang="${lang}"\\s*/>`).test(read(`../${page}.tsx`)), `${page}.tsx passes lang="${lang}" to ${part}`);
  }
  const landing = read('../landing.tsx');
  for (const part of ['TrustStrip', 'PortfolioGrid', 'ServicesGrid']) assert.ok(new RegExp(`<${part}\\s*/>`).test(landing), `landing.tsx passes no language to ${part}`);
});
