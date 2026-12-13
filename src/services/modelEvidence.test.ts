import assert from 'node:assert/strict';
import test from 'node:test';
import { MODEL_CAPABILITY_RECORDS, type ModelCapabilityRecord } from './modelCapabilityRegistry.ts';
import {
  MODEL_EVIDENCE_LIMIT,
  MODEL_EVIDENCE_STORAGE_KEY,
  describeEvidenceEntry,
  describePaidCheckPrompt,
  getModelEvidenceHistory,
  isPaidCheckAllowed,
  legacyEvidenceEntry,
  readModelEvidence,
  recordModelEvidence,
  runModelCheck,
  summarizeModelEvidence,
  type ModelEvidenceEntry,
} from './modelEvidence.ts';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { data, getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; } };
};

const fakeRecord = (patch: Partial<ModelCapabilityRecord> = {}): ModelCapabilityRecord => ({
  key: 'fal:image:test', label: 'Test', provider: 'fal', media: 'image', tasks: ['text-to-image'], inputs: { prompt: true },
  status: 'integrated', verification: 'not-verified', availability: { kind: 'provider-configuration', providerSetting: 'fal' },
  entryPoints: ['image-workspace'], aliases: {}, ...patch,
});

test('an entry records date, provider, operation, output type, cost and kind', () => {
  const storage = memoryStorage();
  const store = recordModelEvidence('fal:image:test', { at: '2026-12-01T10:00:00Z', kind: 'sample-succeeded', provider: 'fal', operation: 'text-to-image', outputType: 'image', costUsd: 0.04 }, storage);
  const [entry] = store.byKey['fal:image:test'];
  assert.deepEqual(entry, { at: '2026-12-01T10:00:00Z', kind: 'sample-succeeded', provider: 'fal', operation: 'text-to-image', outputType: 'image', costUsd: 0.04, note: undefined, source: 'recorded' });
  assert.equal(describeEvidenceEntry(entry), '2026-12-01 · Successful sample · fal · text-to-image · image output · $0.040');
  assert.deepEqual(readModelEvidence(storage).byKey['fal:image:test'][0].costUsd, 0.04);
});

test('an unknown cost stays unknown and is never shown as free', () => {
  const store = recordModelEvidence('k', { kind: 'credentials-checked', provider: 'fal', operation: 'key check' }, memoryStorage());
  assert.equal(store.byKey.k[0].costUsd, null);
  assert.match(describeEvidenceEntry(store.byKey.k[0]), /cost not recorded/);
});

test('history keeps only the newest ten per model and leaves other models alone', () => {
  const storage = memoryStorage();
  recordModelEvidence('other', { at: '2026-01-01T00:00:00Z', kind: 'credentials-checked', provider: 'x', operation: 'key' }, storage);
  for (let day = 1; day <= 14; day += 1) {
    recordModelEvidence('k', { at: `2026-12-${String(day).padStart(2, '0')}T00:00:00Z`, kind: 'sample-succeeded', provider: 'fal', operation: 'text-to-image', outputType: 'image' }, storage);
  }
  const store = readModelEvidence(storage);
  assert.equal(store.byKey.k.length, MODEL_EVIDENCE_LIMIT);
  assert.equal(store.byKey.k[0].at.slice(0, 10), '2026-12-14');
  assert.equal(store.byKey.k.at(-1)!.at.slice(0, 10), '2026-12-05');
  assert.equal(store.byKey.other.length, 1);
});

test('reading tolerates broken, odd and older shapes without losing good entries', () => {
  assert.deepEqual(readModelEvidence(null), { version: 1, byKey: {} });
  assert.deepEqual(readModelEvidence(memoryStorage({ [MODEL_EVIDENCE_STORAGE_KEY]: '{nope' })), { version: 1, byKey: {} });
  const good = { at: '2026-11-01', kind: 'sample-succeeded', provider: 'fal', operation: 'text-to-image', outputType: 'image', costUsd: 0.1 };
  // older shape: a bare map, one object instead of a list, junk next to good data
  const old = readModelEvidence(memoryStorage({ [MODEL_EVIDENCE_STORAGE_KEY]: JSON.stringify({ a: good, b: [good, { kind: 'bogus' }, 7], c: 'text', version: 1 }) }));
  assert.equal(old.byKey.a.length, 1);
  assert.equal(old.byKey.b.length, 1);
  assert.equal(old.byKey.c, undefined);
  const odd = readModelEvidence(memoryStorage({ [MODEL_EVIDENCE_STORAGE_KEY]: JSON.stringify({ version: 1, byKey: { a: [{ ...good, costUsd: -3, outputType: 'hologram', extra: 'x' }] } }) }));
  assert.equal(odd.byKey.a[0].costUsd, null);
  assert.equal(odd.byKey.a[0].outputType, 'none');
  assert.equal('extra' in odd.byKey.a[0], false);
});

