import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// APP-897: the desktop app ships Instrument Sans and IBM Plex Mono and makes no outside request for them when the page opens.
const here = (f) => fileURLToPath(new URL('../' + f, import.meta.url));
const read = (f) => readFileSync(here(f), 'utf8');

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
  assert.equal(urls.length, 12, '4 Instrument Sans weights and 2 IBM Plex Mono weights, latin and latin-ext each');
  for (const u of urls) {
    assert.match(u, /[.]woff2$/);
    assert.ok(existsSync(here('src/styles/' + u)), u);
  }
  for (const family of ['Instrument Sans', 'IBM Plex Mono']) assert.ok(css.includes(`font-family: "${family}"`), family);
  assert.equal((css.match(/font-display: swap/g) || []).length, 12);
  assert.equal((css.match(/unicode-range:/g) || []).length, 12);
});

test('the default design style asks for no web font, so the editor opens without an outside request', () => {
  const src = read('src/config/designStyles.ts');
  const def = /DEFAULT_DESIGN_STYLE: DesignStyleId = '([a-z]+)'/.exec(src)?.[1];
  assert.ok(def);
  const start = src.indexOf(`id: '${def}'`);
  const next = src.indexOf("id: '", start + 6);
  assert.doesNotMatch(src.slice(start, next < 0 ? undefined : next), /fontQuery/);
});

test('the font packages are dependencies and the NOTICE names both licences', () => {
  const deps = JSON.parse(read('package.json')).dependencies;
  assert.ok(deps['@fontsource/instrument-sans'] && deps['@fontsource/ibm-plex-mono']);
  const notice = read('NOTICE');
  assert.match(notice, /Instrument Sans/);
  assert.match(notice, /IBM Plex Mono/);
});
