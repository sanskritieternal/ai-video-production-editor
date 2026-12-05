/**
 * Sync rule (plan 50): every sidebar page has a guide in docs/pages/. A new page fails here until its
 * guide is written, or it is listed in SKIPPED with the reason.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildGuideDocs } from './guideDocs.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const SKIPPED: Record<string, string> = {};

const sidebarPages = (): string[] => {
  const nav = [...read('../config/workspaceNav.ts').matchAll(/\{ id: '([A-Z0-9_]+)', name:/g)].map((m) => m[1]);
  const registry = read('../workspaces/studioToolsRegistry.ts');
  const tools = [...registry.slice(registry.indexOf('export const STUDIO_TOOLS')).split('] as const);')[0].matchAll(/^\s+id: '([A-Z0-9_]+)',/gm)].map((m) => m[1]);
  return [...nav, ...tools];
};

const pageDocs = () => {
  const folder = new URL('../../docs/pages/', import.meta.url);
  const files = Object.fromEntries(readdirSync(folder).filter((n) => n.endsWith('.md')).map((n) => [`docs/pages/${n}`, readFileSync(new URL(n, folder), 'utf8')]));
  return { count: Object.keys(files).length, docs: buildGuideDocs(files) };
};

test('every sidebar page has a guide, or a written reason to skip it', () => {
  const pages = sidebarPages();
  assert.ok(pages.length > 40, `found only ${pages.length} pages; has the shape of workspaceNav.ts changed?`);
  const covered = new Set(pageDocs().docs.flatMap((doc) => doc.pages ?? []));
  const missing = pages.filter((page) => !covered.has(page) && !SKIPPED[page]);
  assert.deepEqual(missing, [], `write docs/pages/PAGE_<ID>.md for: ${missing.join(', ')}`);
});

test('every page guide carries the marker and names a page that exists', () => {
  const { count, docs } = pageDocs();
  assert.equal(docs.length, count, 'a file in docs/pages has no valid guide marker');
  const pages = new Set(sidebarPages());
  for (const doc of docs) {
    assert.equal(doc.section, 'pages', doc.file);
    assert.ok(doc.pages?.length, `${doc.file} names no page`);
    for (const page of doc.pages ?? []) assert.ok(pages.has(page), `${doc.file} names ${page}, which is not in the sidebar`);
  }
});
