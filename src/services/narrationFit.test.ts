import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUGH_CUT_MIN_SPEED, ROUGH_CUT_PAUSE, planRoughCut } from './roughCut.ts';
import { classifyLine, describeFit, describeLengthChange, lineSeconds, narrationFit, suggestClipSeconds, type FitShot } from './narrationFit.ts';

const shot = (n: number, seconds: number, extra: Partial<FitShot> = {}): FitShot => ({ shot: n, voiceoverText: 'words', voiceoverDurationSeconds: seconds, ...extra });

test('a line is judged by its recording first, then the planned length, then the words', () => {
  assert.deepEqual(lineSeconds(shot(1, 5), 7.2), { seconds: 7.2, source: 'recording' });
  assert.deepEqual(lineSeconds(shot(1, 5)), { seconds: 5, source: 'planned' });
  const guessed = lineSeconds({ shot: 1, voiceoverText: Array(30).fill('word').join(' ') });
  assert.equal(guessed.source, 'estimate');
  assert.equal(guessed.seconds, 12, '30 words at 150 words a minute');
  assert.equal(lineSeconds(shot(1, 0), 0).source, 'estimate', 'a zero or missing length is not a length');
});

test('a line fits, is covered by slowing the clip, or is too long: the same limits the rough cut uses', () => {
  assert.equal(ROUGH_CUT_MIN_SPEED, 0.5);
  assert.equal(classifyLine(6, 6), 'fits');
  assert.equal(classifyLine(6.04, 6), 'fits');
  assert.equal(classifyLine(6.5, 6), 'stretches');
  assert.equal(classifyLine(12, 6), 'stretches', 'exactly twice the clip is still covered at half speed');
  assert.equal(classifyLine(12.5, 6), 'too-long');
});

test('the classification agrees with what the rough cut really does with the clip', () => {
  const clip = { id: 'v', name: 'clip', type: 'video', url: 'u', duration: 6 } as never;
  const voice = (seconds: number) => ({ id: 'a', name: 'voice', type: 'audio', url: 'a', duration: seconds }) as never;
  for (const seconds of [4, 5.6, 8, 11.5, 13]) {
    const plan = planRoughCut([{ label: 'Shot 1', text: 'line', video: clip, voice: voice(seconds) }], { clips: true, voice: true, subtitles: false }, 0);
    const video = plan.scenes[0].video!;
    const status = classifyLine(seconds + ROUGH_CUT_PAUSE, 6);
    assert.equal(status === 'too-long', Boolean(video.repeats?.length), `${seconds} s: ${status}`);
    assert.equal(status === 'fits', video.speed === 1, `${seconds} s speed ${video.speed}`);
  }
});

test('a 34-line film is summed up in one sentence, and lines that fit are not listed', () => {
  const shots: FitShot[] = [];
  for (let n = 1; n <= 34; n += 1) shots.push(shot(n, [7, 15, 22, 30].includes(n) ? 9.4 : n === 12 ? 14 : 4));
  const fit = narrationFit(shots, 6);
  assert.deepEqual(fit.counts, { total: 34, fits: 29, stretches: 4, tooLong: 1 });
  assert.equal(describeFit(fit, 6), '34 narrated lines: 29 fit the 6 s clip, 4 would be slowed (shots 7, 15, 22, 30), 1 is too long (shot 12, about 14 s).');
  assert.deepEqual(fit.lines.filter((line) => line.status !== 'fits').map((line) => line.shot), [7, 12, 15, 22, 30]);
});

test('when everything fits the sentence says so, and lines with no text are ignored', () => {
  const fit = narrationFit([shot(1, 3), shot(2, 4), { shot: 3, voiceoverText: '   ' }, { shot: 4 }], 6);
  assert.equal(fit.counts.total, 2);
  assert.equal(describeFit(fit, 6), 'All 2 narrated lines fit the 6 s clip.');
  assert.equal(describeFit(narrationFit([shot(1, 3)], 6), 6), 'The narrated line fits the 6 s clip.');
  assert.equal(describeFit(narrationFit([], 6), 6), '');
});

test('many slowed shots are listed up to six, then counted', () => {
  const fit = narrationFit(Array.from({ length: 9 }, (_, i) => shot(i + 1, 8)), 6);
  assert.match(describeFit(fit, 6), /9 would be slowed \(shots 1, 2, 3, 4, 5, 6 and 3 more\)/);
});

test('the suggested length is the smallest one the model allows that fits 90% of the lines', () => {
  const shots: FitShot[] = [];
  for (let n = 1; n <= 20; n += 1) shots.push(shot(n, n <= 17 ? 4 : 7.5));
  const found = suggestClipSeconds(shots, [4, 6, 8, 10])!;
  assert.equal(found.seconds, 8, 'at 6 s only 17 of 20 (85%) fit; at 8 s all do');
  assert.equal(found.reachesTarget, true);
  assert.equal(suggestClipSeconds(shots, [10, 8, 6, 4, 6])!.seconds, 8, 'order and repeats in the list do not matter');
});

test('when no allowed length reaches 90%, the one that fits the most lines is suggested, and it says it falls short', () => {
  const shots = [shot(1, 20), shot(2, 20), shot(3, 3)];
  const found = suggestClipSeconds(shots, [4, 8, 10])!;
  assert.equal(found.seconds, 4, 'nothing fits two of the lines; the shortest length that fits the one that can fit wins');
  assert.equal(found.reachesTarget, false);
  assert.equal(suggestClipSeconds(shots, []), null);
  assert.equal(suggestClipSeconds([], [4, 8]), null);
});

test('the effect of a longer clip is told in seconds, not money', () => {
  const found = suggestClipSeconds([shot(1, 7)], [6, 8])!;
  assert.equal(describeLengthChange(found, 6, 34), '2 s longer on each of 34 clips, 68 s more video in all; longer clips usually cost more.');
  assert.equal(describeLengthChange(found, 8, 34), '', 'the suggestion is the length already in use');
  assert.equal(describeLengthChange(found, 6, 1), '2 s longer on each of 1 clip, 2 s more video in all; longer clips usually cost more.');
});

test('a shot with its own length is judged against that length, the others against the film clip length (APP-933)', () => {
  const line = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen';
  const shots = [{ shot: 1, voiceoverText: line }, { shot: 2, voiceoverText: line, clipSeconds: 12 }];
  const fit = narrationFit(shots, 4);
  const first = fit.lines.find((l) => l.shot === 1)!;
  const second = fit.lines.find((l) => l.shot === 2)!;
  assert.notEqual(first.status, 'fits', 'the 16-word line does not fit the 4 s clip');
  assert.equal(second.status, 'fits', 'but it fits the 12 s this shot is filmed at');
  assert.equal(narrationFit([{ shot: 2, voiceoverText: line, clipSeconds: 0 }], 12).lines[0].status, 'fits', 'an empty or zero own length falls back to the film length');
});
