import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// APP-174: the imprint and the privacy statement both said "898081 Ulm", a six-digit postcode.
// German postcodes have five digits. The postcode is the user's legal address (given by them as
// 89081), so this test does not pin the digits, only that the two pages agree and look like one.
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');

const postcodeBeforeUlm = (source: string) => {
  const match = /(\d+) Ulm\b/.exec(source);
  assert.ok(match, 'the page names a postcode before Ulm');
  return match[1];
};

test('the imprint and the privacy statement name the same five-digit postcode', () => {
  const imprint = postcodeBeforeUlm(read('./LandingFooter.tsx'));
  const privacy = postcodeBeforeUlm(read('../datenschutz.tsx'));
  assert.match(imprint, /^\d{5}$/, `the imprint postcode has five digits (it reads ${imprint})`);
  assert.match(privacy, /^\d{5}$/, `the privacy statement postcode has five digits (it reads ${privacy})`);
  assert.equal(privacy, imprint, 'both pages give the same postcode');
});

test('the postcode is the one the owner gave for APP-174, in both places', () => {
  assert.ok(read('./LandingFooter.tsx').includes('>89081 Ulm · Deutschland<'), 'imprint block of the footer');
  assert.ok(read('../datenschutz.tsx').includes('Gärtnerweg 15, 89081 Ulm, Deutschland.'), 'privacy statement');
});

test('the owner name is spelled Maximilian (one l) in the imprint, the privacy statement and the footer line (APP-174)', () => {
  for (const file of ['./LandingFooter.tsx', '../datenschutz.tsx', '../i18n/en.ts', '../i18n/de.ts', '../i18n/fr.ts']) {
    assert.ok(read(file).includes('Ludwig Maximilian Kienle'), file);
    assert.ok(!read(file).includes('Maximillian'), file);
  }
});
