// APP-542: asking the speaker tools for a count the first pass did not reach must not run past the time the worker has.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fitSpeakerCount, COUNT_LADDER } = require('./local-voice-worker');

const segs = (n) => Array.from({ length: n }, (_, i) => ({ start: i, end: i + 1, speaker: i }));
/** A clock that moves by `passMs` for every pass of the fake clustering. */
const fake = (found, passMs) => {
  let t = 0; const tried = [];
  return { tried, now: () => t, runAt: (threshold) => { tried.push(threshold); t += passMs; return segs(found(threshold)); } };
};

test('a first pass that already has the asked count, or more, is kept and no pass is added', () => {
  const f = fake(() => 9, 50_000);
  assert.equal(fitSpeakerCount({ segments: segs(4), asked: 4, runAt: f.runAt, now: f.now }).segments.length, 4);
  assert.equal(fitSpeakerCount({ segments: segs(5), asked: 4, runAt: f.runAt, now: f.now }).segments.length, 5);
  assert.deepEqual(f.tried, []);
});

test('lower thresholds are tried one by one and the search ends at the pass that reaches the count', () => {
  const f = fake((threshold) => (threshold <= 0.4 ? 4 : 3), 1000);
  const out = fitSpeakerCount({ segments: segs(3), asked: 4, runAt: f.runAt, firstPassMs: 1000, now: f.now });
  assert.deepEqual(f.tried, [0.5, 0.45, 0.4]);
  assert.equal(out.segments.length, 4);
  assert.equal(out.stoppedEarly, false);
});

test('the best result with no more speakers than asked is kept when the count is never reached', () => {
  const f = fake((threshold) => (threshold < 0.3 ? 7 : 2), 1000);
  const out = fitSpeakerCount({ segments: segs(1), asked: 4, runAt: f.runAt, firstPassMs: 1000, now: f.now });
  assert.equal(out.segments.length, 2, '7 is more than asked and is not kept');
  assert.equal(f.tried.length, COUNT_LADDER.length);
  assert.equal(out.stoppedEarly, false);
});

test('APP-542: on a 100 s talk (50 s a pass, two minutes of time) the answer so far comes back instead of a timeout', () => {
  const f = fake(() => 3, 50_000);
  const out = fitSpeakerCount({ segments: segs(3), asked: 4, runAt: f.runAt, firstPassMs: 50_000, budgetMs: 100_000, now: f.now });
  assert.equal(out.stoppedEarly, true);
  assert.equal(out.segments.length, 3, 'what the first pass found is returned');
  assert.ok(f.now() + 50_000 <= 120_000, 'the passes that ran fit in the two minutes');
  assert.ok(f.tried.length <= 1, `at most one extra pass fits, ran ${f.tried.length}`);
});

test('with the longer allowance for a count (four passes) the ladder gets further and still stops before the time runs out', () => {
  const f = fake(() => 3, 50_000);
  const budget = 4 * 50_000 + 60_000 - 20_000; // what electron/local-speaker.js gives a 100 s talk when a count is asked
  const out = fitSpeakerCount({ segments: segs(3), asked: 4, runAt: f.runAt, firstPassMs: 50_000, budgetMs: budget, now: f.now });
  assert.equal(out.stoppedEarly, true);
  assert.ok(50_000 + f.now() <= budget, 'never past the budget');
  assert.ok(f.tried.length >= 2, 'more than one extra pass fits');
});
