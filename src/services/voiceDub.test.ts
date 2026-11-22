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

const slotOf = (lineIndex: number, start: number, end: number) => ({ lineIndex, start, end, speaker: null, source: '' });
const entryOf = (lineIndex: number, start: number, end: number, clipSeconds: number) => ({ slot: slotOf(lineIndex, start, end), speaker: null, clipSeconds });

test('a line that runs over its slot may use the quiet before the next original line, and nothing else changes', async () => {
  const { planDubPlacements } = await import('./voiceDub.ts');
  const entries = [entryOf(0, 0, 3, 3.8), entryOf(1, 5, 8, 2.5)];
  const left = planDubPlacements(entries, 10);
  assert.equal(left[0].fit.level, 'long');
  assert.equal(left[0].overBy, 0.8);
  assert.deepEqual([left[0].speed, left[0].usedRoom, left[0].end], [1, 0, 13.8]);
  const gap = planDubPlacements(entries, 10, { mode: 'gap' });
  assert.equal(gap[0].fit.level, 'fits');
  assert.match(gap[0].fit.label, /quiet after it/);
  assert.deepEqual([gap[0].speed, gap[0].usedRoom, gap[0].overBy, gap[0].start, gap[0].end], [1, 0.8, 0, 10, 13.8]);
  assert.deepEqual([gap[1].fit.level, gap[1].usedRoom], ['fits', 0], 'a line that fits its slot uses no quiet');
  assert.deepEqual(planDubPlacements(entries, 10, { mode: 'leave' }), left, 'leave is what the placement did before');
  assert.deepEqual(planDubPlacements(entries, 10), left, 'and it is the default');
});

test('with only the quiet to use, a line that is still too long is judged against the room it has', async () => {
  const { planDubPlacements } = await import('./voiceDub.ts');
  const [placed] = planDubPlacements([entryOf(0, 0, 3, 5.5), entryOf(1, 5, 8, 2)], 0, { mode: 'gap' });
  assert.equal(placed.fit.level, 'tight', 'room is 3 s + 1.9 s = 4.9 s, so 5.5 s is 12% over');
  assert.equal(placed.overBy, 0.6);
  assert.deepEqual([placed.speed, placed.end], [1, 5.5]);
});

test('speed: a line is sped up by as little as it takes, never above the top speed, and the audio is never cut', async () => {
  const { planDubPlacements } = await import('./voiceDub.ts');
  const next = entryOf(1, 5, 8, 2);
  const easy = planDubPlacements([entryOf(0, 0, 3, 5.1), next], 0, { mode: 'speed' })[0];
  assert.equal(easy.speed, 1.05);
  assert.equal(easy.fit.level, 'fits', 'up to x1.08 nobody hears it');
  assert.ok(easy.end <= 4.9 + 1e-9 && easy.timelineSeconds === 4.857, JSON.stringify(easy));
  const noticeable = planDubPlacements([entryOf(0, 0, 3, 5.4), next], 0, { mode: 'speed' })[0];
  assert.equal(noticeable.speed, 1.11);
  assert.equal(noticeable.fit.level, 'tight');
  assert.match(noticeable.fit.label, /Sped up x1\.11/);
  assert.ok(noticeable.end <= 4.9 + 1e-9);
  const toomuch = planDubPlacements([entryOf(0, 0, 3, 7), next], 0, { mode: 'speed' })[0];
  assert.equal(toomuch.speed, 1.15, 'the top speed');
  assert.equal(toomuch.fit.level, 'long');
  assert.match(toomuch.fit.label, /Still over at x1\.15/);
  assert.ok(toomuch.overBy > 1);
  assert.equal(planDubPlacements([entryOf(0, 0, 3, 7), next], 0, { mode: 'speed', maxSpeed: 1.3 })[0].speed, 1.3);
  assert.equal(planDubPlacements([entryOf(0, 0, 3, 7), next], 0, { mode: 'speed', maxSpeed: 9 })[0].speed <= 2, true);
  assert.equal(planDubPlacements([entryOf(0, 0, 3, 7), next], 0, { mode: 'speed', maxSpeed: 0.5 })[0].speed, 1, 'a top speed below 1 never slows a line down');
  assert.equal(planDubPlacements([entryOf(0, 0, 3, 2.5), next], 0, { mode: 'speed' })[0].speed, 1, 'a line that fits is left alone');
});