test('evidence written in code is migrated as the oldest entry with its real meaning', () => {
  const live = fakeRecord({ verification: 'live-output-verified', evidence: { checkedAt: '2026-11-11', entryPoint: 'image-workspace', source: 's', artifactChecks: ['real image'] } });
  const fixture = fakeRecord({ verification: 'fixture-verified', media: 'text', evidence: { checkedAt: '2026-11-20', entryPoint: 'settings', source: 's', artifactChecks: ['handshake'] } });
  assert.equal(legacyEvidenceEntry(live)?.kind, 'sample-succeeded');
  assert.equal(legacyEvidenceEntry(live)?.outputType, 'image');
  assert.equal(legacyEvidenceEntry(fixture)?.kind, 'fixture-tested');
  assert.equal(legacyEvidenceEntry(fakeRecord()), null);
  const storage = memoryStorage();
  recordModelEvidence(live.key, { at: '2026-12-02T00:00:00Z', kind: 'sample-failed', provider: 'fal', operation: 'text-to-image' }, storage);
  const history = getModelEvidenceHistory(live, readModelEvidence(storage));
  assert.deepEqual(history.map((entry) => entry.source), ['recorded', 'registry']);
  // every registry record that carries evidence yields one entry: nothing is dropped
  const withEvidence = MODEL_CAPABILITY_RECORDS.filter((record) => record.evidence);
  assert.ok(withEvidence.length > 0);
  for (const record of withEvidence) assert.equal(getModelEvidenceHistory(record, { version: 1, byKey: {} }).length, 1, record.key);
});

test('credentials checked is not a successful sample', () => {
  const entry = (kind: ModelEvidenceEntry['kind'], at: string): ModelEvidenceEntry => ({ at, kind, provider: 'fal', operation: 'x', outputType: kind === 'sample-succeeded' ? 'image' : 'none', costUsd: null, source: 'recorded' });
  assert.equal(summarizeModelEvidence([]).label, 'No checks recorded');
  const creds = summarizeModelEvidence([entry('credentials-checked', '2026-12-03')]);
  assert.equal(creds.sample, null);
  assert.equal(creds.label, 'Credentials checked 2026-12-03, no sample yet');
  assert.doesNotMatch(creds.label, /Successful sample/);
  const both = summarizeModelEvidence([entry('credentials-checked', '2026-12-04'), entry('sample-succeeded', '2026-12-03')]);
  assert.equal(both.label, 'Successful sample 2026-12-03');
  const failedAfter = summarizeModelEvidence([entry('sample-failed', '2026-12-05'), entry('sample-succeeded', '2026-12-03')]);
  assert.match(failedAfter.label, /last sample failed 2026-12-05/);
  assert.match(summarizeModelEvidence([entry('fixture-tested', '2026-12-03')]).label, /stand-in/);
});

test('a check that may cost money is blocked without an explicit opt-in naming the same cost', async () => {
  assert.equal(isPaidCheckAllowed(0.05), false);
  assert.equal(isPaidCheckAllowed(null), false);
  assert.equal(isPaidCheckAllowed(0.05, { confirmed: false, acknowledgedCostUsd: 0.05 }), false);
  assert.equal(isPaidCheckAllowed(0.05, { confirmed: true, acknowledgedCostUsd: 0.01 }), false);
  assert.equal(isPaidCheckAllowed(null, { confirmed: true, acknowledgedCostUsd: 0.05 }), false);
  assert.equal(isPaidCheckAllowed(0.05, { confirmed: true, acknowledgedCostUsd: 0.05 }), true);
  assert.equal(isPaidCheckAllowed(0), true);
  assert.match(describePaidCheckPrompt(0.05), /about \$0\.050/);
  assert.match(describePaidCheckPrompt(null), /not known/);
});

test('runModelCheck never calls the runner or records anything when blocked', async () => {
  const storage = memoryStorage();
  let calls = 0;
  const run = async () => { calls += 1; return { outputType: 'image' as const }; };
  const record = fakeRecord();
  for (const optIn of [undefined, { confirmed: false, acknowledgedCostUsd: 0.04 }, { confirmed: true, acknowledgedCostUsd: null }]) {
    const result = await runModelCheck({ record, operation: 'text-to-image', estimatedCostUsd: 0.04, optIn, run, storage });
    assert.equal(result.status, 'blocked');
  }
  assert.equal(calls, 0);
  assert.equal(storage.data[MODEL_EVIDENCE_STORAGE_KEY], undefined);
});

test('an opted-in check records a sample with its cost; a failure is recorded as a failure; a key check is not a sample', async () => {
  const storage = memoryStorage();
  const record = fakeRecord();
  const ok = await runModelCheck({ record, operation: 'text-to-image', estimatedCostUsd: 0.04, optIn: { confirmed: true, acknowledgedCostUsd: 0.04 }, run: async () => ({ outputType: 'image' }), storage });
  assert.equal(ok.status, 'recorded');
  assert.equal(ok.status === 'recorded' && ok.entry.kind, 'sample-succeeded');
  assert.equal(ok.status === 'recorded' && ok.entry.costUsd, 0.04);
  const bad = await runModelCheck({ record, operation: 'text-to-image', estimatedCostUsd: 0.04, optIn: { confirmed: true, acknowledgedCostUsd: 0.04 }, run: async () => { throw new Error('quota'); }, storage });
  assert.equal(bad.status === 'failed' && bad.entry.kind, 'sample-failed');
  const key = await runModelCheck({ record, operation: 'key check', estimatedCostUsd: 0, kind: 'credentials-checked', run: async () => ({ outputType: 'image' }), storage });
  assert.equal(key.status === 'recorded' && key.entry.kind, 'credentials-checked');
  assert.equal(key.status === 'recorded' && key.entry.outputType, 'none');
  assert.equal(readModelEvidence(storage).byKey[record.key].length, 3);
});
