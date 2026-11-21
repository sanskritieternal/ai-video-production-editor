import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDubScript, describeDubPlacement, languageFromCode, planDubPlacements, scopeToClip, segmentTranscript, speakerLabels,
} from './voiceDub.ts';

type W = { text: string; start: number; end: number; speakerId?: string };
const w = (text: string, start: number, end: number, speakerId?: string): W => ({ text, start, end, ...(speakerId ? { speakerId } : {}) });

test('short sentences of one speaker are grouped, and a change of speaker ends the line', () => {
  const lines = segmentTranscript([
    w('Hello', 0, 0.4, 'a'), w('there.', 0.45, 1, 'a'), w('How', 1.2, 1.4, 'a'), w('are', 1.45, 1.6, 'a'), w('you?', 1.65, 2.6, 'a'),
    w('I', 2.9, 3, 'b'), w('am', 3.05, 3.2, 'b'), w('fine.', 3.25, 3.9, 'b'),
  ]);
  assert.equal(lines.length, 2);
  assert.deepEqual([lines[0].speakerId, lines[0].start, lines[0].end, lines[0].text], ['a', 0, 2.6, 'Hello there. How are you?']);
  assert.deepEqual([lines[1].speakerId, lines[1].text, lines[1].index], ['b', 'I am fine.', 1]);
});

test('a long silence ends a line, and a sentence end ends one once it is long enough', () => {
  const pause = segmentTranscript([w('One', 0, 0.5), w('two', 0.6, 1), w('three', 2.2, 2.6)]);
  assert.deepEqual(pause.map((line) => line.text), ['One two', 'three']);
  const sentences = segmentTranscript([
    w('First', 0, 1), w('sentence', 1.05, 2), w('here.', 2.05, 3.2), w('Second', 3.25, 4), w('one', 4.05, 5), w('now.', 5.05, 6),
  ]);
  assert.deepEqual(sentences.map((line) => line.text), ['First sentence here.', 'Second one now.']);
});

test('a line with no break is cut at a comma after 12 seconds and at the next word after 16', () => {
  const run = (count: number, withComma: boolean) => Array.from({ length: count }, (_, i) => w(withComma && i === 13 ? 'well,' : `w${i}`, i, i + 0.9));
  const soft = segmentTranscript(run(20, true));
  assert.equal(soft.length, 2);
  assert.ok(soft[0].text.endsWith('well,'));
  const hard = segmentTranscript(run(25, false));
  assert.ok(hard.every((line) => line.end - line.start <= 16.001), JSON.stringify(hard.map((line) => line.end - line.start)));
  assert.ok(hard.length >= 2);
});

test('words out of order, empty or broken are tidied, and a missing speaker is its own', () => {
  const lines = segmentTranscript([w('b.', 1, 1.5), w('a', 0, 0.5), w('', 2, 2.5), { text: 'x', start: NaN, end: 1 } as W, w('c', 1.6, 2, 'z')]);
  assert.deepEqual(lines.map((line) => [line.speakerId, line.text]), [[null, 'a b.'], ['z', 'c']]);
  assert.deepEqual(segmentTranscript([]), []);
});

test('speakers are named Speaker 1, Speaker 2 in order of appearance, and a lone speaker has no name', () => {
  const two = segmentTranscript([w('Hi.', 0, 1, 'x'), w('Yes.', 1.1, 2, 'y'), w('Ok.', 2.1, 3, 'x')]);
  assert.deepEqual([...speakerLabels(two).entries()], [['x', 'Speaker 1'], ['y', 'Speaker 2']]);
  const one = segmentTranscript([w('Hi.', 0, 1, 'x'), w('Yes.', 3, 4, 'x')]);
  assert.deepEqual([...speakerLabels(one).entries()], [['x', null]]);
  assert.deepEqual([...speakerLabels(segmentTranscript([w('Hi.', 0, 1)])).entries()], []);
});

test('the words of a trimmed clip are cut to the part that plays and moved to timeline times', () => {
  const words = [w('early', 0, 1), w('edge', 4.5, 6), w('inside', 10, 11), w('late', 16, 17)];
  const none = scopeToClip(words, null);
  assert.deepEqual([none.origin, none.onTimeline, none.words.length], [0, false, 4]);
  const scoped = scopeToClip(words, { start: 20, sourceIn: 5, sourceOut: 15, speed: 1 });
  assert.deepEqual(scoped.words.map((word) => [word.text, word.start, word.end]), [['edge', 0, 1], ['inside', 5, 6]]);
  assert.deepEqual([scoped.origin, scoped.onTimeline], [20, true]);
  const fast = scopeToClip(words, { start: 0, sourceIn: 5, sourceOut: 15, speed: 2 });
  assert.deepEqual(fast.words.map((word) => [word.start, word.end]), [[0, 0.5], [2.5, 3]]);
  assert.equal(scopeToClip(words, { start: 3 }).words.length, 4);
});

