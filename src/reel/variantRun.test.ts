import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReelScriptLine } from './reelTypes.ts';
import { combineVariants } from './variants.ts';
import { runVariants, type VariantStatus } from './variantRun.ts';

const line = (text: string, role: ReelScriptLine['role']): ReelScriptLine => ({ text, role, keyWords: [] });
const SCRIPT = [line('Hook one', 'hook'), line('Body a', 'body'), line('Body b', 'body'), line('Call one', 'cta')];
const three = () => combineVariants(SCRIPT, { hooks: ['Hook two', 'Hook three'], ctas: ['Call two', 'Call three'] }, 3);
const clip = (text: string) => ({ url: `blob:${text}`, duration: 1 });

test('each different line is spoken once; the body clips are reused by every version', async () => {
  const spokenTexts: string[] = [];
  const rendered: Array<{ n: number; urls: string[] }> = [];
  const results = await runVariants(three(), {
    speak: async (text) => { spokenTexts.push(text); return clip(text); },
    render: async (track, variant) => { rendered.push({ n: variant.number, urls: track.clips.map((c) => c.url) }); return { path: `C:/out/V${variant.number}.mp4` }; },
    claims: () => [],
  });
  assert.deepEqual(results.map((r) => r.status), ['done', 'done', 'done']);
  assert.equal(spokenTexts.length, 2 + 3 + 3, 'body twice-spoken would be 12');
  assert.equal(spokenTexts.filter((t) => t === 'Body a').length, 1);
  assert.deepEqual(rendered[1].urls, ['blob:Hook two', 'blob:Body a', 'blob:Body b', 'blob:Call two']);
});

test('a flagged version is not spoken or rendered; an error does not stop the rest', async () => {
  const seen: number[] = [];
  const statuses: Record<number, VariantStatus[]> = {};
  const results = await runVariants(three(), {
    speak: async (text) => { if (text === 'Hook two') throw new Error('voice down'); return clip(text); },
    render: async (_t, variant) => { seen.push(variant.number); return { path: 'x.mp4' }; },
    claims: (variant) => (variant.number === 3 ? [{ line: 0, token: 'best', reason: 'loaded-word' as const }] : []),
  }, { onStatus: (r) => { (statuses[r.number] ??= []).push(r.status); } });
  assert.deepEqual(results.map((r) => r.status), ['done', 'error', 'needs-review']);
  assert.match(results[1].error ?? '', /“Hook two” could not be spoken: voice down/);
  assert.equal(results[2].claims?.[0].token, 'best');
  assert.deepEqual(seen, [1]);
  assert.deepEqual(statuses[1], ['voice', 'render', 'done']);
});

test('a line that failed is tried again by the next version that needs it', async () => {
  let tries = 0;
  const variants = combineVariants(SCRIPT, { hooks: ['H2'], ctas: ['Call one'] }, 3);
  const results = await runVariants([variants[0], { ...variants[1], number: 3, label: 'V3' }], {
    speak: async (text) => { if (text === 'Body a' && (tries += 1) === 1) throw new Error('once'); return clip(text); },
    render: async () => ({ path: 'x.mp4' }),
    claims: () => [],
  });
  assert.deepEqual(results.map((r) => r.status), ['error', 'done']);
});

test('Stop skips the versions that have not started', async () => {
  let stop = false;
  const results = await runVariants(three(), {
    speak: async (text) => clip(text),
    render: async (_t, variant) => { if (variant.number === 1) stop = true; return { path: 'x.mp4' }; },
    claims: () => [],
  }, { shouldStop: () => stop });
  assert.deepEqual(results.map((r) => r.status), ['done', 'skipped', 'skipped']);
});
