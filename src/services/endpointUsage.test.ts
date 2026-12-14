import test from 'node:test';
import assert from 'node:assert/strict';

import { endpointUsageEntry } from './endpointUsage.ts';
import { appendUsageEntry, recordUsage, subscribeUsage, usageProviderForEngine, withUsageTag } from '../utils/usageTracker.ts';
import { summarizeUsage } from '../utils/usageCost.ts';
import type { CostRate, UsageEntry } from '../types.ts';

test('a clip of a custom endpoint is a custom-provider row in seconds, named like the model picker names it (APP-830)', () => {
  const row = endpointUsageEntry({ endpointId: 'ep-veo-studio-hosted', modelId: 'veo-3.1-lite', label: 'Veo 3.1 Lite (VEO Studio (hosted))', media: 'video', durationSeconds: 8 });
  assert.equal(row.provider, 'custom');
  assert.equal(row.model, 'ep-veo-studio-hosted/veo-3.1-lite');
  assert.deepEqual([row.kind, row.units, row.unitLabel], ['video', 8, 'second']);
});

test('a clip with no known length is one clip, never 0 seconds; a picture is one image; a voice line is one request', () => {
  const noLength = endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'video' });
  assert.deepEqual([noLength.units, noLength.unitLabel], [1, 'clip']);
  assert.deepEqual([endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'video', durationSeconds: 0 }).units], [1]);
  const image = endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'image' });
  assert.deepEqual([image.kind, image.units, image.unitLabel], ['image', 1, 'image']);
  const voice = endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'audio' });
  assert.deepEqual([voice.kind, voice.units, voice.unitLabel], ['audio', 1, 'request']);
});

test('a tagged call puts its scene, shot, job and attempt on the row itself, so parallel shots are told apart', () => {
  const row = endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'video', durationSeconds: 4, tag: { sceneNumber: 2, shot: 3, jobId: 'shot-video:3:x', attempt: 1 } });
  assert.deepEqual([row.sceneNumber, row.shot, row.jobId, row.attempt], [2, 3, 'shot-video:3:x', 1]);
  const none = endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'image' });
  assert.equal('sceneNumber' in none, false);
});

test('without a rate the custom line is Not priced; with a typed rate it is priced; it never reads as 0', () => {
  const entries: UsageEntry[] = [{ id: 'a', createdAt: 't', ...endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'video', durationSeconds: 8 }) }];
  const unpriced = summarizeUsage(entries, []);
  assert.equal(unpriced.lines[0].priced, false);
  assert.equal(unpriced.partial, true);
  const rate: CostRate = { id: 'r', provider: 'custom', model: 'ep-a/m', kind: 'video', unitCost: 0.05, unitLabel: 'second' };
  const priced = summarizeUsage(entries, [rate]);
  assert.equal(priced.lines[0].priced, true);
  assert.ok(Math.abs((priced.lines[0].cost ?? 0) - 0.4) < 1e-9);
});

test('two shots running at once, both through a custom endpoint, each get their own scene and shot', async () => {
  const seen: UsageEntry[] = [];
  const unsubscribe = subscribeUsage((entry) => { seen.push(entry); });
  const release: Array<() => void> = [];
  const gate = () => new Promise<void>((resolve) => { release.push(resolve); });
  const film = (shot: number, scene: number) => withUsageTag({ sceneNumber: scene, shot, jobId: `shot-video:${shot}`, attempt: 1 }, async (tag) => {
    await gate();
    recordUsage(endpointUsageEntry({ endpointId: 'ep-a', modelId: 'm', media: 'video', durationSeconds: 4, tag }));
  });
  const a = film(1, 1);
  const b = film(2, 2);
  release.splice(0).forEach((go) => go());
  await Promise.all([a, b]);
  unsubscribe();
  const rows = seen.filter((entry) => entry.provider === 'custom');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => [r.sceneNumber, r.shot]).sort(), [[1, 1], [2, 2]]);
  assert.equal(appendUsageEntry([], rows[0]).length, 1);
});

test('a failed attempt of a custom endpoint engine is a custom row, an Auto pick with no engine is unknown, a local engine has none', () => {
  assert.equal(usageProviderForEngine('ep-veo-studio-hosted/veo-3.1-lite', undefined, false), 'custom');
  assert.equal(usageProviderForEngine('veo-3', 'gemini', false), 'gemini');
  assert.equal(usageProviderForEngine(undefined, undefined, true), 'unknown');
  assert.equal(usageProviderForEngine('whisper', 'local', false), undefined);
});
