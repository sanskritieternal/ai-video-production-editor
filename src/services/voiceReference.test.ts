import test from 'node:test';
import assert from 'node:assert/strict';
import { REFERENCE_MIN_SECONDS, compareWithReference, describeReference, makeReference, sanitizeReference, stopsTheRun, stoppedLineMessage } from './voiceReference.ts';

const print = (seed: number, size = 512): number[] => Array.from({ length: size }, (_, i) => Math.sin(i * 0.37 + seed) + Math.cos(i * 0.011 * (seed + 1)));
const noisy = (base: number[], amount: number, seed = 1): number[] => base.map((v, i) => v + amount * Math.sin(i * 12.9898 * seed));

test('a reference keeps the fingerprint to four places and a label, never more than it needs', () => {
  const made = makeReference({ embedding: print(1), seconds: 6.04, label: '  Ravi   line 3 ' }, '2026-11-27T10:00:00.000Z');
  assert.equal(made.ok, true);
  if (!made.ok) return;
  assert.equal(made.reference.embedding.length, 512);
  assert.ok(made.reference.embedding.every((n) => Number.isFinite(n) && Math.abs(n * 10000 - Math.round(n * 10000)) < 1e-6), 'four places');
  assert.deepEqual([made.reference.seconds, made.reference.label, made.reference.at], [6, 'Ravi line 3', '2026-11-27T10:00:00.000Z']);
  assert.equal(describeReference(made.reference), 'Ravi line 3, 6 s of speech, kept 2026-11-27');
  const typed = makeReference({ embedding: Float32Array.from(print(2)), seconds: 5, label: '' });
  assert.equal(typed.ok && typed.reference.label, 'a clip', 'a fingerprint from the speaker model (a Float32Array) is read, and an empty label gets a name');
});

test('a clip that cannot stand for a voice is refused with a sentence', () => {
  const short = makeReference({ embedding: print(1), seconds: 2, label: 'x' });
  assert.equal(short.ok, false);
  assert.match(!short.ok ? short.message : '', new RegExp(`at least ${REFERENCE_MIN_SECONDS} s`));
  assert.equal(makeReference({ embedding: null, seconds: 9, label: 'x' }).ok, false);
  assert.equal(makeReference({ embedding: [], seconds: 9, label: 'x' }).ok, false);
  assert.equal(makeReference({ embedding: print(1, 8), seconds: 9, label: 'x' }).ok, false, 'too few numbers to be a fingerprint');
  assert.equal(makeReference({ embedding: new Array(512).fill(0), seconds: 9, label: 'x' }).ok, false, 'all zeros is no voice');
  assert.equal(makeReference({ embedding: [...print(1).slice(1), Number.NaN], seconds: 9, label: 'x' }).ok, false);
  assert.equal(makeReference({ embedding: print(1), seconds: Number.NaN, label: 'x' }).ok, false);
});

test('a reference read from a saved project is checked and cleaned', () => {
  const made = makeReference({ embedding: print(3), seconds: 8, label: 'actor' }, '2026-11-27T10:00:00.000Z');
  assert.ok(made.ok);
  if (!made.ok) return;
  assert.deepEqual(sanitizeReference(JSON.parse(JSON.stringify(made.reference))), made.reference, 'survives being saved as JSON');
  assert.equal(sanitizeReference(null), undefined);
  assert.equal(sanitizeReference('x'), undefined);
  assert.equal(sanitizeReference({ embedding: 'nope', seconds: 5 }), undefined);
  assert.equal(sanitizeReference({ embedding: [1, 2, 3], seconds: 5 }), undefined, 'too short to be a fingerprint');
  assert.equal(sanitizeReference({ embedding: Array.from({ length: 5000 }, () => 1), seconds: 5 }), undefined, 'far too long');
  assert.equal(sanitizeReference({ embedding: [...print(1).slice(1), 'x'], seconds: 5 }), undefined);
  const odd = sanitizeReference({ embedding: print(4), seconds: 'long', label: 7, at: { no: 1 } });
  assert.deepEqual([odd?.seconds, odd?.label, odd?.at], [0, 'a clip', new Date(0).toISOString()], 'wrong field types are replaced, not trusted');
  assert.equal(sanitizeReference({ embedding: print(4), seconds: 99999 })?.seconds, 3600);
});

test('a new line is the same voice, a voice to listen to, or a different one, by the drift bands', () => {
  const made = makeReference({ embedding: print(1), seconds: 8, label: 'ref' });
  assert.ok(made.ok);
  if (!made.ok) return;
  const reference = made.reference;
  const same = compareWithReference(reference, noisy(print(1), 0.05), 5);
  assert.equal(same.verdict, 'same');
  assert.ok((same.similarity ?? 0) >= 0.9);
  assert.equal(stopsTheRun(same), false);
  const other = compareWithReference(reference, print(9), 5);
  assert.equal(other.verdict, 'different');
  assert.ok((other.similarity ?? 1) < 0.8);
  assert.equal(stopsTheRun(other), true, 'a different voice stops the run');
  // somewhere between: build a vector with a cosine of about 0.85
  const a = print(1);
  const b = print(9);
  const mixed = a.map((v, i) => 0.85 * v + 0.55 * b[i]);
  const middle = compareWithReference(reference, mixed, 5);
  assert.ok((middle.similarity ?? 0) >= 0.8 && (middle.similarity ?? 1) < 0.9, `similarity ${middle.similarity}`);
  assert.equal(middle.verdict, 'check');
  assert.match(middle.note || '', /listen/);
  assert.equal(stopsTheRun(middle), false, 'a line to listen to is flagged but does not stop the run');
});

