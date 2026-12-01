import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { de } from './de.ts';
import { en } from './en.ts';
import { fr } from './fr.ts';

// APP-169: three texts of the shared landing parts were German on the English and French pages.
// The accessibility label of the logo strip, the label of the price table and the "recommended"
// badge of the featured price card now come from the language of the page.
const KEYS = ['trust_strip_label', 'pricing_table_label', 'pricing_featured_badge'] as const;

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

test('each language has the three labels, and only the German page has the German ones', () => {
  for (const key of KEYS) {
    for (const [name, dictionary] of [['de', de], ['en', en], ['fr', fr]] as const) {
      const value = (dictionary as Record<string, string>)[key];
      assert.ok(typeof value === 'string' && value.trim().length > 0, `${name} has ${key}`);
    }
    assert.notEqual(en[key], de[key], `${key}: English is not the German text`);
    assert.notEqual(fr[key], de[key], `${key}: French is not the German text`);
    assert.notEqual(fr[key], en[key], `${key}: French is not the English text`);
  }
  assert.equal(de.trust_strip_label, 'Technologien im Einsatz');
  assert.equal(de.pricing_featured_badge, 'Empfohlen');
  assert.equal(en.pricing_featured_badge, 'Recommended');
  assert.equal(fr.pricing_featured_badge, 'Recommandé');
});

test('the shared landing parts and the price card badge no longer hold German text', () => {
  const sections = read('../landing/landingSections.tsx');
  assert.ok(!sections.includes('Technologien im Einsatz'), 'logo strip label');
  assert.ok(!sections.includes('Pricing Vergleich'), 'price table label');
  assert.ok(!/content:\s*"Empfohlen"/.test(read('../landing.css')), 'badge text in the stylesheet');
  assert.ok(/content:\s*attr\(data-badge\)/.test(read('../landing.css')), 'the badge reads the card attribute');
  assert.ok(sections.includes("data-badge={item.featured ? t('pricing_featured_badge') : undefined}"), 'the featured card sets the badge');
});

test('the English and the French page name the logo strip in their own language', () => {
  assert.ok(read('../landing-en.tsx').includes('<LandingPage lang="en" />'));
  assert.ok(read('../landing-fr.tsx').includes('<LandingPage lang="fr" />'));
  assert.ok(read('../landing/LandingPage.tsx').includes('<TrustStrip lang={lang} />'), 'the shared page gives the strip its language');
});
