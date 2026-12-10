// Every model Make Image and Make Video offer has a price behind its "Estimated cost" (APP-460), or is on a short, reasoned list of
// models that have none. The pages cannot be imported by node, so their model lists and pricing maps are read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_COST_RATES, DEFAULT_MODEL_RATES } from '../data/defaultCostRates.ts';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const rates = [...DEFAULT_MODEL_RATES, ...DEFAULT_COST_RATES];

/** Models with no price on purpose. Only ever shorter: remove a model when it gets a price. */
const NO_PRICE: Record<string, string> = {
  'veo-studio-image': "runs on the user's own VEO Studio connection",
  'custom-video': "runs on the user's own server",
  'minimax-h3-reference-fal': 'fal.ai pages disagree on the price per second at 768p ($0.06 or $0.16), so none is listed until it is confirmed',
  'soul-2-hf': 'Higgsfield publishes no API price for Soul (checked 2026-12-10), so none is listed until the owner confirms one',
  'soul-standard-hf': 'Higgsfield publishes no API price for Soul (checked 2026-12-10), so none is listed until the owner confirms one',
  'soul-cinema-hf': 'Higgsfield publishes no API price for Soul (checked 2026-12-10), so none is listed until the owner confirms one',
};
const isLocal = (id: string): boolean => id.endsWith('-local') || id === 'comfyui' || id === 'draw-things';

const cases = [
  { name: 'Make Image', file: 'workspaces/ImageGenerationWorkspace.tsx', map: 'const IMAGE_MODEL_PRICING' },
  { name: 'Make Video', file: 'workspaces/VideoGenerationWorkspace.tsx', map: 'const VIDEO_MODEL_PRICING' },
] as const;

for (const { name, file, map } of cases) {
  const src = read(file);
  const optionsAt = src.indexOf('const MODEL_OPTIONS');
  const options = [...src.slice(optionsAt, src.indexOf('\n]', optionsAt)).matchAll(/\{ id: '([^']+)'/g)].map((m) => m[1]);
  const mapAt = src.indexOf(map);
  const body = src.slice(mapAt, src.indexOf('\n};', mapAt));
  const priced = new Set([...body.matchAll(/^\s*'?([a-z0-9._-]+)'?: (?:\{ provider:|catalogPricing\()/gm)].map((m) => m[1]));

  test(`${name}: every model has a price, or a reason it has none`, () => {
    const unexplained = options.filter((id) => !priced.has(id) && !isLocal(id) && !(id in NO_PRICE));
    assert.deepEqual(unexplained, [], `models with no price and no reason: ${unexplained.join(', ')}`);
  });

  test(`${name}: a price entry points at a price in the list`, () => {
    const entries = [...body.matchAll(/^\s*'?([a-z0-9._-]+)'?: \{ provider: '([a-z]+)', kind: '[a-z]+'(?:, model: '([^']+)')? \}/gm)];
    const dangling = entries.filter((m) => m[3] && !rates.some((rate) => rate.provider === m[2] && rate.model === m[3])).map((m) => `${m[1]} (${m[2]} ${m[3]})`);
    assert.deepEqual(dangling, [], `price entries with no price in the list: ${dangling.join(', ')}`);
  });

  test(`${name}: the list of models without a price only holds models that really have none`, () => {
    for (const id of Object.keys(NO_PRICE)) {
      if (!options.includes(id)) continue; // the other page's model
      assert.ok(!priced.has(id), `${id} has a price now: take it out of NO_PRICE`);
    }
  });
}