test('a language code from a transcription is one of ours, or nothing', () => {
  assert.equal(languageFromCode('eng'), 'en');
  assert.equal(languageFromCode('HIN'), 'hi');
  assert.equal(languageFromCode('guj'), 'gu');
  assert.equal(languageFromCode('de'), 'de');
  assert.equal(languageFromCode('en-US'), 'en');
  assert.equal(languageFromCode('zzz'), undefined);
  assert.equal(languageFromCode(''), undefined);
  assert.equal(languageFromCode(undefined), undefined);
});

test('the dub script has one line per transcript line, with the name written before it, and remembers each slot', () => {
  const lines = segmentTranscript([w('Hello.', 0, 1, 'x'), w('Yes\nplease.', 1.2, 2.5, 'y'), w('Bye.', 3, 3.6, 'x')]);
  const script = buildDubScript(lines, { y: 'Meera' });
  assert.equal(script.text, 'Speaker 1: Hello.\nMeera: Yes please.\nSpeaker 1: Bye.');
  assert.deepEqual(script.slots.map((slot) => [slot.lineIndex, slot.start, slot.end, slot.speaker]), [[0, 0, 1, 'Speaker 1'], [1, 1.2, 2.5, 'Meera'], [2, 3, 3.6, 'Speaker 1']]);
  assert.equal(script.slots[1].source, 'Meera: Yes please.');
  const lone = buildDubScript(segmentTranscript([w('Just words.', 0, 2, 'x')]));
  assert.equal(lone.text, 'Just words.');
  assert.equal(lone.slots[0].speaker, null);
  assert.equal(buildDubScript(segmentTranscript([w('A.', 0, 1, 'x'), w('B.', 2, 3, 'y')]), { x: ' ' }).text, 'Speaker 1: A.\nSpeaker 2: B.', 'a blank name is the default one');
});

test('voiced lines start where the originals started, on the track of their speaker, with a verdict against the slot', () => {
  const script = buildDubScript(segmentTranscript([w('Hello.', 0, 2, 'x'), w('Yes.', 3, 5, 'y'), w('Ok.', 6, 8, 'x')]));
  const placements = planDubPlacements([
    { slot: script.slots[0], speaker: 'Ravi', clipSeconds: 1.8 },
    { slot: script.slots[1], speaker: 'Meera', clipSeconds: 3.5 },
    { slot: script.slots[2], speaker: 'Ravi', clipSeconds: 2.3 },
  ], 10);
  assert.deepEqual(placements.map((p) => [p.start, p.end, p.track]), [[10, 11.8, 'Ravi'], [13, 16.5, 'Meera'], [16, 18.3, 'Ravi']]);
  assert.deepEqual(placements.map((p) => p.fit.level), ['fits', 'long', 'tight']);
  assert.deepEqual(placements.map((p) => p.overBy), [0, 1.5, 0.3]);
  assert.equal(planDubPlacements([{ slot: script.slots[0], speaker: null, clipSeconds: 1 }], 0)[0].track, 'Voice');
});

test('the sentence about a placement counts lines, tracks, lines that run over and lines without a clip', () => {
  const script = buildDubScript(segmentTranscript([w('Hello.', 0, 2, 'x'), w('Yes.', 3, 5, 'y')]));
  const placements = planDubPlacements([{ slot: script.slots[0], speaker: 'Ravi', clipSeconds: 2 }, { slot: script.slots[1], speaker: 'Meera', clipSeconds: 3.5 }], 0);
  assert.equal(describeDubPlacement(placements), '2 lines placed at the times of the originals on 2 tracks (Ravi, Meera); 1 runs well over its slot.');
  assert.equal(describeDubPlacement(placements.slice(0, 1), 2), '1 line placed at the times of the originals on 1 track (Ravi); 2 lines have no voice clip yet.');
});

test("the original file's time is the in point plus the slot time times the speed", async () => {
  const { toSourceTime } = await import('./voiceDub.ts');
  assert.equal(toSourceTime(4), 4);
  assert.equal(toSourceTime(4, { sourceIn: 10 }), 14);
  assert.equal(toSourceTime(4, { sourceIn: 10, speed: 2 }), 18);
});

const slot = (lineIndex: number, speaker: string, start: number, end: number) => ({ lineIndex, speaker, start, end, source: `${speaker}: line ${lineIndex}` });

