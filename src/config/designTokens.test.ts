/**
 * Sync rules for the design system (plan 50). The counts below may only go down: when you remove
 * some, lower the number in the same change. Do not raise a number to make a change pass; use a
 * token or a shared class.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMITS = { hexColoursInComponents: 352, importantInIndexCss: 86 };

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const walk = (folder: string): string[] => readdirSync(join(root, folder)).flatMap((name) => {
  const path = `${folder}/${name}`;
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
});

test('components gain no new hard-coded colours', () => {
  const count = walk('src')
    .filter((path) => path.endsWith('.tsx') && !path.endsWith('.test.tsx'))
    .reduce((sum, path) => sum + (read(path).match(/#[0-9a-fA-F]{6}\b/g)?.length ?? 0), 0);
  assert.ok(count <= LIMITS.hexColoursInComponents, `${count} hex colours in .tsx files, the limit is ${LIMITS.hexColoursInComponents}`);
});

test('index.css gains no new !important', () => {
  const count = read('index.css').match(/!important/g)?.length ?? 0;
  assert.ok(count <= LIMITS.importantInIndexCss, `${count} uses of !important, the limit is ${LIMITS.importantInIndexCss}`);
});

test('the shared button classes are each defined once', () => {
  const lines = read('index.css').split('\n');
  for (const name of ['app-button', 'app-primary', 'app-secondary', 'app-quiet']) {
    const definitions = lines.filter((line) => new RegExp(String.raw`^\.${name}(\s*\{|, \.${name}:hover \{)`).test(line));
    assert.equal(definitions.length, 1, `.${name} is defined ${definitions.length} times; add a variant class in place of a second definition`);
  }
});

test('DESIGN.md names the same colours as index.css', () => {
  const css = read('index.css');
  const block = (start: string) => css.slice(css.indexOf(start), css.indexOf('\n}', css.indexOf(start)));
  const dark = block(':root {\n  /* Type scale');
  const light = block('body[data-theme="light"] {\n  --app-bg');
  const rows = [...read('DESIGN.md').matchAll(/^\| `(--app-[a-z-]+)` \| `(#[0-9a-f]{6})` \| `(#[0-9a-f]{6})` \|/gim)];
  assert.ok(rows.length >= 12, 'the colour table of DESIGN.md is missing');
  for (const [, token, inDark, inLight] of rows) {
    assert.ok(dark.includes(`${token}: ${inDark};`), `${token} dark is not ${inDark} in index.css`);
    assert.ok(light.includes(`${token}: ${inLight};`), `${token} light is not ${inLight} in index.css`);
  }
});

test('DESIGN.md names the same colours as the default style', async () => {
  const { DEFAULT_DESIGN_STYLE, findDesignStyle } = await import('./designStyles.ts');
  const style = findDesignStyle(DEFAULT_DESIGN_STYLE);
  assert.ok(style);
  const rows = [...read('DESIGN.md').matchAll(/^\| `([a-z]+)` \| `(#[0-9a-f]{6})` \| `(#[0-9a-f]{6})` \|$/gm)];
  assert.ok(rows.length >= 10, 'the default style table of DESIGN.md is missing');
  for (const [, token, dark, light] of rows) {
    assert.equal(style.dark[token as keyof typeof style.dark], dark, `${token} dark`);
    assert.equal(style.light[token as keyof typeof style.light], light, `${token} light`);
  }
});
