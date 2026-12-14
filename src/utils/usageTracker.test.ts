import test from 'node:test';
import assert from 'node:assert/strict';

import { appendUsageEntry, applyUsageUpdate, knownUsageProvider, recordUsage, subscribeUsage, subscribeUsageUpdates, usageEntryKey, withUsageTag } from './usageTracker.ts';
import type { UsageEntry } from '../types.ts';

const base = { provider: 'fal' as const, model: 'fal-ai/x', kind: 'video' as const, units: 1, unitLabel: 'clip' as const };

test('a call that does not know the job records exactly what it always did (no extra keys)', () => {
  const entry = recordUsage({ ...base, note: 'old style' });
  assert.deepEqual(Object.keys(entry).sort(), ['createdAt', 'id', 'kind', 'model', 'note', 'provider', 'unitLabel', 'units']);
  assert.equal(JSON.stringify(entry).includes('jobId'), false);
});

test('identity fields are copied when given, and only those', () => {
  const entry = recordUsage({ ...base, sceneNumber: 3, shot: 2, jobId: 'job-1', attempt: 2, outcome: 'failed', basis: 'estimated' });
  assert.deepEqual([entry.sceneNumber, entry.shot, entry.jobId, entry.attempt, entry.outcome, entry.basis], [3, 2, 'job-1', 2, 'failed', 'estimated']);
  const partial = recordUsage({ ...base, jobId: 'job-2' });
  assert.deepEqual(Object.keys(partial).filter((k) => ['sceneNumber', 'shot', 'attempt', 'outcome', 'basis'].includes(k)), []);
});

test('one row per job attempt: the key needs a job id, the attempt defaults to 1, another provider is another job', () => {
  assert.equal(usageEntryKey({ provider: 'fal' }), null);
  assert.equal(usageEntryKey({ provider: 'fal', jobId: 'a' }), 'fal|a#1');
  assert.equal(usageEntryKey({ provider: 'fal', jobId: 'a', attempt: 1 }), usageEntryKey({ provider: 'fal', jobId: 'a' }));
  assert.notEqual(usageEntryKey({ provider: 'fal', jobId: 'a', attempt: 2 }), usageEntryKey({ provider: 'fal', jobId: 'a' }));
  assert.notEqual(usageEntryKey({ provider: 'replicate', jobId: 'a' }), usageEntryKey({ provider: 'fal', jobId: 'a' }));
});

test('plan 98 stage 2 gate: submit a job, replay its completion, retry it once: the ledger holds two attempts, one each', () => {
  let ledger: UsageEntry[] = [];
  const unsubscribe = subscribeUsage((entry) => { ledger = appendUsageEntry(ledger, entry); });
  try {
    recordUsage({ ...base, jobId: 'job-9', attempt: 1, outcome: 'succeeded', sceneNumber: 2, shot: 4 });
    recordUsage({ ...base, jobId: 'job-9', attempt: 1, outcome: 'succeeded', sceneNumber: 2, shot: 4 }); // the completion event arrives again
    recordUsage({ ...base, jobId: 'job-9', attempt: 2, outcome: 'succeeded', sceneNumber: 2, shot: 4 }); // a retry, billed again
  } finally { unsubscribe(); }
  assert.equal(ledger.length, 2);
  assert.deepEqual(ledger.map((entry) => entry.attempt), [1, 2]);
});

test('entries without a job id are always rows of their own, as before; a repeat returns the same list', () => {
  const a = recordUsage(base);
  const b = recordUsage(base);
  const two = appendUsageEntry(appendUsageEntry([], a), b);
  assert.equal(two.length, 2);
  const withJob = appendUsageEntry([], recordUsage({ ...base, jobId: 'j' }));
  const again = appendUsageEntry(withJob, recordUsage({ ...base, jobId: 'j' }));
  assert.equal(again, withJob, 'nothing was added, so the very same list comes back');
});

test('an old ledger (no identity fields) and a new one both survive save and reopen unchanged', () => {
  const old: UsageEntry[] = [{ id: 'u1', provider: 'fal', kind: 'image', units: 1, unitLabel: 'image', createdAt: '2026-12-01T00:00:00Z' }];
  assert.deepEqual(JSON.parse(JSON.stringify({ entries: old })), { entries: old });
  const fresh = recordUsage({ ...base, sceneNumber: 1, shot: 1, jobId: 'k', attempt: 1, outcome: 'succeeded', basis: 'estimated' });
  // Saved text is what counts: an explicit undefined (the note) is not saved, and every field that has a value comes back.
  const saved = JSON.stringify({ entries: [fresh] });
  assert.equal(JSON.stringify(JSON.parse(saved)), saved);
  assert.deepEqual(JSON.parse(saved).entries[0], { ...JSON.parse(JSON.stringify(fresh)) });
  assert.equal(JSON.parse(saved).entries[0].jobId, 'k');
  assert.equal(JSON.parse(saved).entries[0].outcome, 'succeeded');
  // A new entry next to an old one keeps both, and the old one gains nothing.
  const mixed = appendUsageEntry(old, fresh);
  assert.deepEqual(mixed[0], old[0]);
  assert.equal(mixed.length, 2);
});