test("a speaker's lines are chosen longest first, skipping short ones and ones another speaker talks over, in the order they were said", async () => {
  const { planSpeakerSamples } = await import('./voiceDub.ts');
  const plans = planSpeakerSamples([
    slot(0, 'Ravi', 0, 4), slot(1, 'Meera', 4.5, 9), slot(2, 'Ravi', 10, 11), slot(3, 'Ravi', 12, 20), slot(4, 'Meera', 18, 22), slot(5, 'Ravi', 23, 27),
  ]);
  const ravi = plans.find((plan) => plan.speaker === 'Ravi')!;
  assert.deepEqual(ravi.ranges.map((range) => range.lineIndex), [0, 5], 'line 2 is too short and line 3 is talked over by Meera');
  assert.equal(ravi.skippedShort, 1);
  assert.equal(ravi.skippedOverlap, 1);
  assert.equal(ravi.lines, 2);
  const meera = plans.find((plan) => plan.speaker === 'Meera')!;
  assert.deepEqual(meera.ranges.map((range) => range.lineIndex), [1], 'line 4 starts while Ravi is still speaking');
  assert.equal(meera.skippedOverlap, 1);
  assert.deepEqual(plans.map((plan) => plan.speaker), ['Ravi', 'Meera']);
});

test("a little air is kept around each line, never into the next speaker, and times are the original file's", async () => {
  const { planSpeakerSamples } = await import('./voiceDub.ts');
  const [ravi] = planSpeakerSamples([slot(0, 'Ravi', 5, 9), slot(1, 'Meera', 9.1, 12)], { sourceIn: 100 });
  assert.equal(ravi.ranges[0].start, 104.92);
  assert.equal(ravi.ranges[0].end, 109.05, 'only half of the 0.1 s gap to Meera is used');
  const [first] = planSpeakerSamples([slot(0, 'Ravi', 0, 3)]);
  assert.equal(first.ranges[0].start, 0, 'nothing before the start of the clip');
  const [capped] = planSpeakerSamples([slot(0, 'Ravi', 1, 4)], {}, 3.5);
  assert.equal(capped.ranges[0].end, 3.5, 'nothing past the end of the file');
});

test('a speaker gets about a minute at most, in at most ten clips, and a very long line is used for its first 20 seconds', async () => {
  const { planSpeakerSamples, SAMPLE_PICK } = await import('./voiceDub.ts');
  const many = Array.from({ length: 30 }, (_, i) => slot(i, 'Ravi', i * 10, i * 10 + 8));
  const [plan] = planSpeakerSamples(many);
  assert.ok(plan.ranges.length <= SAMPLE_PICK.maxClips);
  assert.ok(plan.seconds <= 90 && plan.seconds >= 60, String(plan.seconds));
  const [long] = planSpeakerSamples([slot(0, 'Ravi', 0, 50)]);
  assert.ok(long.ranges[0].end - long.ranges[0].start <= 20.1);
});

test('too little speech is said so, and lines without a name are never used', async () => {
  const { planSpeakerSamples, describeSamplePlan } = await import('./voiceDub.ts');
  const plans = planSpeakerSamples([slot(0, 'Ravi', 0, 3), { lineIndex: 1, speaker: null, start: 4, end: 9, source: 'Narration.' }]);
  assert.equal(plans.length, 1);
  assert.equal(plans[0].enough, false);
  assert.match(describeSamplePlan(plans[0]), /1 line, 3 s of clean speech: that is short/);
  const none = planSpeakerSamples([slot(0, 'Ravi', 0, 1)])[0];
  assert.equal(none.lines, 0);
  assert.match(describeSamplePlan(none), /No clean line to learn from \(1 too short\)/);
  const good = planSpeakerSamples(Array.from({ length: 4 }, (_, i) => slot(i, 'Ravi', i * 10, i * 10 + 6)))[0];
  assert.equal(good.enough, true);
  assert.equal(describeSamplePlan(good), '4 lines, 25 s of clean speech');
});

test('a dub line whose clip has no usable length is placed with no length, never with NaN or Infinity', async () => {
  const { planDubPlacements } = await import('./voiceDub.ts');
  const slot = { lineIndex: 0, start: 2, end: 4, source: 'Hello', speakerId: null, speaker: null };
  for (const clipSeconds of [Number.NaN, Number.POSITIVE_INFINITY, -2, undefined as unknown as number]) {
    const [placement] = planDubPlacements([{ slot, speaker: null, clipSeconds }], 10);
    assert.deepEqual([placement.start, placement.end, placement.overBy], [12, 12, 0], String(clipSeconds));
  }
  const [normal] = planDubPlacements([{ slot, speaker: null, clipSeconds: 3 }], Number.NaN);
  assert.deepEqual([normal.start, normal.end, normal.overBy], [2, 5, 1]);
});
