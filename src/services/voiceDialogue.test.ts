import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TURN_GAPS, describeLevelling, isDialogue, layoutDialogue, matchSpeakerLevels, steadyJitter, trackLabel, type DialogueLine,
} from './voiceDialogue.ts';

const line = (key: string, speaker: string | null, duration: number, extra: Partial<DialogueLine> = {}): DialogueLine => ({ key, speaker, duration, ...extra });
const within = (value: number, center: number, fraction = TURN_GAPS.jitter) => value >= center * (1 - fraction) - 1e-9 && value <= center * (1 + fraction) + 1e-9;

test('a change of speaker leaves a gap of about 0.35 s, the same speaker going on about 0.21 s', () => {
  const { placements, end } = layoutDialogue([line('1', 'Ravi', 2), line('2', 'Meera', 3), line('3', 'Meera', 1)]);
  assert.equal(placements[0].start, 0);
  assert.equal(placements[0].reason, 'first');
  assert.equal(placements[1].reason, 'turn');
  assert.ok(within(placements[1].gapBefore, 0.35), String(placements[1].gapBefore));
  assert.equal(placements[2].reason, 'same');
  assert.ok(within(placements[2].gapBefore, 0.21), String(placements[2].gapBefore));
  assert.equal(placements[1].start, 2 + placements[1].gapBefore);
  assert.equal(placements[2].start, placements[1].end + placements[2].gapBefore);
  assert.equal(end, placements[2].end);
});

test('the same script always lays out the same way, and the seed changes the jitter', () => {
  const lines = [line('1', 'A', 1), line('2', 'B', 1), line('3', 'A', 1), line('4', 'B', 1)];
  assert.deepEqual(layoutDialogue(lines), layoutDialogue(lines));
  assert.notDeepEqual(layoutDialogue(lines, { seed: 1 }).placements.map((p) => p.gapBefore), layoutDialogue(lines, { seed: 99 }).placements.map((p) => p.gapBefore));
  for (let i = 0; i < 200; i += 1) { const value = steadyJitter(7, i); assert.ok(value >= -1 && value <= 1); }
});

test('gaps can be switched off: every line starts where the one before ends', () => {
  const { placements } = layoutDialogue([line('1', 'A', 2), line('2', 'B', 3), line('3', 'A', 1, { interrupts: true })], { gaps: 'none', origin: 10 });
  assert.deepEqual(placements.map((p) => [p.start, p.end, p.reason]), [[10, 12, 'first'], [12, 15, 'none'], [15, 16, 'none']]);
});

test('a pause the script wrote is the gap: no extra gap next to a silent clip or a pause at the end or start', () => {
  const placed = (lines: DialogueLine[]) => layoutDialogue(lines).placements.map((p) => [p.gapBefore, p.reason]);
  assert.deepEqual(placed([line('1', 'A', 2), line('2', 'B', 1, { leadingPause: true })])[1], [0, 'pause']);
  assert.deepEqual(placed([line('1', 'A', 2, { trailingPause: true }), line('2', 'B', 1)])[1], [0, 'pause']);
  const withSilence = placed([line('1', 'A', 2), line('2', 'A', 1.5, { silent: true }), line('3', 'B', 1)]);
  assert.deepEqual(withSilence.slice(1), [[0, 'pause'], [0, 'pause']]);
});

test('an interruption by another speaker starts before the line it cuts into ends', () => {
  const { placements } = layoutDialogue([line('1', 'A', 4), line('2', 'B', 2, { interrupts: true })]);
  assert.equal(placements[1].reason, 'overlap');
  assert.equal(placements[1].gapBefore, -0.3);
  assert.equal(placements[1].start, 3.7);
  const short = layoutDialogue([line('1', 'A', 0.4), line('2', 'B', 1, { interrupts: true })]).placements[1];
  assert.equal(short.gapBefore, -0.2, 'never more than half of the line it cuts into');
});

test('an interruption by the same speaker is only a very short gap, and nothing starts before the origin', () => {
  const same = layoutDialogue([line('1', 'A', 3), line('2', 'A', 1, { interrupts: true })]).placements[1];
  assert.equal(same.reason, 'interrupt');
  assert.equal(same.gapBefore, TURN_GAPS.interruptSame);
  const early = layoutDialogue([line('1', 'A', 0.2), line('2', 'B', 1, { interrupts: true })], { origin: 5 }).placements;
  assert.ok(early[1].start >= 5);
});

test('every speaker has a track of their own, and lines without a name share one', () => {
  const { placements } = layoutDialogue([line('1', null, 1), line('2', 'Ravi', 1), line('3', 'Meera', 1), line('4', 'Ravi', 1), line('5', '  ', 1)]);
  assert.deepEqual(placements.map((p) => p.track), ['Voice', 'Ravi', 'Meera', 'Ravi', 'Voice']);
  assert.equal(trackLabel(null), 'Voice');
  assert.equal(trackLabel(' Meera '), 'Meera');
});

test('a script is a dialogue when two or more speakers are named', () => {
  assert.equal(isDialogue([{ speaker: 'A' }, { speaker: 'A' }]), false);
  assert.equal(isDialogue([{ speaker: null }, { speaker: 'A' }]), false);
  assert.equal(isDialogue([{ speaker: 'A' }, { speaker: 'B' }]), true);
  assert.equal(isDialogue([]), false);
});