// ---- Scene and shot claimed after the call (plan 98, stage 3) ----

/** What App.tsx does: add each entry (one row per attempt) and apply the tags a route claims afterwards. */
const ledger = () => {
  const state = { entries: [] as UsageEntry[] };
  const off1 = subscribeUsage((entry) => { state.entries = appendUsageEntry(state.entries, entry); });
  const off2 = subscribeUsageUpdates((id, patch) => { state.entries = applyUsageUpdate(state.entries, id, patch); });
  return { state, stop: () => { off1(); off2(); } };
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const tag = { sceneNumber: 2, shot: 5, jobId: 'shot-video:5:abc', attempt: 1 };
const hint = { provider: knownUsageProvider('fal'), model: 'seedance', kind: 'video' as const, unitLabel: 'clip' as const };

test('a call that is alone in flight gets its entries claimed: scene, shot, job, attempt and outcome; a second entry of the attempt has a numbered job id', async () => {
  const l = ledger();
  try {
    await withUsageTag(tag, async () => { recordUsage(base); await tick(); recordUsage({ ...base, provider: 'gemini', kind: 'analysis', unitLabel: 'request' }); }, hint);
  } finally { l.stop(); }
  assert.equal(l.state.entries.length, 2);
  assert.deepEqual(l.state.entries.map((e) => [e.sceneNumber, e.shot, e.jobId, e.attempt, e.outcome]), [[2, 5, 'shot-video:5:abc', 1, 'succeeded'], [2, 5, 'shot-video:5:abc+1', 1, 'succeeded']]);
});

test('two tagged calls in flight at once: an entry cannot be told apart, so it is left without a scene, never given the wrong one', async () => {
  const l = ledger();
  try {
    await Promise.all([
      withUsageTag({ ...tag, shot: 1, jobId: 'a' }, async () => { await tick(); recordUsage(base); await tick(); await tick(); }, hint),
      withUsageTag({ ...tag, shot: 2, jobId: 'b' }, async () => { await tick(); recordUsage(base); await tick(); await tick(); }, hint),
    ]);
  } finally { l.stop(); }
  assert.equal(l.state.entries.length, 2, 'both are still billed rows');
  for (const entry of l.state.entries) assert.equal(entry.shot, undefined, 'both were recorded while both calls were open');
});

test('an entry recorded while one call is alone is claimed even if another call finished just before; later calls work again', async () => {
  const l = ledger();
  try {
    await Promise.all([
      withUsageTag({ ...tag, shot: 1, jobId: 'a' }, async () => { await tick(); }, hint),
      withUsageTag({ ...tag, shot: 2, jobId: 'b' }, async () => { await tick(); await tick(); await tick(); recordUsage(base); }, hint),
    ]);
    await withUsageTag({ ...tag, shot: 3, jobId: 'c' }, async () => { recordUsage(base); }, hint);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => e.shot), [2, 3]);
});

test('a failed paid call with a known provider is recorded as a failed attempt with the shot; the error still reaches the caller', async () => {
  const l = ledger();
  try {
    await assert.rejects(withUsageTag(tag, async () => { throw new Error('provider said no'); }, hint), /provider said no/);
  } finally { l.stop(); }
  assert.equal(l.state.entries.length, 1);
  const [entry] = l.state.entries;
  assert.deepEqual([entry.outcome, entry.shot, entry.sceneNumber, entry.jobId, entry.provider], ['failed', 5, 2, 'shot-video:5:abc', 'fal']);
  assert.match(String(entry.note), /cost is not known/);
});