test('a line never runs into the next original line, one that starts inside its slot, or one not voiced yet', async () => {
  const { planDubPlacements } = await import('./voiceDub.ts');
  const interrupted = planDubPlacements([entryOf(0, 0, 3, 3.5), entryOf(1, 2.5, 5, 2)], 0, { mode: 'gap' })[0];
  assert.equal(interrupted.usedRoom, 0, 'the next line starts before this one ends: no quiet');
  assert.equal(interrupted.fit.level, 'tight');
  const alone = planDubPlacements([entryOf(0, 0, 3, 3.9)], 0, { mode: 'gap' })[0];
  assert.equal(alone.usedRoom, 0.9, 'nothing is known after the last line: up to a second');
  assert.equal(planDubPlacements([entryOf(0, 0, 3, 4.5)], 0, { mode: 'gap' })[0].fit.level, 'tight');
  const knowing = planDubPlacements([entryOf(0, 0, 3, 3.9)], 0, { mode: 'gap', allSlots: [slotOf(0, 0, 3), slotOf(1, 3.5, 6)] })[0];
  assert.equal(knowing.fit.level, 'tight', 'the line after it is not voiced yet, but it is there: 0.4 s of quiet, not a second');
  assert.equal(knowing.usedRoom, 0.4);
});

test('times that are not numbers give a line no room and no speed, never NaN', async () => {
  const { planDubPlacements } = await import('./voiceDub.ts');
  for (const mode of ['gap', 'speed'] as const) {
    const placed = planDubPlacements([
      { slot: slotOf(0, Number.NaN, 3), speaker: null, clipSeconds: 4 }, { slot: slotOf(1, 1, Number.POSITIVE_INFINITY), speaker: null, clipSeconds: Number.NaN }, entryOf(2, 5, 6, Number.POSITIVE_INFINITY),
    ], Number.NaN, { mode, maxSpeed: Number.NaN });
    assert.ok(placed.every((entry) => [entry.start, entry.end, entry.speed, entry.timelineSeconds, entry.usedRoom, entry.overBy].every(Number.isFinite) && entry.speed >= 1), JSON.stringify(placed));
  }
});

test('the placement says how many lines use the quiet and how many are sped up', async () => {
  const { planDubPlacements, describeDubPlacement } = await import('./voiceDub.ts');
  const placements = planDubPlacements([entryOf(0, 0, 3, 3.8), entryOf(1, 5, 8, 8.2), entryOf(2, 12, 14, 1.5)], 0, { mode: 'speed' });
  const text = describeDubPlacement(placements);
  assert.match(text, /1 uses the quiet after it/);
  assert.match(text, /1 sped up \(up to x\d\.\d\d\)/);
  assert.doesNotMatch(describeDubPlacement(planDubPlacements([entryOf(0, 0, 3, 2)], 0)), /quiet|sped/);
  // x1.10 is noticeable (tight) but it fits: it is a sped-up line, not a line that is a little long.
  const crowded = [entryOf(0, 0, 3, 3.9), entryOf(1, 3.6, 6, 2)];
  const fitted = describeDubPlacement(planDubPlacements(crowded, 0, { mode: 'speed' }));
  assert.match(fitted, /1 sped up \(up to x1\.12\)/);
  assert.doesNotMatch(fitted, /a little long|well over/);
  assert.match(describeDubPlacement(planDubPlacements(crowded, 0, { mode: 'gap' })), /1 is a little long/);
});

test('the choice of what a too-long line does is remembered, and gap is the default', async () => {
  const { loadDubFitMode, saveDubFitMode } = await import('./voiceDub.ts');
  const store = new Map<string, string>();
  const g = globalThis as unknown as { window?: unknown };
  const before = g.window;
  g.window = { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) } };
  try {
    assert.equal(loadDubFitMode(), 'gap');
    saveDubFitMode('speed');
    assert.equal(loadDubFitMode(), 'speed');
    store.set('voice_studio_dub_fit_v1', 'nonsense');
    assert.equal(loadDubFitMode(), 'gap');
  } finally {
    g.window = before;
  }
});