test('a line with too little speech, no fingerprint or another fingerprint size is not judged', () => {
  const made = makeReference({ embedding: print(1), seconds: 8, label: 'ref' });
  assert.ok(made.ok);
  if (!made.ok) return;
  const short = compareWithReference(made.reference, print(1), 1.2);
  assert.deepEqual([short.verdict, short.similarity], ['too-short', null]);
  assert.match(short.note || '', /1\.5 s/);
  assert.equal(compareWithReference(made.reference, null, 5).verdict, 'too-short');
  assert.equal(compareWithReference(made.reference, [], 5).verdict, 'too-short');
  const size = compareWithReference(made.reference, print(1, 256), 5);
  assert.deepEqual([size.verdict, size.similarity], ['not-comparable', null]);
  assert.equal(stopsTheRun(size), false, 'what was not judged does not stop a run');
  assert.match(compareWithReference(made.reference, print(1), 2.4).note || '', /less sure/);
});

test('the sentence for a stopped line says what was and was not done', () => {
  const sentence = stoppedLineMessage('Ravi', { verdict: 'different', similarity: 0.62 });
  assert.match(sentence, /Ravi/);
  assert.match(sentence, /0\.62/);
  assert.match(sentence, /not placed on the Timeline/);
  assert.match(sentence, /waiting for you/);
});

// ---- a new line is judged against the reference, and only a different voice stops it ------------------------------------------------------------

import { judgeNewLine } from './voiceReference.ts';

const runnerFor = (over: Record<string, unknown> = {}) => ({
  status: async () => ({ available: true, installed: true }),
  lineCheck: async () => ({ verdict: 'same' as const, similarity: 0.94 }),
  ...over,
}) as any;
const KEPT = { embedding: print(1), seconds: 8, label: 'Ravi, the actor', at: '2026-11-27T10:00:00.000Z' };

test('a line that sounds like a different voice is stopped, with a sentence for the person, unless a person listened and said to place it', async () => {
  const compared: unknown[] = [];
  const runner = runnerFor({ lineCheck: async (item: unknown, reference: any) => { compared.push([item, reference.label]); return { verdict: 'different', similarity: 0.62 }; } });
  const stopped = await judgeNewLine(runner, 'the-clip', KEPT, 'Ravi Sharma');
  assert.equal(stopped.stop, true);
  assert.deepEqual(stopped.info, { referenceCheck: { verdict: 'different', similarity: 0.62 } });
  assert.match(String(stopped.message), /different voice than Ravi Sharma's reference \(similarity 0.62/);
  assert.match(String(stopped.message), /not placed on the Timeline/);
  assert.deepEqual(compared, [['the-clip', 'Ravi, the actor']]);
  const forced = await judgeNewLine(runner, 'the-clip', KEPT, 'Ravi Sharma', { ignore: true });
  assert.equal(forced.stop, false);
  assert.equal((forced.info.referenceCheck as any).verdict, 'different', 'the verdict is still reported');
  assert.equal(forced.message, undefined);
});

test('the same voice, a voice to listen to, or a line that could not be judged is not stopped', async () => {
  const same = await judgeNewLine(runnerFor(), 'c', KEPT, 'Ravi');
  assert.deepEqual([same.stop, same.info], [false, { referenceCheck: { verdict: 'same', similarity: 0.94 } }]);
  const listen = await judgeNewLine(runnerFor({ lineCheck: async () => ({ verdict: 'check', similarity: 0.85, note: 'Between the same voice and a different one: listen to it.' }) }), 'c', KEPT, 'Ravi');
  assert.equal(listen.stop, false, 'a line to listen to is flagged but does not stop a run');
  assert.match(String(listen.info.referenceCheck?.note), /listen/);
  const short = await judgeNewLine(runnerFor({ lineCheck: async () => ({ verdict: 'too-short', similarity: null, note: 'Only 0.9 s of speech' }) }), 'c', KEPT, 'Ravi');
  assert.equal(short.stop, false, 'what was not judged does not stop a run');
});

test('a comparison that cannot be made is reported and never throws: a missing tool does not stop a run', async () => {
  const notInstalled = await judgeNewLine(runnerFor({ status: async () => ({ available: true, installed: false }) }), 'c', KEPT, 'Ravi');
  assert.equal(notInstalled.stop, false);
  assert.match(String(notInstalled.info.referenceCheck?.skipped), /not compared with the reference voice.*not installed/);
  const noApp = await judgeNewLine(runnerFor({ status: async () => ({ available: false, installed: false }) }), 'c', KEPT, 'Ravi');
  assert.match(String(noApp.info.referenceCheck?.skipped), /desktop app/);
  const broke = await judgeNewLine(runnerFor({ lineCheck: async () => { throw new Error('the worker stopped'); } }), 'c', KEPT, 'Ravi');
  assert.equal(broke.stop, false);
  assert.match(String(broke.info.referenceCheck?.skipped), /the worker stopped/);
  const statusBroke = await judgeNewLine(runnerFor({ status: async () => { throw new Error('no answer'); } }), 'c', KEPT, 'Ravi');
  assert.match(String(statusBroke.info.referenceCheck?.skipped), /no answer/);
});
