import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIFT, DRIFT_NOTE, checkDrift, cosineSimilarity, describeDrift, judgeSimilarity } from './voiceDrift.ts';

/** A fingerprint made of a direction: voice 0 points one way, voice 1 another; `tilt` moves it toward the other. */
const vec = (voice: 'a' | 'b' | 'c', tilt = 0): number[] => {
  const base = { a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] }[voice];
  return base.map((value, i) => value + (i === (voice === 'a' ? 1 : 0) ? tilt : 0));
};
const clip = (id: string, voice: 'a' | 'b' | 'c', seconds = 4, group = '', tilt = 0) => ({ id, name: id, group, seconds, embedding: vec(voice, tilt) });

test('cosine similarity is 1 for the same direction, 0 for unrelated ones, and 0 for anything it cannot compare', () => {
  assert.equal(cosineSimilarity([1, 2, 3], [2, 4, 6]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], [-1, 0]), -1);
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 1]), 0);
});

test('a score is the same voice from 0.90, a different one under 0.80, and in between it is for the ear', () => {
  assert.equal(judgeSimilarity(0.97), 'same');
  assert.equal(judgeSimilarity(DRIFT.same), 'same');
  assert.equal(judgeSimilarity(0.89), 'check');
  assert.equal(judgeSimilarity(DRIFT.different), 'check');
  assert.equal(judgeSimilarity(0.79), 'different');
  assert.equal(judgeSimilarity(0.2), 'different');
});

test('clips of one voice are compared with the one most like the others, and an outlier is flagged', () => {
  const result = checkDrift([clip('1', 'a', 4, 'Ravi'), clip('2', 'a', 5, 'Ravi', 0.05), clip('3', 'a', 4, 'Ravi', 0.1), clip('4', 'b', 4, 'Ravi')]);
  assert.equal(result.rows.length, 4);
  const byId = Object.fromEntries(result.rows.map((row) => [row.id, row]));
  assert.equal(byId['2'].isReference, true, 'the middle one stands for the voice');
  assert.equal(byId['2'].verdict, 'reference');
  assert.equal(byId['2'].similarity, null);
  assert.equal(byId['1'].verdict, 'same');
  assert.equal(byId['3'].verdict, 'same');
  assert.equal(byId['4'].verdict, 'different');
  assert.ok((byId['4'].similarity as number) < DRIFT.different);
  assert.deepEqual(result.groups, [{ group: 'Ravi', referenceId: '2', clips: 4, same: 2, check: 0, different: 1, notJudged: 0 }]);
});

test('each speaker is checked against their own clips only', () => {
  const result = checkDrift([clip('r1', 'a', 4, 'Ravi'), clip('r2', 'a', 4, 'Ravi'), clip('m1', 'b', 4, 'Maya'), clip('m2', 'b', 4, 'Maya')]);
  assert.deepEqual(result.rows.map((row) => row.verdict), ['reference', 'same', 'reference', 'same'], 'with two clips the first of equal length is the reference');
  assert.equal(result.groups.length, 2);
  assert.ok(result.groups.every((group) => group.different === 0));
});

test('with two clips the longer one is the reference, being the surer fingerprint', () => {
  const result = checkDrift([clip('short', 'a', 2), clip('long', 'a', 9)]);
  assert.equal(result.rows.find((row) => row.id === 'long')?.isReference, true);
  assert.equal(result.rows.find((row) => row.id === 'short')?.verdict, 'same');
  assert.match(result.rows.find((row) => row.id === 'short')?.note || '', /less sure/);
});

test('a chosen reference clip is what every other clip is compared with, whoever it is meant to be', () => {
  const result = checkDrift([clip('ref', 'a', 6, 'x'), clip('one', 'a', 4, 'y'), clip('two', 'b', 4, 'z')], { referenceId: 'ref' });
  assert.deepEqual(result.rows.map((row) => row.verdict), ['reference', 'same', 'different']);
  assert.equal(result.referenceMissing, undefined);
});

test('a reference that cannot be used is said so and the clips fall back to each other', () => {
  const missing = checkDrift([clip('1', 'a'), clip('2', 'a')], { referenceId: 'nope' });
  assert.match(missing.referenceMissing || '', /no clip "nope"/);
  assert.equal(missing.rows.filter((row) => row.isReference).length, 1);
  const short = checkDrift([clip('ref', 'a', 0.8), clip('1', 'a'), clip('2', 'a')], { referenceId: 'ref' });
  assert.match(short.referenceMissing || '', /less than 1.5 s/);
  assert.equal(short.rows[0].verdict, 'too-short');
});