test('one line is judged the way a placement judges it, in each fit mode', async () => {
  const { fitDubLine } = await import('./voiceDub.ts');
  // A slot of 2 s, a line of 2.5 s and 0.6 s of quiet after the slot.
  const leave = fitDubLine(2, 2.5, 0.6, 'leave');
  assert.equal(leave.fit.level, 'long');
  assert.deepEqual([leave.overBy, leave.speed, leave.usedRoom, leave.timelineSeconds], [0.5, 1, 0, 2.5]);
  const gap = fitDubLine(2, 2.5, 0.6, 'gap');
  assert.equal(gap.fit.level, 'fits');
  assert.equal(gap.fit.label, 'Fits in the quiet after it: 2.5 s for 2.0 s and 0.5 s of quiet');
  assert.deepEqual([gap.overBy, gap.speed, gap.usedRoom], [0, 1, 0.5]);
  const tight = fitDubLine(2, 2.5, 0.2, 'gap');
  assert.equal(tight.fit.level, 'tight', 'over the slot and the quiet by a little');
  assert.deepEqual([tight.overBy, tight.usedRoom], [0.3, 0.2]);
  const sped = fitDubLine(2, 2.5, 0.2, 'speed');
  assert.equal(sped.speed, 1.14);
  assert.equal(sped.fit.label, 'Sped up x1.14: 2.5 s in 2.2 s');
  assert.equal(sped.fit.level, 'tight', 'a speed-up above x1.08 is noticed');
  assert.equal(sped.overBy, 0);
  assert.equal(fitDubLine(2, 2.2, 0.2, 'speed').fit.level, 'fits', 'up to x1.08 is not noticed');
  const over = fitDubLine(2, 3, 0.2, 'speed');
  assert.equal(over.speed, 1.15, 'never above the cap');
  assert.match(over.fit.label, /^Still over at x1\.15/);
  assert.ok(over.overBy > 0.4 && over.overBy < 0.42);
  // A line that fits its slot is just fitting, whatever the mode and the quiet.
  for (const mode of ['leave', 'gap', 'speed'] as const) {
    const plain = fitDubLine(2, 1.9, 0.5, mode);
    assert.deepEqual([plain.fit.level, plain.overBy, plain.speed, plain.usedRoom], ['fits', 0, 1, 0]);
  }
});

test('a line is judged the same alone as inside a placement', async () => {
  const { fitDubLine, dubQuietAfter, planDubPlacements } = await import('./voiceDub.ts');
  const slots = [{ lineIndex: 0, start: 0, end: 2, source: 'a' }, { lineIndex: 1, start: 3, end: 5, source: 'b' }, { lineIndex: 2, start: 5.2, end: 7, source: 'c' }] as any[];
  for (const mode of ['leave', 'gap', 'speed'] as const) {
    for (const seconds of [1.5, 2.4, 2.9, 3.4]) {
      const placed = planDubPlacements(slots.map((slot) => ({ slot, speaker: null, clipSeconds: seconds })), 0, { mode, allSlots: slots });
      placed.forEach((placement, index) => {
        const slot = slots[index];
        const alone = fitDubLine(slot.end - slot.start, seconds, dubQuietAfter(slot, slots.filter((other) => other !== slot)), mode);
        assert.deepEqual([alone.fit, alone.overBy, alone.speed, alone.usedRoom, alone.timelineSeconds], [placement.fit, placement.overBy, placement.speed, placement.usedRoom, placement.timelineSeconds], mode + ' ' + seconds + ' line ' + index);
      });
    }
  }
});

test('the quiet after a slot is up to the next original line less a margin, a second for the last line, and never negative', async () => {
  const { dubQuietAfter } = await import('./voiceDub.ts');
  const slots = [{ start: 0, end: 2 }, { start: 3, end: 4 }, { start: 3.05, end: 4 }, { start: 9, end: 10 }];
  assert.equal(dubQuietAfter(slots[0], slots), 0.9);
  assert.equal(dubQuietAfter(slots[1], slots), 0);
  assert.equal(dubQuietAfter(slots[3], slots), 1, 'nothing follows: a second');
  assert.equal(dubQuietAfter({ start: 0, end: 2 }, [{ start: 2.05, end: 3 }]), 0, 'a gap smaller than the margin is no room');
  assert.equal(dubQuietAfter({ start: NaN, end: Infinity }, [{ start: NaN, end: NaN }]), 1, 'broken numbers count as nothing');
});

test('a line with numbers that are not numbers is judged without throwing', async () => {
  const { fitDubLine } = await import('./voiceDub.ts');
  for (const bad of [NaN, Infinity, -Infinity, -3]) {
    for (const mode of ['leave', 'gap', 'speed', 'other' as never]) {
      const result = fitDubLine(bad, bad, bad, mode, bad);
      assert.ok(Number.isFinite(result.timeline) && result.timeline >= 0);
      assert.ok(Number.isFinite(result.speed) && result.speed >= 1);
    }
  }
});
