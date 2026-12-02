import type { Product } from './catalogue.ts';
import type { ReelScriptLine } from './reelTypes.ts';
import type { UnsupportedClaim } from './adScript.ts';

/**
 * One video per product, one after another. Each product goes script, voice, render. A product whose script says something its feed
 * does not (a number or loaded word the claim check flags) is NOT rendered: it is marked "needs review" so nothing unchecked is voiced into a file.
 * One product failing does not stop the others. Everything the app does is passed in, so this runs under node's test runner.
 */

export type ProductStatus = 'waiting' | 'script' | 'voice' | 'render' | 'done' | 'needs-review' | 'error' | 'skipped';

export type ProductResult = { id: string; status: ProductStatus; path?: string; error?: string; claims?: UnsupportedClaim[]; lines?: ReelScriptLine[] };

export type BatchSteps<Track> = {
  script: (product: Product) => Promise<{ lines: ReelScriptLine[]; claims: UnsupportedClaim[] }>;
  voice: (lines: ReelScriptLine[], product: Product) => Promise<Track>;
  render: (track: Track, product: Product) => Promise<{ path: string }>;
};

export type BatchHooks = { onStatus?: (result: ProductResult) => void; shouldStop?: () => boolean };

export const runCatalogueBatch = async <Track>(products: Product[], steps: BatchSteps<Track>, hooks: BatchHooks = {}): Promise<ProductResult[]> => {
  const results: ProductResult[] = products.map((product) => ({ id: product.id, status: 'waiting' }));
  const set = (index: number, patch: Partial<ProductResult>) => { results[index] = { ...results[index], ...patch }; hooks.onStatus?.(results[index]); };
  for (let i = 0; i < products.length; i += 1) {
    if (hooks.shouldStop?.()) { for (let j = i; j < products.length; j += 1) set(j, { status: 'skipped' }); break; }
    const product = products[i];
    try {
      set(i, { status: 'script' });
      const made = await steps.script(product);
      if (made.claims.length) { set(i, { status: 'needs-review', claims: made.claims, lines: made.lines }); continue; }
      set(i, { status: 'voice', lines: made.lines });
      const track = await steps.voice(made.lines, product);
      if (hooks.shouldStop?.()) { set(i, { status: 'skipped' }); continue; }
      set(i, { status: 'render' });
      const out = await steps.render(track, product);
      set(i, { status: 'done', path: out.path });
    } catch (error) {
      set(i, { status: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
};

/** A file name for a product, unique within the batch. */
export const productFileName = (product: Product, taken: Set<string>): string => {
  const base = (product.title.replace(/[^\p{L}\p{M}\p{N} ]+/gu, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 6).join(' ') || product.id).slice(0, 50);
  let name = base; let n = 2;
  while (taken.has(name.toLowerCase())) { name = `${base} ${n}`; n += 1; }
  taken.add(name.toLowerCase());
  return name;
};
