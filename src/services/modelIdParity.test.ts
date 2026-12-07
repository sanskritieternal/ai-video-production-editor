// One id per model (APP-457). The Make Image and Make Video pages and the Project hub each list their models in their own source file;
// the same model used to carry a different id on each (`wan-2.7-image-pro` in the hub, `wan-v27-image-pro-replicate` on the page), which
// made Auto routing keep a translation table and stopped a choice on one page from following the model to the other. This test reads
// the four catalogs as text (the page files cannot be imported by node) and fails when one label has two ids.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** `{ id: 'x', label: 'Y'` pairs of one catalog file; for Node Space, its `model('image', 'provider', 'id', 'Label')` lines of one kind. */
const catalog = (path: string, kind: 'image' | 'video'): Array<{ id: string; label: string }> =>
  path.endsWith('nodeModelIds.ts')
    ? [...read(path).matchAll(new RegExp(`model[(]'${kind}', '[^']*', '([^']+)', '([^']+)'`, 'g'))].map((m) => ({ id: m[1], label: m[2] }))
    : [...read(path).matchAll(/\{\s*id: '([^']+)',\s*label: '([^']+)'/g)].map((m) => ({ id: m[1], label: m[2] }));

const norm = (label: string): string => label.toLowerCase().replace(/\s+/g, ' ').trim();

// The Make Image and Make Video pages, the Project hub and Node Space.
const SOURCES = {
  image: ['workspaces/ImageGenerationWorkspace.tsx', 'workspaces/project-hub/modelCatalogs.ts', 'data/nodeModelIds.ts'],
  video: ['workspaces/VideoGenerationWorkspace.tsx', 'workspaces/project-hub/modelCatalogs.ts', 'data/nodeModelIds.ts'],
} as const;

/**
 * Same label, different id, still to be unified. Only ever shorter: remove a line when its models share an id.
 * - `gpt-image-2-fal` is GPT Image 2 on Make Image but GPT Image 2 Edit in the hub, whose text-to-image id is `gpt-image-2-fal-t2i`.
 * - `nano banana 2` has three ids: `nano` (hub, prompt style, Auto), `nano-banana-2` (Node Space, Bulk queue) and `gemini-flash` (Make Image).
 * - The others are the default models, whose hub id is kept apart by `hubId` in `modelCapabilityRegistry.ts`. Those hub ids are also the
 *   API model names in the Gemini, Replicate and xAI services, the cost rates and App.tsx, so they cannot be renamed until the id and the
 *   API model name are two separate things.
 */
const NOT_YET_UNIFIED = new Set<string>([
  'gpt image 2 edit (fal)',
  'gpt image 2 (fal)',
  'nano banana 2',
  'flux 1.1 pro',
  'gemini omni flash',
  'veo 3.1 fast (replicate)',
  'ltx 2.3 fast',
]);

for (const [kind, files] of Object.entries(SOURCES)) {
  test(`${kind}: a model label has one id on every page that lists it`, () => {
    const byLabel = new Map<string, Set<string>>();
    for (const file of files) {
      for (const { id, label } of catalog(file, kind as 'image' | 'video')) {
        const key = norm(label);
        byLabel.set(key, (byLabel.get(key) || new Set()).add(id));
      }
    }
    const split = [...byLabel].filter(([label, ids]) => ids.size > 1 && !NOT_YET_UNIFIED.has(label))
      .map(([label, ids]) => `${label}: ${[...ids].join(' / ')}`);
    assert.deepEqual(split, [], `the same model has two ids:\n  ${split.join('\n  ')}`);
  });
}

test('the list of models still to be unified only holds labels that really still differ', () => {
  const byLabel = new Map<string, Set<string>>();
  for (const kind of ['image', 'video'] as const) {
    for (const file of SOURCES[kind]) {
      for (const { id, label } of catalog(file, kind)) byLabel.set(norm(label), (byLabel.get(norm(label)) || new Set()).add(id));
    }
  }
  for (const label of NOT_YET_UNIFIED) {
    assert.ok((byLabel.get(label)?.size || 0) > 1, `"${label}" now has one id: take it out of NOT_YET_UNIFIED`);
  }
});