test('a cancel is recorded as cancelled; an unknown provider and work on this computer leave no row; a failed entry is never claimed by another call', async () => {
  const l = ledger();
  try {
    const abort = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    await assert.rejects(withUsageTag({ ...tag, jobId: 'x' }, async () => { throw abort; }, hint));
    await assert.rejects(withUsageTag({ ...tag, jobId: 'y' }, async () => { throw new Error('no'); }, { ...hint, provider: undefined }));
    await assert.rejects(withUsageTag({ ...tag, jobId: 'z' }, async () => { throw new Error('no'); }, { ...hint, provider: knownUsageProvider('local') }));
    // A failure recorded while another tagged call is alone in flight must not become that call's entry.
    await Promise.all([
      withUsageTag({ ...tag, shot: 8, jobId: 'long' }, async () => { await tick(); await tick(); await tick(); }, hint),
      assert.rejects(withUsageTag({ ...tag, shot: 9, jobId: 'short' }, async () => { await tick(); throw new Error('no'); }, hint)),
    ]);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.outcome, e.shot]), [['x', 'cancelled', 5], ['short', 'failed', 9]]);
});

test('the same attempt reported again is one row (replay), a later attempt of the job is its own row', async () => {
  const l = ledger();
  try {
    await withUsageTag(tag, async () => { recordUsage(base); }, hint);
    await withUsageTag(tag, async () => { recordUsage(base); }, hint);
    await withUsageTag({ ...tag, attempt: 2 }, async () => { recordUsage(base); }, hint);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => e.attempt), [1, 2]);
});

test('applying a tag: an unknown id changes nothing, and a tag that makes an entry a repeat of an attempt drops it', () => {
  const a = recordUsage({ ...base, jobId: 'j', attempt: 1 });
  const b = recordUsage(base);
  assert.equal(applyUsageUpdate([a, b], 'nope', { shot: 1 }).length, 2);
  assert.equal(applyUsageUpdate([a, b], b.id, { jobId: 'j', attempt: 1 }).length, 1);
  assert.equal(applyUsageUpdate([a, b], b.id, { shot: 4 })[1].shot, 4);
  assert.equal(knownUsageProvider('byteplus'), undefined);
  assert.equal(knownUsageProvider('fal'), 'fal');
});

// ---- Explicit tag handed to the call, and the Auto failure (plan 98 follow-up: APP-820, APP-821) ----

import { summarizeUsage } from './usageCost.ts';
import { usageFields, usageProviderForFailure } from './usageTracker.ts';

test('usageFields: no tag gives no keys; a tag gives its identity fields and no undefined ones', () => {
  assert.deepEqual(usageFields(undefined), {});
  assert.deepEqual(usageFields({ jobId: 'j', attempt: 2 }), { jobId: 'j', attempt: 2 });
  assert.deepEqual(Object.keys(usageFields({ sceneNumber: 3, shot: 4, jobId: 'j', attempt: 1 })).sort(), ['attempt', 'jobId', 'sceneNumber', 'shot']);
});

test('two calls on the same provider at once: a service that was handed the tag records its own scene and shot, so both are right', async () => {
  const l = ledger();
  try {
    // Both calls are open together and both entries are recorded while both are open: claim-after-the-call could not tell them apart.
    await Promise.all([
      withUsageTag({ ...tag, shot: 1, jobId: 'a' }, async (usage) => { await tick(); recordUsage({ ...base, ...usageFields(usage) }); await tick(); await tick(); }, hint),
      withUsageTag({ ...tag, shot: 2, sceneNumber: 7, jobId: 'b' }, async (usage) => { await tick(); recordUsage({ ...base, ...usageFields(usage) }); await tick(); await tick(); }, hint),
    ]);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.sceneNumber, e.shot, e.outcome]), [['a', 2, 1, 'succeeded'], ['b', 7, 2, 'succeeded']]);
});

test('never a guess: an entry with no tag that is recorded while two calls are open stays without a scene, next to entries that name their own', async () => {
  const l = ledger();
  try {
    await Promise.all([
      withUsageTag({ ...tag, shot: 1, jobId: 'a' }, async (usage) => { await tick(); recordUsage({ ...base, ...usageFields(usage) }); recordUsage({ ...base, note: 'service that was not handed the tag' }); await tick(); await tick(); }, hint),
      withUsageTag({ ...tag, shot: 2, jobId: 'b' }, async () => { await tick(); await tick(); await tick(); }, hint),
    ]);
  } finally { l.stop(); }
  assert.equal(l.state.entries.length, 2);
  assert.deepEqual(l.state.entries.map((e) => [e.shot, e.jobId]), [[1, 'a'], [undefined, undefined]]);
});

test('an entry that names a job no open call has is attributed to nobody, even while a different call is alone in flight', async () => {
  const l = ledger();
  try {
    await withUsageTag({ ...tag, jobId: 'mine' }, async () => { recordUsage({ ...base, jobId: 'someone-else', sceneNumber: 9, shot: 9 }); }, hint);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.sceneNumber, e.shot, e.outcome]), [['someone-else', 9, 9, undefined]]);
});

