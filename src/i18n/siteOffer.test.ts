import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { translations } from './translate.ts';

// APP-177: the landing page said "free open-source app" in English and German, and "7-day trial, 29 € lifetime licence,
// hosted credits from 0,99 €/month" in French. The site states one offer: the free open-source app.
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const dictionaries = { de: translations.de, en: translations.en, fr: translations.fr } as Record<'de' | 'en' | 'fr', Record<string, string>>;

const OLD_OFFER = /29\s?(?:€|EUR)|0[,.]99|7[- ]?(?:day|Tage|jours)|lifetime|à vie|Lebenszeit|Essai de|Crédits hébergés|Scheffler/i;

test('no language of the landing page sells the old offer (trial, lifetime licence, hosted credits with a price)', () => {
  for (const [lang, table] of Object.entries(dictionaries)) {
    assert.deepEqual(Object.keys(table).filter((key) => OLD_OFFER.test(table[key])), [], `${lang}: no old offer text`);
  }
});

test('the only price on the landing page is 0 €, in every language', () => {
  for (const [lang, table] of Object.entries(dictionaries)) {
    assert.deepEqual(Object.keys(table).filter((key) => table[key].includes('€') && !/^0 €/.test(table[key])), [], `${lang}: a price other than 0 €`);
    assert.ok(/^0 €/.test(table.table_row_2_trial), `${lang}: the app costs 0 €`);
  }
  assert.deepEqual(['en', 'de', 'fr'].map((lang) => dictionaries[lang as 'en'].pricing_1_meta), ['Free', 'Kostenlos', 'Gratuit']);
});

test('French tells what English and German tell: open source, own provider keys, hosted services optional', () => {
  const { fr, en, de } = dictionaries;
  assert.ok(/open source/i.test(fr.hero_chip), 'the hero says open source');
  assert.deepEqual(['pricing_2_meta', 'pricing_3_meta', 'stats_label_2'].map((key) => fr[key]), ['Coûts des fournisseurs uniquement', 'Optionnel', 'Comptes cloud obligatoires']);
  for (const table of [en, de, fr]) assert.ok(table.faq_3_a.includes('GPL-3.0-or-later'), 'the licence is named');
  assert.ok(/gratuit/i.test(fr.pricing_desc), 'the French pricing text says it starts free');
  assert.ok(!/Wolfgang|Snow Leopard/.test(fr.hero_quote + fr.hero_visual_label), 'the agency quote and the reel name are gone');
});

test('the other pages state the same offer: one price table, no lifetime licence or trial', () => {
  const sections = read('../landing/landingSections.tsx');
  assert.ok(/export const PricingComparisonTable: React\.FC<\{ lang\?: Language \}> = \(\{ lang \}\) => \{\s+const t = usePageTranslation\(lang\);/.test(sections), 'the price table takes lang');
  for (const [page, lang] of [['landing-en', 'en'], ['landing-fr', 'fr']]) {
    const source = read(`../${page}.tsx`);
    assert.ok(new RegExp(`<PricingComparisonTable\\s+lang="${lang}"\\s*/>`).test(source), `${page}.tsx shows the shared price table in its own language`);
    assert.ok(!/Lifetime BYOK|Hosted Credits|pricingRows/.test(source), `${page}.tsx holds no price table of its own`);
  }
  assert.ok(!/trial|lifetime/i.test(read('../pricing.tsx')), 'pricing.tsx does not mention a trial or a lifetime licence');
});