test('levelling turns louder speakers down to the quietest one and never boosts', () => {
  const gains = matchSpeakerLevels([
    { speaker: 'Ravi', db: -20 }, { speaker: 'Ravi', db: -21 }, { speaker: 'Meera', db: -26 }, { speaker: 'Meera', db: -27 },
  ]);
  const ravi = gains.find((g) => g.track === 'Ravi')!;
  const meera = gains.find((g) => g.track === 'Meera')!;
  assert.equal(meera.gain, 1);
  assert.equal(meera.reduceDb, 0);
  assert.ok(ravi.gain < 1 && ravi.gain > 0.45, String(ravi.gain));
  assert.ok(ravi.reduceDb > 5 && ravi.reduceDb < 7, String(ravi.reduceDb));
  assert.ok(gains.every((g) => g.gain <= 1));
});

test('levelling is limited to about 9 dB, ignores tiny differences, and needs two speakers', () => {
  const far = matchSpeakerLevels([{ speaker: 'A', db: -10 }, { speaker: 'B', db: -40 }]);
  assert.equal(far.find((g) => g.track === 'A')!.gain, 0.35);
  assert.equal(far.find((g) => g.track === 'A')!.reduceDb, 9.1);
  const near = matchSpeakerLevels([{ speaker: 'A', db: -20 }, { speaker: 'B', db: -20.3 }]);
  assert.deepEqual(near.map((g) => g.gain), [1, 1]);
  assert.deepEqual(matchSpeakerLevels([{ speaker: 'A', db: -20 }, { speaker: 'A', db: -30 }]), []);
  assert.deepEqual(matchSpeakerLevels([{ speaker: 'A', db: -20 }, { speaker: 'B', db: -Infinity }]), [], 'a silent clip says nothing about a speaker');
});

test('the sentence about levelling names who was turned down, or is empty', () => {
  assert.equal(describeLevelling([{ track: 'Ravi', gain: 0.5, reduceDb: 6 }, { track: 'Meera', gain: 1, reduceDb: 0 }]), 'Ravi turned down 6 dB to match the quietest speaker');
  assert.equal(describeLevelling([{ track: 'Meera', gain: 1, reduceDb: 0 }]), '');
  assert.equal(describeLevelling([]), '');
});

test('saved choices are read with defaults for anything missing or wrong', async () => {
  const { sanitizeDialogueOptions, DEFAULT_DIALOGUE_OPTIONS } = await import('./voiceDialogue.ts');
  assert.deepEqual(sanitizeDialogueOptions(null), DEFAULT_DIALOGUE_OPTIONS);
  assert.deepEqual(sanitizeDialogueOptions({ tracks: false, gaps: 'yes', level: false, extra: 1 }), { tracks: false, gaps: true, level: false });
  assert.deepEqual(sanitizeDialogueOptions('nonsense'), DEFAULT_DIALOGUE_OPTIONS);
});

test('a line with no usable length takes no room, and the lines after it stay on the Timeline', async () => {
  const { layoutDialogue } = await import('./voiceDialogue.ts');
  for (const duration of [Number.NaN, Number.POSITIVE_INFINITY, -4, undefined as unknown as number]) {
    const { placements, end } = layoutDialogue([
      { key: 'a', speaker: 'Ravi', duration: 2 }, { key: 'b', speaker: 'Meera', duration }, { key: 'c', speaker: 'Ravi', duration: 2 },
    ], { gaps: 'none', origin: Number.NaN, seed: Number.NaN });
    assert.ok(placements.every((placement) => Number.isFinite(placement.start) && Number.isFinite(placement.end) && placement.end >= placement.start), String(duration));
    assert.equal(end, 4, String(duration));
  }
});

test('a line given a start goes exactly there, and the lines after it follow from where it ends', () => {
  const { placements, end } = layoutDialogue([line('1', 'Ravi', 2, { start: 21 }), line('2', 'Meera', 3, { start: 24.5 }), line('3', 'Ravi', 1), line('4', 'Ravi', 1)], { origin: 5 });
  assert.deepEqual([placements[0].start, placements[0].end, placements[0].reason], [21, 23, 'given'], 'the origin does not move a line that was given its start');
  assert.deepEqual([placements[1].start, placements[1].end, placements[1].reason, placements[1].gapBefore], [24.5, 27.5, 'given', 1.5]);
  assert.equal(placements[2].reason, 'turn');
  assert.equal(placements[2].start, placements[1].end + placements[2].gapBefore, 'the line after a given one starts after its end, not after where the natural layout would have put it');
  assert.ok(placements[2].start > 27.5 && placements[2].start < 28.2, String(placements[2].start));
  assert.equal(placements[3].reason, 'same');
  assert.equal(end, placements[3].end);
});

test('a start that is not a number of seconds from 0 up is ignored', () => {
  const natural = layoutDialogue([line('1', 'Ravi', 2), line('2', 'Meera', 3)]);
  for (const bad of [NaN, Infinity, -Infinity, -1, '4' as unknown as number, null as unknown as number, undefined]) {
    const placed = layoutDialogue([line('1', 'Ravi', 2, { start: bad }), line('2', 'Meera', 3, { start: bad })]);
    assert.deepEqual(placed.placements.map((p) => [p.start, p.end, p.reason]), natural.placements.map((p) => [p.start, p.end, p.reason]), String(bad));
  }
  assert.equal(layoutDialogue([line('1', 'Ravi', 2, { start: 0 })]).placements[0].reason, 'given', '0 is a start');
});

test('a line given a start is still placed in order for the gaps of the lines around it, and a silent line can be given one too', () => {
  const { placements } = layoutDialogue([line('1', 'Ravi', 2, { start: 10 }), line('p', 'Ravi', 1.5, { silent: true }), line('2', 'Meera', 1)]);
  assert.deepEqual([placements[1].start, placements[1].end, placements[1].reason], [12, 13.5, 'pause'], 'the pause the script wrote follows the line before it');
  assert.equal(placements[2].start, 13.5);
});
