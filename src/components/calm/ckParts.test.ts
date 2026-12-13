/**
 * Guards the ck-* page parts (plan 96 stage 2): one block at the end of index.css, every class
 * defined once, no other file defines a ck- class, and every ck- class a component uses exists.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const START = '/* ==== ck-* shared page parts (plan 96 stage 2) START';
const END = '/* ==== ck-* shared page parts END ==== */';
const css = read('index.css');
const block = css.slice(css.indexOf(START), css.indexOf(END));

/** Each rule's selector list, with comments and media wrappers ignored. */
const rules = (text: string) => [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith('@'));

test('the ck- block exists once in index.css', () => {
  assert.equal(css.split(START).length, 2, 'the ck- block must appear exactly once');
  assert.ok(css.indexOf(END) > css.indexOf(START));
});

test('every ck- selector is defined once', () => {
  const seen = new Map<string, number>();
  // a rule inside @media may repeat a selector to override it; the base rule stays unique
  const base = block.replace(/@media[^{]*{(?:[^{}]*{[^{}]*})*[^{}]*}/g, '');
  for (const list of rules(base)) for (const sel of list.split(',').map((s) => s.trim())) seen.set(sel, (seen.get(sel) ?? 0) + 1);
  const dup = [...seen].filter(([, n]) => n > 1).map(([s]) => s);
  assert.deepEqual(dup, [], `selectors defined more than once: ${dup.join(', ')}`);
});

test('the block adds no !important and no hard-coded hex colours', () => {
  assert.ok(!block.includes('!important'));
  assert.equal(block.match(/#[0-9a-fA-F]{3,8}\b/g), null);
});

test('no ck- class is defined outside the block', () => {
  const outside = css.replace(block, '');
  assert.equal(outside.match(/\.ck-[a-z]/g), null, 'ck- classes belong to the block at the end of index.css');
});

const walk = (folder: string): string[] => readdirSync(join(root, folder)).flatMap((name) => {
  const path = `${folder}/${name}`;
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
});

test('every ck- class used in a component is defined in the block', () => {
  const defined = new Set([...block.matchAll(/\.(ck-[a-z0-9_-]+)/g)].map((m) => m[1]));
  const used = new Set<string>();
  for (const file of walk('src').filter((p) => /\.tsx?$/.test(p) && !p.endsWith('.test.ts'))) {
    for (const m of read(file).matchAll(/\b(ck-[a-z0-9]+(?:__[a-z0-9-]+|--[a-z0-9-]+)*)\b/g)) used.add(m[1]);
  }
  const missing = [...used].filter((c) => !defined.has(c));
  assert.deepEqual(missing, [], `classes used but not defined: ${missing.join(', ')}`);
  assert.ok(defined.size >= 20);
});

test('the action bar title is a real heading (h1 by default, h2 on request) and keeps its look', () => {
  const parts = read('src/components/calm/CalmParts.tsx');
  assert.match(parts, /as\??: Heading = 'h1'|as: Heading = 'h1'/);
  assert.match(parts, /<Heading className="ck-bar__title">/);
  assert.ok(!/<div className="ck-bar__title">/.test(parts));
  const rule = block.match(/\.ck-bar__title \{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /margin: 0/, 'heading margin is reset');
  assert.match(rule, /font-size: var\(--fs-md\)/);
});