test('explicit and claimed entries of one attempt keep their own keys (the claimed one is numbered after the explicit one)', async () => {
  const l = ledger();
  try {
    await withUsageTag(tag, async (usage) => { recordUsage({ ...base, ...usageFields(usage) }); recordUsage({ ...base, provider: 'gemini', kind: 'analysis', unitLabel: 'request' }); }, hint);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.outcome]), [['shot-video:5:abc', 'succeeded'], ['shot-video:5:abc+1', 'succeeded']]);
});

test('an attempt that recorded its own entry and then failed leaves that entry as pending, and no second failure row', async () => {
  const l = ledger();
  try {
    await assert.rejects(withUsageTag(tag, async (usage) => { recordUsage({ ...base, ...usageFields(usage) }); throw new Error('lost the file afterwards'); }, hint));
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.outcome]), [['shot-video:5:abc', 'failed']]);
});

test('a hint can be a function, evaluated when the attempt has failed (the engine is only known once the attempt has started)', async () => {
  const l = ledger();
  let picked: string | undefined;
  try {
    await assert.rejects(withUsageTag(tag, async () => { picked = 'seedance'; throw new Error('no'); }, () => ({ provider: knownUsageProvider('fal'), model: picked, kind: 'video', unitLabel: 'clip' })));
    // A hint function that itself throws never hides the real error and records nothing.
    await assert.rejects(withUsageTag({ ...tag, jobId: 'k' }, async () => { throw new Error('real error'); }, () => { throw new Error('hint broke'); }), /real error/);
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.model, e.provider, e.outcome]), [['shot-video:5:abc', 'seedance', 'fal', 'failed']]);
});

test('provider for a failed attempt: a known one is used, local gives no row, an unknown name gives none unless the engine was an Auto choice', () => {
  assert.equal(usageProviderForFailure('fal', false), 'fal');
  assert.equal(usageProviderForFailure('fal', true), 'fal');
  assert.equal(usageProviderForFailure('local', false), undefined);
  assert.equal(usageProviderForFailure('local', true), undefined, 'an engine picked on this computer has no bill');
  assert.equal(usageProviderForFailure('byteplus', false), undefined);
  assert.equal(usageProviderForFailure(undefined, false), undefined);
  assert.equal(usageProviderForFailure('byteplus', true), 'unknown');
  assert.equal(usageProviderForFailure(undefined, true), 'unknown');
});

test('a failed Auto attempt is still a row: the picked engine when it is known, "unknown" when it is not, never priced and never dropped', async () => {
  const l = ledger();
  let picked: string | undefined;
  const auto = () => ({
    provider: usageProviderForFailure(picked === 'seedance' ? 'fal' : undefined, true),
    model: picked, kind: 'video' as const, unitLabel: 'clip' as const,
  });
  try {
    picked = 'seedance';
    await assert.rejects(withUsageTag({ ...tag, jobId: 'a' }, async () => { throw new Error('no'); }, auto));
    picked = undefined; // the pass failed before an engine was picked
    await assert.rejects(withUsageTag({ ...tag, jobId: 'b' }, async () => { throw new Error('no'); }, () => ({ ...auto(), model: undefined })));
  } finally { l.stop(); }
  assert.deepEqual(l.state.entries.map((e) => [e.jobId, e.provider, e.model, e.outcome, e.sceneNumber, e.shot]), [['a', 'fal', 'seedance', 'failed', 2, 5], ['b', 'unknown', undefined, 'failed', 2, 5]]);
  const summary = summarizeUsage(l.state.entries, [{ id: 'r', provider: 'fal', kind: 'video', unitCost: 0.1, unitLabel: 'clip' }]);
  assert.equal(summary.pendingAttempts, 2);
  assert.equal(summary.lines.length, 0, 'a pending attempt is in no line');
  assert.equal(summary.pricedTotal, 0);
  assert.equal(summary.partial, true, 'the total says it is partial, it does not show a complete 0');
});

test('an old ledger and a ledger with the unknown provider both survive save and reopen unchanged', () => {
  const entries: UsageEntry[] = [
    { id: 'o', provider: 'fal', kind: 'video', units: 5, unitLabel: 'second', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'u', provider: 'unknown', kind: 'video', units: 1, unitLabel: 'clip', createdAt: '2026-12-14T00:00:00.000Z', outcome: 'failed', jobId: 'j', attempt: 1 },
  ];
  assert.deepEqual(JSON.parse(JSON.stringify({ entries })).entries, entries);
});