test('a clip with too little speech or no fingerprint is not judged, and a voice with one clip has nothing to be compared with', () => {
  const result = checkDrift([clip('a1', 'a'), clip('a2', 'a'), clip('tiny', 'a', 0.9), { id: 'none', group: '', seconds: 5, embedding: null }, clip('b1', 'b', 4, 'solo')]);
  const byId = Object.fromEntries(result.rows.map((row) => [row.id, row]));
  assert.equal(byId.tiny.verdict, 'too-short');
  assert.match(byId.tiny.note || '', /under 1.5 s/);
  assert.equal(byId.none.verdict, 'too-short');
  assert.match(byId.none.note || '', /No fingerprint/);
  assert.equal(byId.b1.verdict, 'alone');
  assert.equal(byId.b1.similarity, null);
  assert.equal(result.groups.find((group) => group.group === 'solo')?.referenceId, null);
});

test('a clip between the bands is to check, with a note', () => {
  // cos(a, a + 0.45 b) = 1 / sqrt(1 + 0.2025) = 0.912; with 0.6 it is 0.857
  const result = checkDrift([clip('r', 'a', 5), clip('mid', 'a', 5, '', 0.6)]);
  const mid = result.rows.find((row) => row.id === 'mid');
  assert.equal(mid?.verdict, 'check');
  assert.match(mid?.note || '', /listen/);
});

test('the summary says what was found in a sentence', () => {
  assert.equal(describeDrift(checkDrift([])), 'There are no clips to check.');
  assert.match(describeDrift(checkDrift([clip('1', 'a', 4, 'x')])), /each voice needs at least two clips/);
  const fine = describeDrift(checkDrift([clip('1', 'a'), clip('2', 'a'), clip('3', 'a')]));
  assert.equal(fine, '2 clips compared, none sounds like a different voice.');
  const drifted = describeDrift(checkDrift([clip('1', 'a'), clip('2', 'a'), clip('3', 'a'), clip('4', 'c'), clip('5', 'a', 0.5)]));
  assert.equal(drifted, '3 clips compared, 1 sounds like a different voice, 1 not judged.');
  assert.match(DRIFT_NOTE, /0\.9 or more/);
  assert.match(DRIFT_NOTE, /1\.5 s/);
});

// ---- a character's reference voice -----------------------------------------------------------------------------------------------------------

test('a group with a reference voice is compared with that, not with its own clips; one clip is enough', () => {
  const result = checkDrift(
    [clip('one', 'a', 4, 'Ravi'), clip('two', 'b', 4, 'Ravi'), clip('three', 'a', 4, 'Maya', 0.05)],
    { references: { Ravi: { name: 'Ravi', embedding: vec('a') } } },
  );
  const by = (id: string) => result.rows.find((row) => row.id === id)!;
  assert.deepEqual([by('one').verdict, by('one').similarity], ['same', 1], 'the first clip is the same voice as the reference');
  assert.equal(by('two').verdict, 'different', 'the second sounds like someone else than the reference');
  assert.equal(by('one').isReference, false, 'no clip of the group is the reference: it is kept elsewhere');
  const ravi = result.groups.find((group) => group.group === 'Ravi')!;
  assert.deepEqual([ravi.referenceId, ravi.fromReference, ravi.same, ravi.different], [null, 'Ravi', 1, 1]);
  const maya = result.groups.find((group) => group.group === 'Maya')!;
  assert.equal(maya.fromReference, undefined, 'a group without a reference is compared the usual way');
  assert.equal(by('three').verdict, 'alone', 'a lone clip of a group with no reference has nothing to compare with');
  const single = checkDrift([clip('only', 'a', 4, 'Ravi', 0.05)], { references: { Ravi: { name: 'Ravi', embedding: vec('a') } } });
  assert.equal(single.rows[0].verdict, 'same', 'one clip is judged against the reference');
});

test('a chosen reference clip wins over a character reference, and a reference of another size is not used', () => {
  const clips = [clip('x', 'a', 4, 'Ravi'), clip('y', 'b', 4, 'Ravi')];
  const chosen = checkDrift(clips, { referenceId: 'y', references: { Ravi: { name: 'Ravi', embedding: vec('a') } } });
  assert.equal(chosen.rows.find((row) => row.id === 'y')!.isReference, true);
  assert.equal(chosen.groups[0].fromReference, undefined);
  const wrongSize = checkDrift([clip('x', 'a', 4, 'Ravi')], { references: { Ravi: { name: 'Ravi', embedding: [1, 0] } } });
  assert.equal(wrongSize.rows[0].verdict, 'alone');
  assert.match(wrongSize.rows[0].note || '', /another fingerprint size/);
  const empty = checkDrift([clip('x', 'a', 4, 'Ravi'), clip('y', 'a', 4, 'Ravi')], { references: { Ravi: { name: 'Ravi', embedding: [] } } });
  assert.ok(empty.rows.some((row) => row.isReference), 'an empty reference is ignored and the group is compared the usual way');
});
