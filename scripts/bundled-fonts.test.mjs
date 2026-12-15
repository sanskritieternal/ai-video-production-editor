import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// APP-897: the desktop app ships Instrument Sans and IBM Plex Mono and makes no outside request for them when the page opens.
const here = (f) => fileURLToPath(new URL('../' + f, import.meta.url));
const read = (f) => readFileSync(here(f), 'utf8');
// APP-912: every family the selectable design styles name first is bundled too.
const STYLE_FAMILIES = ['Plus Jakarta Sans', 'Inter', 'Source Sans 3', 'Fraunces', 'Space Grotesk', 'Nunito', 'Baloo 2'];
const STYLE_PACKAGES = ['plus-jakarta-sans', 'inter', 'source-sans-3', 'fraunces', 'space-grotesk', 'nunito', 'baloo-2'];

test('index.css imports no remote stylesheet and every @import is a local file', () => {
  const css = read('index.css');
  assert.doesNotMatch(css, /@import\s+(url\()?\s*["']?https?:/i);
  const imports = [...css.matchAll(/@import\s+(?:url\()?\s*["']([^"']+)["']/g)].map((m) => m[1]);
  assert.ok(imports.includes('./src/styles/bundledFonts.css'));
  for (const target of imports) assert.ok(existsSync(here(target)), target);
});

test('the bundled font rules name only local woff2 files that exist, with no remote url()', () => {
  const css = read('src/styles/bundledFonts.css');
  assert.doesNotMatch(css, /https?:\/\//);
  const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.equal(urls.length, 64, 'APP-897: 12 files for Instrument Sans and IBM Plex Mono; APP-912: 52 for the other design styles; latin and latin-ext each');
  for (const u of urls) {
    assert.match(u, /[.]woff2$/);
    assert.ok(existsSync(here('src/styles/' + u)), u);
  }
  for (const family of ['Instrument Sans', 'IBM Plex Mono', ...STYLE_FAMILIES]) assert.ok(css.includes(`font-family: "${family}"`), family);
  assert.equal((css.match(/font-display: swap/g) || []).length, 64);
  assert.equal((css.match(/unicode-range:/g) || []).length, 64);
});

test('no design style loads a web font: no fontQuery, no Google link, and designStyle.ts adds no <link>', () => {
  const src = read('src/config/designStyles.ts');
  assert.doesNotMatch(src, /fontQuery/);
  const applier = read('src/services/designStyle.ts');
  assert.doesNotMatch(applier, /googleapis|gstatic|createElement('link')|fontQuery/);
});

test('every font family a design style names first is bundled (APP-912)', () => {
  const src = read('src/config/designStyles.ts');
  const css = read('src/styles/bundledFonts.css');
  const named = new Set([...src.matchAll(/(?:font|headingFont): '"([^"]+)"/g)].map((m) => m[1]));
  const sansConst = /const (?:VIVID_FONT|SANS) = '"([^"]+)"/g;
  for (const m of src.matchAll(sansConst)) named.add(m[1]);
  assert.ok(named.size >= 8, [...named].join(', '));
  for (const family of named) assert.ok(css.includes(`font-family: "${family}"`), `${family} is not bundled`);
});

test('studio.html allows no Google font host in its content security policy', () => {
  const html = read('studio.html');
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] || '';
  assert.ok(policy.includes("font-src 'self'"));
  assert.doesNotMatch(policy, /fonts.googleapis.com|fonts.gstatic.com/);
  assert.doesNotMatch(html, /fonts.(googleapis|gstatic).com/);
});

test('the font packages are dependencies and the NOTICE names both licences', () => {
  const deps = JSON.parse(read('package.json')).dependencies;
  assert.ok(deps['@fontsource/instrument-sans'] && deps['@fontsource/ibm-plex-mono']);
  for (const pkg of STYLE_PACKAGES) assert.ok(deps['@fontsource/' + pkg], pkg);
  const notice = read('NOTICE');
  assert.match(notice, /Instrument Sans/);
  assert.match(notice, /IBM Plex Mono/);
  for (const family of STYLE_FAMILIES) assert.ok(notice.includes(family), family);
});
