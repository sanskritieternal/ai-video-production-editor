import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { translate, translations } from './translate.ts';

// APP-182: the numbers block showed "120+", "48h" and "92%" under open-source labels ("48h Mandatory cloud accounts").
// APP-180: the login page of the web app talked about a trial and a 29 € licence without saying the desktop app is free.
const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), 'utf8');
const en = translations.en as Record<string, string>;

test('the numbers block shows facts that are true, in every language', () => {
  for (const lang of ['de', 'en', 'fr'] as const) {
    assert.equal(translate(lang, 'stats_value_1'), 'GPL-3.0', `${lang}: the licence`);
    assert.equal(translate(lang, 'stats_value_2'), '0', `${lang}: mandatory cloud accounts`);
  }
  assert.deepEqual(['de', 'en', 'fr'].map((lang) => translate(lang as 'en', 'stats_value_3')), ['Ja', 'Yes', 'Oui']);
  const sections = read('../landing/landingSections.tsx');
  for (const old of ["'120+'", "'48h'", "'92%'"]) assert.ok(!sections.includes(old), `the old value ${old} is gone`);
  for (const key of ['stats_value_1', 'stats_value_2', 'stats_value_3']) assert.ok(sections.includes(`t('${key}')`), `${key} is used`);
});

test('the licence in the block is the licence of the app, and the desktop app asks for no account', () => {
  const pkg = JSON.parse(read('../../package.json'));
  assert.ok(String(pkg.license).startsWith(translate('en', 'stats_value_1')), `package.json says ${pkg.license}`);
  assert.ok(en.faq_3_a.includes(String(pkg.license)), 'the FAQ names the same licence');
  // "0 mandatory cloud accounts": the desktop app is signed in from the start; only the web build asks for a login.
  assert.ok(read('../App.tsx').includes("setAuthStatus(isElectron ? 'signed_in' : 'signed_out')"), 'the desktop app needs no login');
  assert.ok(read('../components/AuthScreen.tsx').includes("email: 'local-session'"), 'the desktop app starts a local session, not a cloud account');
});

test('only a plain number counts up; a word or a version is shown as it is', () => {
  const sections = read('../landing/landingSections.tsx');
  assert.ok(sections.includes('const isCountable = (value: string) => /^\\d+[+%hx]?$/i.test(value);'));
  assert.ok(sections.includes('return isCountable(target) ? display : target;'), 'the hook returns the text itself for a word');
  const countable = (value: string) => /^\d+[+%hx]?$/i.test(value);
  assert.deepEqual(['GPL-3.0', 'Yes', 'Ja', 'Oui'].map(countable), [false, false, false, false]);
  assert.deepEqual(['0', '120+', '48h', '92%'].map(countable), [true, true, true, true]);
});

test('the login page of the web app says the desktop app is free and open source, and keeps what it says about the web app', () => {
  const login = read('../components/StudioLogin.tsx');
  assert.ok(login.includes('The desktop app is free and open source and needs no login.'));
  assert.ok(login.includes('This web app needs a login:'));
  assert.ok(login.includes('Download the free desktop app') && login.includes('/releases/latest'), 'a link to the free app');
  // what the web app really sells is unchanged
  assert.ok(login.includes('Trial: 7 days') && login.includes('Lifetime BYOK: one‑time 29€') && login.includes('Hosted Credits'));
  const pricing = read('../pricing.tsx');
  assert.ok(!pricing.includes('Open Billing'), 'the button says which billing it opens');
  assert.equal(pricing.split('Web studio billing').length - 1, 2);
});
