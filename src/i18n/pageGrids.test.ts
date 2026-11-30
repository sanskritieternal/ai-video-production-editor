import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// APP-178: the grids on the English pages (pricing, faq, contact, portfolio) read the language saved in the browser,
// so a visitor who had chosen German saw German cards, questions and labels under English headings.
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

// Every part that a page written in one language uses takes the language of that page.
const PARTS_WITH_LANG = ['TrustStrip', 'ServicesGrid', 'PortfolioGrid', 'StatsGrid', 'PricingGrid', 'PricingComparisonTable', 'FaqGrid', 'ContactCard'];

// Page, part and language of every use of such a part on a page written in one language.
const USES: Array<[string, string, string]> = [
  ['contact', 'ContactCard', 'en'], ['faq', 'FaqGrid', 'en'], ['portfolio', 'StatsGrid', 'en'], ['portfolio', 'PortfolioGrid', 'en'],
  ['pricing', 'PricingGrid', 'en'], ['services', 'ServicesGrid', 'en'],
  ['landing-en', 'TrustStrip', 'en'], ['landing-en', 'PortfolioGrid', 'en'], ['landing-en', 'PricingComparisonTable', 'en'],
  ['landing-fr', 'TrustStrip', 'fr'], ['landing-fr', 'PortfolioGrid', 'fr'], ['landing-fr', 'PricingComparisonTable', 'fr'],
];

const SINGLE_LANGUAGE_PAGES = ['agb', 'datenschutz', 'widerruf', 'contact', 'docs', 'faq', 'portfolio', 'pricing', 'services', 'software', 'landing-en', 'landing-fr'];

test('the parts that the pages written in one language use take the language of the page', () => {
  const sections = read('../landing/landingSections.tsx');
  for (const part of PARTS_WITH_LANG) {
    assert.ok(new RegExp(`export const ${part}: React\\.FC<\\{ lang\\?: Language \\}> = \\(\\{ lang \\}\\) => \\{\\s+const t = usePageTranslation\\(lang\\);`).test(sections), `${part} takes lang`);
  }
});

test('each page written in one language passes its language to the parts it uses', () => {
  for (const [page, part, lang] of USES) {
    assert.ok(new RegExp(`<${part}\\s+lang="${lang}"\\s*/>`).test(read(`../${page}.tsx`)), `${page}.tsx passes lang="${lang}" to ${part}`);
  }
});

test('landing.html passes no language, so its parts follow the switch', () => {
  const landing = read('../landing.tsx');
  for (const part of ['TrustStrip', 'ServicesGrid', 'PortfolioGrid', 'StatsGrid', 'PricingGrid', 'PricingComparisonTable', 'FaqGrid', 'ContactCard']) {
    assert.ok(new RegExp(`<${part}\\s*/>`).test(landing), `landing.tsx passes no language to ${part}`);
  }
});

test('no page written in one language reads the saved language itself', () => {
  for (const page of SINGLE_LANGUAGE_PAGES) {
    const source = read(`../${page}.tsx`);
    assert.ok(!/from '\.\/i18n'/.test(source), `${page}.tsx does not import the saved-language hook`);
    assert.ok(!source.includes('aivideo_lang'), `${page}.tsx does not read the saved language`);
  }
});
